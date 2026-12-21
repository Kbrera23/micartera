import { useMemo } from 'react';
import type { Category, Expense } from '@/hooks/useSupabaseFinances';
import { formatCurrency } from '@/lib/currency';
import { CategoryIcon } from '@/components/CategoryIcon';
import { cn } from '@/lib/utils';

interface Props {
  expenses: Expense[];
  categories: Category[];
  /** Agrupar por día (cuando se ordena por fecha). Si no, lista plana en el orden recibido. */
  agruparPorDia?: boolean;
  onEdit: (e: Expense) => void;
  /** Ya no se usa aquí: eliminar está en la ventana de editar. */
  onRemove?: (id: string) => void;
  /** Media diaria del mes: el total de un día por encima sale en rojo. */
  mediaDiaria?: number;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "2026-12-13" → "Sábado, 13 dic" (a partir de la parte de fecha, sin zona horaria). */
export const etiquetaDia = (dia: string): string => {
  const [y, m, d] = dia.split('-').map(Number);
  if (!y || !m || !d) return 'Sin fecha';
  const fecha = new Date(y, m - 1, d);
  const nombre = DIAS[fecha.getDay()];
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)}, ${d} ${MESES[m - 1]}`;
};

/** Agrupa gastos por día (AAAA-MM-DD), del más reciente al más antiguo, manteniendo el orden dentro del día. */
export const agruparGastosPorDia = (expenses: Expense[]): { dia: string; gastos: Expense[]; total: number }[] => {
  const mapa = new Map<string, Expense[]>();
  for (const e of expenses) {
    const dia = (e.created_at || '').slice(0, 10) || 'sin-fecha';
    if (!mapa.has(dia)) mapa.set(dia, []);
    mapa.get(dia)!.push(e);
  }
  return Array.from(mapa.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dia, gastos]) => ({ dia, gastos, total: gastos.reduce((s, g) => s + g.amount, 0) }));
};

/**
 * Lista de movimientos (gastos puntuales) al estilo de la app del banco:
 * agrupada por día, cada fila con icono de categoría, concepto, categoría e importe.
 * Tocar una fila la edita; la papelera aparece al pasar por encima (en móvil, siempre).
 */
export const MovimientosList = ({ expenses, categories, agruparPorDia = true, onEdit, onRemove, mediaDiaria }: Props) => {
  const catPorId = useMemo(() => new Map(categories.map(c => [c.id, c])), [categories]);
  const grupos = useMemo(
    () => (agruparPorDia ? agruparGastosPorDia(expenses) : [{ dia: '', gastos: expenses, total: 0 }]),
    [expenses, agruparPorDia],
  );

  const Fila = ({ e }: { e: Expense }) => {
    const cat = e.category_id ? catPorId.get(e.category_id) : undefined;
    return (
      <li className="-mx-2 px-2 rounded-md hover:bg-card transition-colors">
        <button
          type="button"
          onClick={() => onEdit(e)}
          className="flex w-full min-w-0 items-center gap-3 py-2.5 text-left"
          aria-label={`Editar ${e.name}`}
        >
          <span className="grid w-5 shrink-0 place-items-center" aria-hidden>
            <CategoryIcon icon={cat?.icon} className="h-4 w-4 text-muted-foreground" />
          </span>
          <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-3">
            <span className="block truncate text-[15px] text-foreground sm:max-w-[55%]">{e.name}</span>
            <span className="block truncate text-xs text-muted-foreground sm:text-[13px]">
              {cat?.name || 'Sin categoría'}
              {!agruparPorDia && e.created_at && `, ${etiquetaDia(e.created_at.slice(0, 10)).toLowerCase()}`}
            </span>
          </span>
          <span className="shrink-0 text-[15px] font-semibold font-mono text-foreground">
            −{formatCurrency(e.amount)}
          </span>
        </button>
      </li>
    );
  };

  return (
    <div className="space-y-6">
      {grupos.map(g => (
        <section key={g.dia || 'todo'}>
          {agruparPorDia && (
            <div className="flex items-baseline justify-between border-b border-border pb-1.5">
              <h3 className="text-sm font-bold text-foreground">{etiquetaDia(g.dia)}</h3>
              <span
                className={cn(
                  'font-mono text-sm font-semibold',
                  mediaDiaria && mediaDiaria > 0 && g.total > mediaDiaria ? 'text-expense' : 'text-foreground/80',
                )}
              >
                −{formatCurrency(g.total)}
              </span>
            </div>
          )}
          <ul className={cn('divide-y divide-border/60', !agruparPorDia && 'border-t border-border')}>
            {g.gastos.map(e => <Fila key={e.id} e={e} />)}
          </ul>
        </section>
      ))}
    </div>
  );
};
