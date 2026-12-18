// Auto-confirmación de movimientos del banco: en cuanto llega un gasto normal
// (ni ingreso, ni transferencia interna, ni un fijo ya controlado aparte), se
// clasifica con tus reglas y se guarda ya como gasto, sin esperar a que lo
// revises — así resta del total al momento. Los ingresos y las transferencias
// siguen pidiendo un vistazo, porque además actualizan la nómina o el ahorro.

import { supabase } from '@/integrations/supabase/client';
import { clasificarFilas, type FilaMovimiento, type Movimiento, type Regla } from '@/lib/clasificacion';
import { guardarGastosImportados } from '@/lib/importarGastos';
import type { TransferRule } from '@/lib/transferRules';
import type { CargoFijo } from '@/lib/fixedCharges';

/** De los movimientos ya clasificados, los que se guardan solos como gasto. */
export const gastosParaAutoguardar = (movimientos: Movimiento[]): Movimiento[] =>
  movimientos.filter(m => m.incluir && !m.esIngreso && !m.esTransferencia);

export interface ResultadoAutoConfirmar {
  guardados: number;
  /** Lo que sigue necesitando un vistazo (ingresos, transferencias, fijos nuevos). */
  pendientes: FilaMovimiento[];
}

const sinGuardar = (filas: FilaMovimiento[]): ResultadoAutoConfirmar => ({ guardados: 0, pendientes: filas });

/**
 * Carga tus reglas de categorización, clasifica los movimientos nuevos del
 * banco y guarda ya los que son gasto normal. Si algo falla a mitad (guardar
 * los gastos o marcarlos revisados), esos movimientos vuelven en `pendientes`
 * para no perderlos ni darlos por guardados dos veces.
 */
export const autoConfirmarGastosBanco = async (
  userId: string,
  filas: FilaMovimiento[],
  gastosRecurrentes: CargoFijo[] = [],
): Promise<ResultadoAutoConfirmar> => {
  if (!filas.length) return sinGuardar(filas);

  const [reglasRes, fijosRes, transferRes] = await Promise.all([
    supabase.from('category_rules').select('comercio, categoria').eq('user_id', userId),
    supabase.from('fixed_expense_rules').select('comercio').eq('user_id', userId),
    supabase.from('transfer_rules').select('patron_concepto, banco_destino, etiqueta, activa').eq('user_id', userId),
  ]);
  const reglas = (reglasRes.data || []) as Regla[];
  const reglasFijos = (fijosRes.data || []).map((r: any) => String(r.comercio || '').toUpperCase());
  const reglasTransfer = (transferRes.data || []) as TransferRule[];

  const movimientos = clasificarFilas(filas, reglas, reglasFijos, gastosRecurrentes.map(g => g.name), reglasTransfer);
  const aGuardar = gastosParaAutoguardar(movimientos);
  const idsGuardados = new Set<string>();

  if (aGuardar.length) {
    try {
      await guardarGastosImportados(userId, aGuardar.map(m => ({
        concepto: m.concepto, importe: m.importe, fecha: m.fecha, categoria: m.categoria,
      })));
    } catch (err) {
      console.error('No se pudieron autoguardar los gastos del banco', err);
      return sinGuardar(filas);
    }
    const ids = aGuardar.map(m => m.origenId).filter((x): x is string => !!x);
    for (let i = 0; i < ids.length; i += 200) {
      const lote = ids.slice(i, i + 200);
      const { error } = await supabase.from('bank_transactions' as any).update({ reviewed: true } as any).in('id', lote);
      if (error) console.error('Error marcando movimientos auto-guardados', error);
      else lote.forEach(id => idsGuardados.add(id));
    }
  }

  const pendientes = filas.filter(f => !f.origenId || !idsGuardados.has(f.origenId));
  return { guardados: idsGuardados.size, pendientes };
};
