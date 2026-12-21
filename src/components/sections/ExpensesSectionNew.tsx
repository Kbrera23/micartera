import { useState, useMemo } from 'react';
import { RefreshCw, Plus, Repeat, ChevronDown } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { MovimientosList } from '@/components/MovimientosList';
import { AddExpenseForm } from '@/components/AddExpenseFormNew';
import { Button } from '@/components/ui/button';
import { ExpenseListNew } from '@/components/ExpenseListNew';
import { ExpenseFrequency, BankType, Expense, Category } from '@/hooks/useSupabaseFinances';
import { RecategorizeButton } from '@/components/RecategorizeButton';
import { Cifra } from '@/components/Cifra';
import { idsAhorro } from '@/lib/gastoDelMes';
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
  /** Lo que te toca al día de media este mes: los días por encima salen en rojo. */
  mediaDiaria?: number;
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
  mediaDiaria,
}: ExpensesSectionProps) => {
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showFijos, setShowFijos] = useState(false);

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
  // Misma definición que el Resumen y el Informe: la categoría Ahorro no es gasto
  const { gastoDia, ahorroMes, nGasto } = useMemo(() => {
    const ahorro = idsAhorro(categories);
    let gastoDia = 0, ahorroMes = 0, nGasto = 0;
    for (const e of scopedOneTime) {
      if (e.category_id && ahorro.has(e.category_id)) ahorroMes += Number(e.amount || 0);
      else { gastoDia += Number(e.amount || 0); nGasto++; }
    }
    return { gastoDia, ahorroMes, nGasto };
  }, [scopedOneTime, categories]);

  return (
    <div className="space-y-8">

      {/* Cabecera: qué mes y cuánto */}
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-base font-medium text-muted-foreground">Gastos</h1>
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
        <Cifra valor={gastoDia} className="mt-4 text-[60px] sm:text-[76px] text-foreground" />
        <p className="mt-3 max-w-xl text-[15px] text-muted-foreground">
          gastados en el día a día {mesActivo === 'todos' ? 'en total' : `en ${monthLabel(mesActivo).toLowerCase()}`}, en {nGasto} {nGasto === 1 ? 'movimiento' : 'movimientos'}.
          {(recurringMensual > 0 || ahorroMes > 0) && ' Aparte, '}
          {recurringMensual > 0 && <><span className="text-foreground font-mono">{formatCurrency(recurringMensual)}</span> de gastos fijos al mes</>}
          {recurringMensual > 0 && ahorroMes > 0 && ' y '}
          {ahorroMes > 0 && <><span className="text-foreground font-mono">{formatCurrency(ahorroMes)}</span> apartados a ahorro</>}
          {(recurringMensual > 0 || ahorroMes > 0) && '.'}
        </p>
      </div>

      {/* Buscar / filtrar + acciones */}
      <div className="flex flex-wrap items-start gap-2">
        <div className="flex-1 min-w-[260px]">
          <ExpenseFilters
            filters={filters}
            onFiltersChange={setFilters}
            totalExpenses={totalCount}
            filteredCount={filteredCount}
          />
        </div>
        <Button size="sm" className="h-9 gap-1.5" onClick={() => setShowForm(true)}>
          <Plus className="w-4 h-4" />Añadir gasto
        </Button>
        <RecategorizeButton expenses={visibleOneTime} categories={categories} onDone={refetch} />
      </div>

      {/* Movimientos: la lista, directamente */}
      {filteredOneTime.length === 0 ? (
        <div className="border-y border-border py-14 text-center">
          <RefreshCw className="w-6 h-6 mx-auto mb-3 text-muted-foreground/50" />
          <p className="text-sm font-medium text-foreground">No hay movimientos</p>
          <p className="text-sm text-muted-foreground mt-1">
            {filteredCount === 0 && totalCount > 0 ? 'Prueba con otros filtros.' : 'Llegarán del banco al revisarlos en el Resumen.'}
          </p>
        </div>
      ) : (
        <MovimientosList
          expenses={filteredOneTime}
          categories={categories}
          agruparPorDia={filters.sortBy === 'date'}
          onEdit={setEditingExpense}
          onRemove={onRemoveExpense}
          mediaDiaria={mesActivo === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}` ? mediaDiaria : undefined}
        />
      )}

      {/* Gastos fijos (recurrentes): discretos y plegados */}
      {visibleRecurring.length > 0 && (
        <div className="border-y border-border">
          <button
            type="button"
            onClick={() => setShowFijos(v => !v)}
            aria-expanded={showFijos}
            className="flex w-full items-center gap-3 py-3.5 text-left"
          >
            <Repeat className="h-4 w-4 text-muted-foreground" />
            <span className="flex-1 text-sm text-foreground">
              Gastos fijos <span className="text-muted-foreground">({visibleRecurring.length})</span>
            </span>
            <span className="text-sm font-mono text-muted-foreground">{formatCurrency(recurringMensual)} al mes</span>
            <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${showFijos ? 'rotate-180' : ''}`} />
          </button>
          {showFijos && (
            <div className="border-t border-border pb-2">
              <p className="pt-3 pb-1 text-xs text-muted-foreground">
                Pagos que se repiten cada mes. Cuentan en «Gastos fijos» del Resumen y no se vuelven a sumar cuando llegan del banco.
              </p>
              <ExpenseListNew
                title="Gastos fijos"
                expenses={filteredRecurring.length ? filteredRecurring : visibleRecurring}
                total={filteredRecurringTotal}
                isRecurring={true}
                onRemove={onRemoveExpense}
                onEdit={setEditingExpense}
                showFrequency={true}
                abiertoInicial
                sinCabecera
              />
            </div>
          )}
        </div>
      )}

      {/* Añadir gasto a mano (efectivo, algo que no pasa por el banco…) */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md p-0 border-0 bg-transparent shadow-none">
          <DialogTitle className="sr-only">Añadir gasto</DialogTitle>
          <AddExpenseForm
            onAddExpense={(...args) => { onAddExpense(...args); setShowForm(false); }}
          />
        </DialogContent>
      </Dialog>

      {editingExpense && (
        <EditExpenseModal
          expense={editingExpense}
          isOpen={!!editingExpense}
          onClose={() => setEditingExpense(null)}
          onSave={onUpdateExpense}
          categories={categories}
          onRemove={onRemoveExpense}
        />
      )}
    </div>
  );
};
