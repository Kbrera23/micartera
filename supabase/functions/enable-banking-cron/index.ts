// Sincronización programada: la llama la base de datos (pg_cron) unas 4 veces al día.
// Sincroniza las conexiones de todos los usuarios con el mismo código que el botón
// "Sincronizar" de la app. No la puede llamar nadie más: exige la cabecera
// x-cron-secret igual al secreto CRON_SECRET.
//
// 4 veces al día es el máximo que PSD2 permite consultar un banco sin el usuario delante.

import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { sincronizar } from '../_shared/ebSync.ts';
import { procesarPendientes } from '../_shared/ebProcesar.ts';

const iguales = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
};

Deno.serve(async (req) => {
  const secreto = Deno.env.get('CRON_SECRET') ?? '';
  const recibido = req.headers.get('x-cron-secret') ?? '';
  if (!secreto || !iguales(recibido, secreto)) {
    return new Response(JSON.stringify({ error: 'No autorizado' }), { status: 401 });
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: conns, error } = await admin.from('bank_connections').select('*').in('status', ['active', 'error']);
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });

  const resultados = [];
  for (const c of conns || []) {
    try {
      const r = await sincronizar(admin, c);
      resultados.push({ bank: r.bank, estado: r.estado, nuevos: r.nuevos });
    } catch (e) {
      resultados.push({ bank: c.bank, estado: 'error', error: e instanceof Error ? e.message : String(e) });
    }
  }
  // Después de traer los movimientos, se aplican solos (gastos, ingresos, ahorro).
  const usuarios = Array.from(new Set((conns || []).map((c: any) => c.user_id as string)));
  const procesados = [];
  for (const u of usuarios) {
    try { procesados.push(await procesarPendientes(admin, u)); }
    catch (e) { console.error('procesar', u, e); }
  }
  console.log('aplicados', JSON.stringify(procesados));
  console.log('sync programada', JSON.stringify(resultados));
  return new Response(JSON.stringify({ ok: true, conexiones: resultados.length, resultados }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
