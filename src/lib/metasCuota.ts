/**
 * Cuota mensual de las metas de ahorro (purchase_goals), calculada igual en
 * toda la app: lo que falta por ahorrar entre los meses que quedan hasta la
 * fecha objetivo. Solo cuentan las metas activas.
 *
 * Esta es la misma fórmula que usaba useSupabaseFinances.ts para "dinero
 * libre" — se saca a este módulo para que el Informe mensual (que antes no
 * la restaba) dé el mismo resultado que el Resumen.
 */

export interface MetaParaCuota {
  target_amount: number;
  current_amount: number;
  target_date: string;
  status: 'active' | 'pending';
}

export const mesesHastaFecha = (targetDate: string, hoy: Date = new Date()): number => {
  const target = new Date(targetDate);
  const months =
    (target.getFullYear() - hoy.getFullYear()) * 12 +
    (target.getMonth() - hoy.getMonth());
  return Math.max(1, months);
};

export const cuotaMensual = (meta: MetaParaCuota, hoy: Date = new Date()): number => {
  const restante = meta.target_amount - meta.current_amount;
  if (restante <= 0) return 0;
  return restante / mesesHastaFecha(meta.target_date, hoy);
};

/** Suma de cuotas mensuales de todas las metas activas. */
export const cuotaMensualMetas = (metas: MetaParaCuota[], hoy: Date = new Date()): number =>
  metas
    .filter(m => m.status === 'active')
    .reduce((s, m) => s + cuotaMensual(m, hoy), 0);
