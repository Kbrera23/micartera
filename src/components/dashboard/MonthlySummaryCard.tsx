import { useMemo } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Expense, Category } from '@/hooks/useSupabaseFinances';
import { formatCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';

interface MonthlySummaryCardProps {
  expenses: Expense[];
  categories: Category[];
}

export const MonthlySummaryCard = ({ expenses, categories }: MonthlySummaryCardProps) => {
  const summary = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const prevDate = new Date(currentYear, currentMonth - 1, 1);
    const prevMonth = prevDate.getMonth();
    const prevYear = prevDate.getFullYear();

    // Exclude hidden payment records from the user-facing summary
    const visibleExpenses = expenses.filter(e => !e.is_payment_record);

    const inMonth = (e: Expense, month: number, year: number) => {
      const d = new Date(e.created_at);
      return d.getMonth() === month && d.getFullYear() === year;
    };

    const currentExpenses = visibleExpenses.filter(e => inMonth(e, currentMonth, currentYear));
    const previousExpenses = visibleExpenses.filter(e => inMonth(e, prevMonth, prevYear));

    const currentTotal = currentExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const previousTotal = previousExpenses.reduce((sum, e) => sum + Number(e.amount), 0);

    // Top category this month
    const totalsByCategory = new Map<string, number>();
    currentExpenses.forEach(e => {
      if (!e.category_id) return;
      totalsByCategory.set(e.category_id, (totalsByCategory.get(e.category_id) || 0) + Number(e.amount));
    });

    let topCategory: { name: string; icon: string; color: string; total: number } | null = null;
    totalsByCategory.forEach((total, categoryId) => {
      const cat = categories.find(c => c.id === categoryId);
      if (!cat) return;
      if (!topCategory || total > topCategory.total) {
        topCategory = { name: cat.name, icon: cat.icon, color: cat.color, total };
      }
    });

    const hasPreviousData = previousExpenses.length > 0;
    const diff = currentTotal - previousTotal;
    const percentChange = hasPreviousData && previousTotal > 0
      ? (diff / previousTotal) * 100
      : 0;

    return {
      currentTotal,
      previousTotal,
      hasPreviousData,
      diff,
      percentChange,
      topCategory,
      hasCurrentData: currentExpenses.length > 0,
    };
  }, [expenses, categories]);

  const isUp = summary.diff > 0;
  const isDown = summary.diff < 0;

  const monthName = new Date().toLocaleDateString('es-ES', { month: 'long' });
  const capitalizedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);

  return (
    <div className="glass-card rounded-xl">
      <div className="p-6">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h3 className="text-sm font-medium text-foreground">Resumen del mes</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">{capitalizedMonth}</p>
          </div>

          {summary.hasPreviousData ? (
            <div
              className={cn(
                'flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium tabular',
                isUp && 'bg-expense-light text-expense',
                isDown && 'bg-income-light text-income',
                !isUp && !isDown && 'bg-muted text-muted-foreground'
              )}
            >
              {isUp && <TrendingUp className="h-3.5 w-3.5" />}
              {isDown && <TrendingDown className="h-3.5 w-3.5" />}
              {!isUp && !isDown && <Minus className="h-3.5 w-3.5" />}
              {Math.abs(summary.percentChange).toFixed(1).replace('.', ',')}%
            </div>
          ) : (
            <div className="rounded-md px-2 py-1 text-xs font-medium bg-muted text-muted-foreground">
              Primer mes registrado
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div>
            <p className="text-xs text-muted-foreground">Gastado este mes</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-foreground font-mono">
              {formatCurrency(summary.currentTotal)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Mes anterior</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-muted-foreground/70 font-mono">
              {summary.hasPreviousData ? formatCurrency(summary.previousTotal) : '—'}
            </p>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-border">
          {summary.topCategory ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-base">
                  {summary.topCategory.icon}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Mayor gasto en</p>
                  <p className="text-sm font-medium text-foreground">{summary.topCategory.name}</p>
                </div>
              </div>
              <p className="text-sm font-semibold text-foreground font-mono">
                {formatCurrency(summary.topCategory.total)}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {summary.hasCurrentData
                ? 'Asigna categorías a tus gastos para ver el desglose.'
                : 'Aún no hay gastos registrados este mes.'}
            </p>
          )}
        </div>

        {summary.hasPreviousData && (
          <p className="mt-4 text-xs text-muted-foreground">
            {isUp && (
              <>Estás gastando <span className="font-medium text-expense">{formatCurrency(Math.abs(summary.diff))}</span> más que el mes pasado.</>
            )}
            {isDown && (
              <>Has gastado <span className="font-medium text-income">{formatCurrency(Math.abs(summary.diff))}</span> menos que el mes pasado.</>
            )}
            {!isUp && !isDown && <>Mismo nivel de gasto que el mes anterior.</>}
          </p>
        )}
      </div>
    </div>
  );
};
