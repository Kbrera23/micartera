// Función del servidor: conexión con Enable Banking (banca abierta PSD2).
// Acciones (POST JSON { action, ... }), siempre en nombre del usuario que llama:
//   start  { bank }         → devuelve { url } para autorizar en el banco
//   finish { code, state }  → crea la sesión, guarda la conexión y sincroniza
//   sync   {}               → trae saldos y movimientos nuevos de todas sus conexiones
//   status {}               → estado de sus conexiones (sin datos sensibles)
//   disconnect { id }       → revoca la sesión en el banco y borra la conexión
//                             (los movimientos ya traídos se conservan)
//
// Secretos necesarios: ENABLE_BANKING_APP_ID, ENABLE_BANKING_PRIVATE_KEY.
// La clave privada nunca sale de aquí.

import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { importarClavePrivada, firmarToken } from '../_shared/ebJwt.ts';
import { mapearMovimientos, elegirSaldo, fechaDesde, type EBTransaction } from '../_shared/bankMapping.ts';

const API = 'https://api.enablebanking.com';
const REDIRECT_URL = Deno.env.get('ENABLE_BANKING_REDIRECT_URL') ?? 'https://micartera.lovable.app/conectar-banco';
const MAX_CONSENT_DIAS = 180;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// Bancos que entiende la app → cómo encontrarlos en Enable Banking.
const BANCOS: Record<string, { pais: string; nombre: RegExp }> = {
  santander: { pais: 'ES', nombre: /^banco santander$/i },
  lacaixa: { pais: 'ES', nombre: /^caixabank$/i },
  ing: { pais: 'ES', nombre: /^ing( bank)?$/i },
  bbva: { pais: 'ES', nombre: /^bbva$/i },
  revolut: { pais: 'LT', nombre: /^revolut$/i },
};

class ErrorApi extends Error {
  constructor(public status: number, mensaje: string) { super(mensaje); }
}

let claveCache: CryptoKey | null = null;
const token = async (): Promise<string> => {
  const appId = Deno.env.get('ENABLE_BANKING_APP_ID');
  const pem = Deno.env.get('ENABLE_BANKING_PRIVATE_KEY');
  if (!appId || !pem) throw new Error('Faltan los secretos ENABLE_BANKING_APP_ID / ENABLE_BANKING_PRIVATE_KEY');
  claveCache ??= await importarClavePrivada(pem);
  return firmarToken(appId, claveCache);
};

const api = async (metodo: 'GET' | 'POST' | 'DELETE', ruta: string, body?: unknown) => {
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

const resolverBanco = async (bank: string) => {
  const def = BANCOS[bank];
  if (!def) throw new Error(`Banco no soportado: ${bank}`);
  const { aspsps = [] } = await api('GET', `/aspsps?country=${def.pais}&psu_type=personal&service=AIS`);
  const aspsp = aspsps.find((a: any) => def.nombre.test(String(a.name || '').trim()));
  if (!aspsp) throw new Error(`No encuentro ${bank} en Enable Banking (${def.pais})`);
  const maxSeg = Number(aspsp.maximum_consent_validity) || MAX_CONSENT_DIAS * 86400;
  return { name: aspsp.name as string, country: def.pais, maxSeg: Math.min(maxSeg, MAX_CONSENT_DIAS * 86400) };
};

// deno-lint-ignore no-explicit-any
type Admin = any;

/** Sincroniza una conexión: saldo → user_banks, movimientos → bank_transactions (sin duplicar). */
const sincronizar = async (admin: Admin, conn: any) => {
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
      const filas = mapearMovimientos(todos, conn.bank).map(m => ({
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const authHeader = req.headers.get('Authorization') ?? '';
  const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  // Hay que pasar el token explícitamente: en el servidor no hay sesión guardada.
  const jwt = authHeader.replace(/^Bearer\s+/i, '');
  const { data: { user } } = jwt ? await userClient.auth.getUser(jwt) : { data: { user: null } };
  if (!user) return json({ error: 'No autenticado' }, 401);
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  let body: any = {};
  try { body = await req.json(); } catch { /* vacío */ }

  try {
    switch (body.action) {
      case 'status': {
        const { data } = await admin.from('bank_connections')
          .select('id, bank, aspsp_name, status, valid_until, last_sync_at, last_error, accounts')
          .eq('user_id', user.id).neq('status', 'pending').order('created_at', { ascending: false });
        const conexiones = (data || []).map((c: any) => ({
          ...c,
          accounts: (c.accounts || []).map((a: any) => ({ iban: a.iban ? `••••${String(a.iban).slice(-4)}` : null, name: a.name })),
        }));
        return json({ conexiones });
      }

      case 'start': {
        const bank = String(body.bank || 'santander');
        const aspsp = await resolverBanco(bank);
        const state = crypto.randomUUID();
        const validUntil = new Date(Date.now() + aspsp.maxSeg * 1000).toISOString();
        // Limpia intentos anteriores sin terminar
        await admin.from('bank_connections').delete().eq('user_id', user.id).eq('status', 'pending');
        const { error } = await admin.from('bank_connections').insert({
          user_id: user.id, bank, aspsp_name: aspsp.name, aspsp_country: aspsp.country,
          status: 'pending', state, valid_until: validUntil,
        });
        if (error) throw error;
        const r = await api('POST', '/auth', {
          access: { valid_until: validUntil },
          aspsp: { name: aspsp.name, country: aspsp.country },
          state,
          redirect_url: REDIRECT_URL,
          psu_type: 'personal',
          language: 'es',
        });
        return json({ url: r.url });
      }

      case 'finish': {
        const { code, state } = body;
        if (!code || !state) return json({ error: 'Faltan code/state' }, 400);
        const { data: pend } = await admin.from('bank_connections').select('*')
          .eq('user_id', user.id).eq('state', state).eq('status', 'pending').maybeSingle();
        if (!pend) return json({ error: 'Esta autorización ya se usó o no es tuya. Vuelve a conectar el banco.' }, 400);

        const s = await api('POST', '/sessions', { code });
        const accounts = (s.accounts || []).map((a: any) => ({
          uid: a.uid,
          iban: a.account_id?.iban ?? null,
          name: a.name ?? a.product ?? null,
        }));
        // Las conexiones anteriores del mismo banco quedan sustituidas
        // (sus movimientos se conservan: connection_id pasa a null).
        await admin.from('bank_connections').delete()
          .eq('user_id', user.id).eq('bank', pend.bank).neq('id', pend.id);
        const { data: conn, error } = await admin.from('bank_connections').update({
          status: 'active', state: null, session_id: s.session_id, accounts,
          valid_until: s.access?.valid_until ?? pend.valid_until, last_error: null,
        }).eq('id', pend.id).select('*').single();
        if (error) throw error;
        // Primera sincronización: justo tras autorizar, el banco da el máximo historial.
        const resultado = await sincronizar(admin, conn);
        return json({ ok: true, ...resultado, bank: pend.bank, cuentas: accounts.length });
      }

      case 'sync': {
        const { data: conns } = await admin.from('bank_connections').select('*')
          .eq('user_id', user.id).in('status', ['active', 'error']);
        const resultados = [];
        for (const c of conns || []) resultados.push(await sincronizar(admin, c));
        return json({ resultados, nuevos: resultados.reduce((s, r) => s + (r.nuevos || 0), 0) });
      }

      case 'disconnect': {
        const { data: conn } = await admin.from('bank_connections').select('id, session_id')
          .eq('user_id', user.id).eq('id', String(body.id || '')).maybeSingle();
        if (!conn) return json({ error: 'Conexión no encontrada' }, 404);
        if (conn.session_id) {
          try { await api('DELETE', `/sessions/${conn.session_id}`); }
          catch (e) { console.error('No se pudo revocar la sesión (se borra igualmente)', e); }
        }
        await admin.from('bank_connections').delete().eq('id', conn.id);
        return json({ ok: true });
      }

      default:
        return json({ error: 'Acción desconocida' }, 400);
    }
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : String(e);
    return json({ error: msg }, e instanceof ErrorApi ? 502 : 500);
  }
});
