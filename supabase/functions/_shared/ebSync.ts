// Lógica compartida de sincronización con Enable Banking.
// La usan la función del usuario (enable-banking) y la programada (enable-banking-cron).

import { importarClavePrivada, firmarToken } from './ebJwt.ts';
import { mapearMovimientos, elegirSaldo, fechaDesde, soloNuevos, type EBTransaction } from './bankMapping.ts';

const API = 'https://api.enablebanking.com';

export class ErrorApi extends Error {
  constructor(public status: number, mensaje: string) { super(mensaje); }
}

let claveCache: CryptoKey | null = null;
export const token = async (): Promise<string> => {
  const appId = Deno.env.get('ENABLE_BANKING_APP_ID');
  const pem = Deno.env.get('ENABLE_BANKING_PRIVATE_KEY');
  if (!appId || !pem) throw new Error('Faltan los secretos ENABLE_BANKING_APP_ID / ENABLE_BANKING_PRIVATE_KEY');
  claveCache ??= await importarClavePrivada(pem);
  return firmarToken(appId, claveCache);
};

export const api = async (metodo: 'GET' | 'POST' | 'DELETE', ruta: string, body?: unknown) => {
  const res = await fetch(`${API}${ruta}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const texto = await res.text();
  let datos: any = null;
  try { datos = texto ? JSON.parse(texto) : null; } catch { datos = { raw: texto }; }
  if (!res.ok) {
    const msg = datos?.message || datos?.error || datos?.detail || texto || res.statusText;
    throw new ErrorApi(res.status, `Enable Banking ${res.status}: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`);
  }
  return datos;
};


// deno-lint-ignore no-explicit-any
export type Admin = any;

/** Sincroniza una conexión: saldo → user_banks, movimientos → bank_transactions (sin duplicar). */
export const sincronizar = async (admin: Admin, conn: any) => {
  if (conn.valid_until && new Date(conn.valid_until) < new Date()) {
    await admin.from('bank_connections').update({ status: 'expired' }).eq('id', conn.id);
    return { bank: conn.bank, nuevos: 0, saldo: null, estado: 'expired' };
  }
  const desde = fechaDesde(conn.last_sync_at);
  let nuevos = 0;
  let saldoTotal: number | null = null;
  try {
    for (const cuenta of (conn.accounts || []) as { uid: string }[]) {
      // Saldo
      try {
        const { balances = [] } = await api('GET', `/accounts/${cuenta.uid}/balances`);
        const s = elegirSaldo(balances);
        if (s !== null) saldoTotal = (saldoTotal ?? 0) + s;
      } catch (e) {
        if (e instanceof ErrorApi && (e.status === 401 || e.status === 403)) throw e;
        console.error('saldo', conn.bank, e);
      }
      // Movimientos (paginados)
      let continuation: string | null = null;
      const todos: EBTransaction[] = [];
      for (let pagina = 0; pagina < 60; pagina++) {
        const qs = new URLSearchParams({ date_from: desde });
        if (continuation) qs.set('continuation_key', continuation);
        const r = await api('GET', `/accounts/${cuenta.uid}/transactions?${qs}`);
        todos.push(...(r?.transactions || []));
        continuation = r?.continuation_key || null;
        if (!continuation) break;
      }
      // Lo ya guardado de este banco en el mismo periodo (por banco y no por cuenta:
      // al reconectar, el banco puede dar otro uid a la misma cuenta), para no duplicar
      // aunque el banco cambie el identificador de un movimiento.
      const { data: yaGuardados, error: errYa } = await admin.from('bank_transactions')
        .select('external_id, booking_date, amount, concepto')
        .eq('user_id', conn.user_id).eq('bank', conn.bank).gte('booking_date', desde)
        .or('clase.is.null,clase.neq.duplicado')
        .limit(10000);
      if (errYa) throw errYa;
      const nuevos_ = soloNuevos(mapearMovimientos(todos, conn.bank),
        (yaGuardados || []).map((r: any) => ({ ...r, amount: Number(r.amount) })));
      const filas = nuevos_.map(m => ({
        user_id: conn.user_id,
        connection_id: conn.id,
        bank: conn.bank,
        account_uid: cuenta.uid,
        external_id: m.external_id,
        booking_date: m.booking_date,
        amount: m.amount,
        currency: m.currency,
        concepto: m.concepto,
      }));
      for (let i = 0; i < filas.length; i += 500) {
        const { data, error } = await admin
          .from('bank_transactions')
          .upsert(filas.slice(i, i + 500), { onConflict: 'user_id,external_id', ignoreDuplicates: true })
          .select('id');
        if (error) throw error;
        nuevos += data?.length ?? 0;
      }
    }
    if (saldoTotal !== null) {
      await admin.from('user_banks').update({ initial_balance: saldoTotal })
        .eq('user_id', conn.user_id).eq('bank', conn.bank);
    }
    await admin.from('bank_connections')
      .update({ last_sync_at: new Date().toISOString(), last_error: null, status: 'active' })
      .eq('id', conn.id);
    return { bank: conn.bank, nuevos, saldo: saldoTotal, estado: 'active' };
  } catch (e) {
    const caducada = e instanceof ErrorApi && (e.status === 401 || e.status === 403);
    const msg = e instanceof Error ? e.message : String(e);
    await admin.from('bank_connections')
      .update({ status: caducada ? 'expired' : 'error', last_error: msg.slice(0, 500) })
      .eq('id', conn.id);
    return { bank: conn.bank, nuevos, saldo: saldoTotal, estado: caducada ? 'expired' : 'error', error: msg };
  }
};

