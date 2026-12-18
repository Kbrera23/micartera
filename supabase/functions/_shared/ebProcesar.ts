// Aplica solos los movimientos nuevos del banco: los clasifica con las reglas
// del usuario (el mismo código que usa la app) y llama a la función de la base
// de datos `aplicar_movimiento_banco`, que en una sola transacción crea o enlaza
// el gasto / ingreso / ahorro y marca el movimiento. Nunca aplica uno dos veces.

import { clasificarFilas, type FilaMovimiento, type Regla } from './clasificacion/clasificacion.ts';
import type { TransferRule } from './clasificacion/transferRules.ts';
import { accionBanco } from './clasificacion/autoBanco.ts';

// deno-lint-ignore no-explicit-any
type Admin = any;

export interface ResultadoProcesar {
  gastos: number;
  ingresos: number;
  traspasos: number;
  fijos: number;
  enlazados: number;   // ya estaban apuntados (a mano o Excel): se enlazan, no se duplican
  porRevisar: number;
  errores: number;
}

export const procesarPendientes = async (admin: Admin, userId: string): Promise<ResultadoProcesar> => {
  const r: ResultadoProcesar = { gastos: 0, ingresos: 0, traspasos: 0, fijos: 0, enlazados: 0, porRevisar: 0, errores: 0 };

  const { data: perfil } = await admin.from('profiles').select('banco_auto_desde').eq('user_id', userId).maybeSingle();
  const desde: string | null = perfil?.banco_auto_desde ?? null;
  if (!desde) return r; // sin fecha de inicio no se aplica nada automáticamente

  const { data: txs, error } = await admin.from('bank_transactions')
    .select('id, booking_date, amount, concepto')
    .eq('user_id', userId).eq('reviewed', false).gte('booking_date', desde)
    .order('booking_date', { ascending: true }).limit(2000);
  if (error) throw error;
  if (!txs?.length) return r;

  const [reglasRes, fijosRes, transferRes, recurrentesRes] = await Promise.all([
    admin.from('category_rules').select('comercio, categoria').eq('user_id', userId),
    admin.from('fixed_expense_rules').select('comercio').eq('user_id', userId),
    admin.from('transfer_rules').select('patron_concepto, banco_destino, etiqueta, activa').eq('user_id', userId),
    admin.from('expenses').select('name').eq('user_id', userId).eq('is_recurring', true),
  ]);
  const reglas = (reglasRes.data || []) as Regla[];
  const reglasFijos = (fijosRes.data || []).map((x: any) => String(x.comercio || '').toUpperCase());
  const reglasTransfer = (transferRes.data || []) as TransferRule[];
  const recurrentes = (recurrentesRes.data || []).map((x: any) => String(x.name || ''));

  const filas: FilaMovimiento[] = txs.map((t: any) => ({
    origenId: t.id,
    concepto: String(t.concepto || ''),
    importe: Number(t.amount),
    fecha: `${String(t.booking_date).slice(0, 10)}T12:00:00.000Z`,
  }));
  const movimientos = clasificarFilas(filas, reglas, reglasFijos, recurrentes, reglasTransfer);

  for (const m of movimientos) {
    const a = accionBanco(m);
    if (!a || !m.origenId) { r.porRevisar++; continue; }
    const { data, error: e } = await admin.rpc('aplicar_movimiento_banco', {
      p_tx: m.origenId,
      p_clase: a.clase,
      p_nombre: a.nombre,
      p_categoria: a.categoria,
      p_tipo_ingreso: a.tipoIngreso,
      p_transfer_tipo: a.transferTipo,
      p_transfer_destino: a.transferDestino,
    });
    if (e) { r.errores++; console.error('aplicar_movimiento_banco', m.origenId, e.message); continue; }
    switch (data) {
      case 'gasto': r.gastos++; break;
      case 'ingreso': r.ingresos++; break;
      case 'traspaso': r.traspasos++; break;
      case 'fijo': r.fijos++; break;
      case 'gasto_enlazado': case 'ingreso_enlazado': r.enlazados++; break;
    }
  }
  return r;
};
