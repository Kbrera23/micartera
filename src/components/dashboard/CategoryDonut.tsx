import { useMemo } from 'react';
import { formatCurrency } from '@/lib/currency';
import type { Expense, Category } from '@/hooks/useSupabaseFinances';

/**
 * Gasto por categoría del último mes con datos: lista con barras finas
 * (monocromo), importe y % del total. Más de 7 categorías → «Resto».
 */

interface Props {
  expenses: Expense[];
  categories: Category[];
}

const keyOf = (d: string) => (d || '').slice(0, 7);
const MESES_ES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const SIN_CAT = { name: 'Sin categoría', color: '#64748b' };

export const CategoryDonut = ({ expenses, categories }: Props) => {
  const { data, total, mesLabel } = useMemo(() => {
    const catById = new Map(categories.map(c => [c.id, c]));

    // Agrupar por mes → categoría
    const byMonth = new Map<string, Map<string, number>>();
    for (const e of expenses) {
      if (e.is_payment_record) continue;
      const amt = Number(e.amount || 0);
      if (!(amt > 0)) continue;
      const k = keyOf(e.created_at);
      if (!k) continue;
      if (!byMonth.has(k)) byMonth.set(k, new Map());
      const cid = e.category_id || '__sin__';
      const m = byMonth.get(k)!;
      m.set(cid, (m.get(cid) || 0) + amt);
    }

    const keysDesc = Array.from(byMonth.keys()).sort((a, b) => b.localeCompare(a));
    const mesKey = keysDesc[0] || '';
    const mesMap = byMonth.get(mesKey) || new Map<string, number>();

    const arr = Array.from(mesMap.entries())
      .map(([cid, value]) => {
        const cat = catById.get(cid);
        return {
          name: cat?.name || SIN_CAT.name,
          color: cat?.color || SIN_CAT.color,
          value,
        };
      })
      .sort((a, b) => b.value - a.value);

    const total = arr.reduce((s, x) => s + x.value, 0);

    let mesLabel = '';
    const [y, m] = mesKey.split('-');
    if (m) {
      const n = MESES_ES[parseInt(m) - 1] || '';
      mesLabel = `${n.charAt(0).toUpperCase()}${n.slice(1)} ${y}`;
    }

    return { data: arr, total, mesLabel };
  }, [expenses, categories]);

  if (data.length === 0) return null;

  const MAX = 7;
  const top = data.slice(0, MAX);
  const resto = data.slice(MAX).reduce((acc, d) => acc + d.value, 0);
  const filas = resto > 0 ? [...top, { name: 'Resto', color: '', value: resto }] : top;
  const max = Math.max(...filas.map(f => f.value), 1);

  return (
    <div className="glass-card rounded-xl p-5">
      <div className="flex items-baseline justify-between gap-3 mb-4">
        <h3 className="text-sm font-medium text-foreground">Gasto por categoría</h3>
        <span className="text-xs text-muted-foreground">{mesLabel}</span>
      </div>

      <div className="space-y-3">
        {filas.map((d, i) => {
          const pct = total > 0 ? (d.value / total) * 100 : 0;
          return (
            <div key={i}>
              <div className="flex items-baseline gap-2 text-sm">
                <span className="text-foreground truncate flex-1">{d.name}</span>
                <span className="text-foreground font-mono">{formatCurrency(d.value)}</span>
                <span className="text-muted-foreground text-xs w-9 text-right tabular">{pct.toFixed(0)}%</span>
              </div>
              <div className="mt-1.5 h-1 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full bg-foreground/80" style={{ width: `${(d.value / max) * 100}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 pt-4 border-t border-border flex items-baseline justify-between text-sm">
        <span className="text-muted-foreground">Total</span>
        <span className="font-semibold text-foreground font-mono">{formatCurrency(total)}</span>
      </div>
    </div>
  );
};
