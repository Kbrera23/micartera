import { useMemo } from 'react';
import { formatCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';
import { construirInforme, mesesConDatos, tituloMes } from '@/lib/monthlyReport';
import type { Expense, Category } from '@/hooks/useSupabaseFinances';

interface Props {
  expenses: Expense[];
  categories: Category[];
}

/**
 * En qué se va el dinero del mes y cómo va cada categoría frente a tu media.
 * Usa la misma definición de gasto que el informe (sin fijos y sin Ahorro).
 */
export const CategoriasDelMes = ({ expenses, categories }: Props) => {
  const inf = useMemo(() => {
    const gastos = expenses.map(e => ({
      id: e.id,
      name: e.name,
      amount: Number(e.amount || 0),
      created_at: e.created_at,
      category_id: e.category_id,
      is_recurring: e.is_recurring,
      frequency: e.frequency,
      is_payment_record: e.is_payment_record,
    }));
    const clave = mesesConDatos(gastos)[0];
    if (!clave) return null;
    return construirInforme(
      { gastos, categorias: categories, ingresos: [], traspasos: [], fotos: [], nomina: 0, alquiler: 0 },
      clave,
    );
  }, [expenses, categories]);

  if (!inf || inf.porCategoria.length === 0) return null;

  const max = inf.porCategoria[0]?.importe || 1;
  const media = inf.comparativa.media;
  const deltaTotal = media && media.gasto > 0 ? Math.round(((inf.gasto - media.gasto) / media.gasto) * 100) : null;

  return (
    <section>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">En qué se va</h2>
        <p className="text-sm text-muted-foreground">
          {tituloMes(inf.clave)}: <span className="font-mono font-medium text-foreground">{formatCurrency(inf.gasto)}</span>
          {deltaTotal !== null && (
            <span className={cn('ml-1', deltaTotal > 0 ? 'text-expense' : 'text-income')}>
              ({deltaTotal > 0 ? '+' : ''}{deltaTotal} % frente a tu media)
            </span>
          )}
        </p>
      </div>

      <ul className="mt-4 border-t border-border">
        {inf.porCategoria.map(c => {
          const d = c.media > 0 ? Math.round(((c.importe - c.media) / c.media) * 100) : null;
          return (
            <li key={c.nombre} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 border-b border-border py-3 sm:grid-cols-[160px_minmax(0,1fr)_100px_150px]">
              <span className="truncate text-[15px] text-foreground">{c.nombre}</span>
              <span className="text-right font-mono text-[15px] font-medium text-foreground sm:order-3">{formatCurrency(c.importe)}</span>
              <div className="col-span-2 h-1.5 rounded-full bg-secondary sm:order-2 sm:col-span-1">
                <div className="h-full rounded-full bg-foreground" style={{ width: `${(c.importe / max) * 100}%` }} />
              </div>
              <span
                className={cn(
                  'col-span-2 text-xs sm:order-4 sm:col-span-1 sm:text-right',
                  d === null ? 'text-muted-foreground' : d > 10 ? 'text-expense' : d < -10 ? 'text-income' : 'text-muted-foreground',
                )}
              >
                {d === null
                  ? ''
                  : Math.abs(d) <= 10
                    ? 'Como siempre'
                    : `${d > 0 ? '+' : ''}${d} % frente a tu media`}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        Sin gastos fijos ni lo que apartas a ahorro.
        {media ? ` La media usa ${media.meses} ${media.meses === 1 ? 'mes anterior' : 'meses anteriores'}.` : ''}
      </p>
    </section>
  );
};
