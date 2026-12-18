// Función del servidor: conexión con Enable Banking (banca abierta PSD2).
// Acciones (POST JSON { action, ... }), siempre en nombre del usuario que llama:
//   start  { bank }         → devuelve { url } para autorizar en el banco
//   finish { code, state }  → crea la sesión, guarda la conexión y sincroniza
//   sync   {}               → trae saldos y movimientos nuevos y los aplica
//   procesar {}             → aplica solos los movimientos nuevos ya traídos
//   status {}               → estado de sus conexiones (sin datos sensibles)
//   disconnect { id }       → revoca la sesión en el banco y borra la conexión
//                             (los movimientos ya traídos se conservan)
//
// Secretos necesarios: ENABLE_BANKING_APP_ID, ENABLE_BANKING_PRIVATE_KEY.
// La clave privada nunca sale de aquí.

import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { api, sincronizar, ErrorApi } from '../_shared/ebSync.ts';
import { procesarPendientes } from '../_shared/ebProcesar.ts';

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

const resolverBanco = async (bank: string) => {
  const def = BANCOS[bank];
  if (!def) throw new Error(`Banco no soportado: ${bank}`);
  const { aspsps = [] } = await api('GET', `/aspsps?country=${def.pais}&psu_type=personal&service=AIS`);
  const aspsp = aspsps.find((a: any) => def.nombre.test(String(a.name || '').trim()));
  if (!aspsp) throw new Error(`No encuentro ${bank} en Enable Banking (${def.pais})`);
  const maxSeg = Number(aspsp.maximum_consent_validity) || MAX_CONSENT_DIAS * 86400;
  return { name: aspsp.name as string, country: def.pais, maxSeg: Math.min(maxSeg, MAX_CONSENT_DIAS * 86400) };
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
        const procesado = await procesarPendientes(admin, user.id);
        return json({ ok: true, ...resultado, procesado, bank: pend.bank, cuentas: accounts.length });
      }

      case 'sync': {
        const { data: conns } = await admin.from('bank_connections').select('*')
          .eq('user_id', user.id).in('status', ['active', 'error']);
        const resultados = [];
        for (const c of conns || []) resultados.push(await sincronizar(admin, c));
        const procesado = await procesarPendientes(admin, user.id);
        return json({ resultados, procesado, nuevos: resultados.reduce((s, r) => s + (r.nuevos || 0), 0) });
      }

      case 'procesar': {
        return json({ procesado: await procesarPendientes(admin, user.id) });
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
