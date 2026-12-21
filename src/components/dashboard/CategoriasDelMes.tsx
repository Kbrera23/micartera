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

  const max = Math.max(...inf.porCategoria.map(c => Math.max(c.importe, c.media || 0)), 1);
  const media = inf.comparativa.media;
  const deltaTotal = media && media.gasto > 0 ? Math.round(((inf.gasto - media.gasto) / media.gasto) * 100) : null;

  return (
    <section aria-labelledby="en-que-se-va">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="en-que-se-va" className="text-[19px] font-bold tracking-tight text-foreground">En qué se va</h2>
        {media && <span className="text-[13px] text-muted-foreground">la raya, tu media</span>}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {tituloMes(inf.clave)}: <span className="font-mono font-semibold text-foreground">{formatCurrency(inf.gasto)}</span>
        {deltaTotal !== null && (
          <span className={cn('ml-1', deltaTotal > 10 ? 'text-expense' : deltaTotal < -10 ? 'text-income' : '')}>
            ({deltaTotal > 0 ? '+' : ''}{deltaTotal} % frente a tu media)
          </span>
        )}
      </p>

      <ul className="mt-3">
        {inf.porCategoria.map(c => {
          const pasa = c.media > 0 && c.importe > c.media * 1.15;
          const d = c.media > 0 ? Math.round(((c.importe - c.media) / c.media) * 100) : null;
          return (
            <li key={c.nombre} className="space-y-1.5 py-2">
              <div className="flex items-baseline justify-between gap-4 text-[15px]">
                <span className="truncate text-foreground">{c.nombre}</span>
                <span className="font-mono font-semibold text-foreground">{formatCurrency(c.importe)}</span>
              </div>
              <div
                className="relative h-1.5 rounded-full bg-secondary"
                role="img"
                aria-label={d === null ? `${c.nombre}: sin media todavía` : `${c.nombre}: ${d > 0 ? '+' : ''}${d} % frente a tu media`}
              >
                <div
                  className={cn('h-full rounded-full', pasa ? 'bg-expense' : 'bg-muted-foreground')}
                  style={{ width: `${Math.min(100, (c.importe / max) * 100)}%` }}
                />
                {c.media > 0 && (
                  <div
                    className="absolute -top-1 h-3.5 w-0.5 rounded-full bg-foreground"
                    style={{ left: `calc(${Math.min(100, (c.media / max) * 100)}% - 1px)` }}
                    aria-hidden
                  />
                )}
              </div>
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
