import { useState, useMemo } from 'react';
import { Receipt, RefreshCw, Plus } from 'lucide-react';
import { AddExpenseForm } from '@/components/AddExpenseFormNew';
import { Button } from '@/components/ui/button';
import { ExpenseListNew } from '@/components/ExpenseListNew';
import { ExpenseFrequency, BankType, Expense, Category } from '@/hooks/useSupabaseFinances';
import { BankExcelImporter } from '@/components/BankExcelImporter';
import { RecategorizeButton } from '@/components/RecategorizeButton';
import { EditExpenseModal } from '@/components/EditExpenseModal';
import { ExpenseFilters } from '@/components/ExpenseFilters';
import { useExpenseFilters } from '@/hooks/useExpenseFilters';
import { formatCurrency, formatCurrencyCompact } from '@/lib/currency';

interface ExpensesSectionProps {
  recurringExpenses: Expense[];
  oneTimeExpenses: Expense[];
  totalRecurring: number;
  totalOneTime: number;
  onAddExpense: (name: string, amount: number, isRecurring: boolean, frequency: ExpenseFrequency, bank?: BankType) => void;
  onRemoveExpense: (id: string) => void;
  onUpdateExpense: (id: string, updates: Partial<Expense>) => Promise<void>;
  categories?: Category[];
  refetch?: () => void;
}

export const ExpensesSection = ({
  recurringExpenses,
  oneTimeExpenses,
  totalRecurring,
  totalOneTime,
  onAddExpense,
  onRemoveExpense,
  onUpdateExpense,
  categories = [],
  refetch,
}: ExpensesSectionProps) => {
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [showForm, setShowForm] = useState(false);

  const visibleRecurring = useMemo(
    () => recurringExpenses.filter(e => !e.is_payment_record),
    [recurringExpenses]
  );
  const visibleOneTime = useMemo(
    () => oneTimeExpenses.filter(e => !e.is_payment_record),
    [oneTimeExpenses]
  );

  // Selector de mes: los gastos únicos se agrupan por la fecha del movimiento.
  const monthKey = (d: string) => (d || '').slice(0, 7);
  const MESES_ES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const monthLabel = (k: string) => {
    const [y, m] = k.split('-');
    const n = MESES_ES[parseInt(m) - 1] || '';
    return `${n.charAt(0).toUpperCase()}${n.slice(1)} ${y}`;
  };
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const e of visibleOneTime) { const k = monthKey(e.created_at); if (k) set.add(k); }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [visibleOneTime]);
  const [mes, setMes] = useState<string>('');
  const mesActivo = mes || availableMonths[0] || 'todos';

  const scopedOneTime = useMemo(
    () => mesActivo === 'todos' ? visibleOneTime : visibleOneTime.filter(e => monthKey(e.created_at) === mesActivo),
    [visibleOneTime, mesActivo]
  );

  const allExpenses = useMemo(
    () => [...visibleRecurring, ...scopedOneTime],
    [visibleRecurring, scopedOneTime]
  );

  const { filters, setFilters, filteredExpenses, totalCount, filteredCount } = useExpenseFilters(allExpenses);

  const filteredRecurring = useMemo(() => filteredExpenses.filter(e => e.is_recurring), [filteredExpenses]);
  const filteredOneTime = useMemo(() => filteredExpenses.filter(e => !e.is_recurring), [filteredExpenses]);

  // Solo gastos mensuales: trimestrales/anuales se descuentan al pulsar "Hecho"
  const filteredRecurringTotal = useMemo(() =>
    filteredRecurring
      .filter(e => e.frequency === 'monthly')
      .reduce((sum, e) => sum + e.amount, 0),
    [filteredRecurring]);

  const filteredOneTimeTotal = useMemo(() =>
    filteredOneTime.reduce((sum, e) => sum + e.amount, 0),
    [filteredOneTime]);

  // Total del periodo seleccionado: fijos mensuales + gastos únicos del mes (o de todos).
  const recurringMensual = useMemo(
    () => visibleRecurring.filter(e => e.frequency === 'monthly').reduce((s, e) => s + e.amount, 0),
    [visibleRecurring]
  );
  const oneTimeScopedTotal = useMemo(
    () => scopedOneTime.reduce((s, e) => s + e.amount, 0),
    [scopedOneTime]
  );
  const totalGastos = recurringMensual + oneTimeScopedTotal;
  const totalLabel = mesActivo === 'todos' ? 'Total (todos los meses)' : `Total ${monthLabel(mesActivo)}`;

  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Gastos</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {totalLabel}: <span className="text-foreground font-medium font-mono">{formatCurrency(totalGastos)}</span>
            <span className="hidden sm:inline">
              {' · '}Recurrentes <span className="text-foreground font-mono">{formatCurrency(totalRecurring)}</span>
              {' · '}Únicos <span className="text-foreground font-mono">{formatCurrency(totalOneTime)}</span>
            </span>
          </p>
        </div>
        {availableMonths.length > 0 && (
          <select
            value={mesActivo}
            onChange={e => setMes(e.target.value)}
            className="h-9 rounded-md text-sm px-3 bg-card border border-border text-foreground"
            aria-label="Mes"
          >
            {availableMonths.map(k => <option key={k} value={k}>{monthLabel(k)}</option>)}
            <option value="todos">Todos los meses</option>
          </select>
        )}
      </div>

      {/* Importador bancario */}
      <div className="glass-card rounded-xl p-5">
        <BankExcelImporter onImported={refetch ?? (() => {})} gastosRecurrentes={visibleRecurring} />
        <div className="mt-3 flex justify-end">
          <RecategorizeButton expenses={visibleOneTime} categories={categories} onDone={refetch} />
        </div>
      </div>

      {/* Filtros */}
      <ExpenseFilters
        filters={filters}
        onFiltersChange={setFilters}
        totalExpenses={totalCount}
        filteredCount={filteredCount}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Formulario */}
        <div className="lg:col-span-1">
          <div className="glass-card rounded-xl p-5 sticky top-4">
            <Button
              type="button"
              variant="ghost"
              className="h-auto w-full justify-start p-0 hover:bg-transparent"
              aria-expanded={showForm}
              aria-controls="add-expense-form"
              onClick={() => setShowForm(previous => !previous)}
            >
              <div className="p-1.5 rounded-lg bg-muted">
                <Plus className="w-4 h-4 text-muted-foreground" />
              </div>
              <span className="font-semibold text-foreground">Añadir Gasto</span>
            </Button>
            {showForm && (
              <div id="add-expense-form" className="mt-4">
                <AddExpenseForm onAddExpense={onAddExpense} />
              </div>
            )}
          </div>
        </div>

        {/* Listas */}
        <div className="lg:col-span-2 space-y-4">
          {filteredCount === 0 ? (
            <div className="glass-card rounded-xl py-14 text-center">
              <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-muted/50 flex items-center justify-center">
                <RefreshCw className="w-7 h-7 text-muted-foreground/50" />
              </div>
              <p className="text-lg font-medium text-foreground">No se encontraron gastos</p>
              <p className="text-sm text-muted-foreground mt-1">
                Intenta con otros filtros o añade un nuevo gasto
              </p>
            </div>
          ) : (
            <>
              {filteredRecurring.length > 0 && (
                <ExpenseListNew
                  title="Gastos Recurrentes"
                  expenses={filteredRecurring}
                  total={filteredRecurringTotal}
                  isRecurring={true}
                  onRemove={onRemoveExpense}
                  onEdit={setEditingExpense}
                  showFrequency={true}
                />
              )}
              {filteredOneTime.length > 0 && (
                <ExpenseListNew
                  title="Gastos Únicos"
                  expenses={filteredOneTime}
                  total={filteredOneTimeTotal}
                  isRecurring={false}
                  onRemove={onRemoveExpense}
                  onEdit={setEditingExpense}
                  showFrequency={false}
                />
              )}
            </>
          )}
        </div>
      </div>

      {editingExpense && (
        <EditExpenseModal
          expense={editingExpense}
          isOpen={!!editingExpense}
          onClose={() => setEditingExpense(null)}
          onSave={onUpdateExpense}
          categories={categories}
        />
      )}
    </div>
  );
};
