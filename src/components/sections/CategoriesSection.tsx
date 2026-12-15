import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Trash2, Tag, TrendingUp, AlertTriangle, FolderOpen, Sparkles, Pencil, PiggyBank } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Category, MonthlySaving, BankType, Expense } from '@/hooks/useSupabaseFinances';
import { formatCurrency, formatCurrencyCompact } from '@/lib/currency';
import { Cifra } from '@/components/Cifra';
import { esCategoriaAhorro } from '@/lib/gastoDelMes';
import { CategoryIcon, ICONOS_DISPONIBLES } from '@/components/CategoryIcon';
import { cn } from '@/lib/utils';

const MONTHS_ES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const BANK_LABELS: Record<BankType, string> = { santander:'Santander', lacaixa:'La Caixa', ing:'ING', revolut:'Revolut', bbva:'BBVA', traderepublic:'Trade Republic' };
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface CategoryWithStats {
  category: Category;
  total: number;
  percentage: number;
  remaining: number;
  isOverBudget: boolean;
}

interface CategoriesSectionProps {
  categories: Category[];
  expensesByCategory: CategoryWithStats[];
  expenses?: Expense[];
  onAddCategory: (name: string, color: string, icon: string, budgetLimit: number) => Promise<void>;
  onUpdateCategory: (id: string, updates: Partial<Category>) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  monthlySavings?: MonthlySaving[];
}

const monthKey = (d: string) => (d || '').slice(0, 7);
const monthLabel = (key: string) => {
  const [y, m] = key.split('-');
  return `${capitalize(MONTHS_ES[parseInt(m) - 1] || '')} ${y}`;
};

const PRESET_COLORS = [
  '#10b981', '#3b82f6', '#8b5cf6', '#f59e0b',
  '#ef4444', '#ec4899', '#6366f1', '#6b7280',
  '#14b8a6', '#f97316', '#84cc16', '#06b6d4',
];

const PRESET_ICONS = ICONOS_DISPONIBLES;

const normalizeCategoryName = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es-ES');

const getUniqueCategories = (items: Category[]) => {
  const seen = new Set<string>();
  return items.filter(category => {
    const key = normalizeCategoryName(category.name);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

interface CategoryModalProps {
  initial?: Partial<Category>;
  title: string;
  onClose: () => void;
  onSave: (name: string, color: string, icon: string, budgetLimit: number) => Promise<void>;
}

const CategoryModal = ({ initial, title, onClose, onSave }: CategoryModalProps) => {
  const [name, setName] = useState(initial?.name || '');
  const [color, setColor] = useState(initial?.color || '#10b981');
  const [icon, setIcon] = useState(initial?.icon || '📁');
  const [budgetLimit, setBudgetLimit] = useState(initial?.budget_limit?.toString() || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave(name.trim(), color, icon, parseFloat(budgetLimit) || 0);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 bg-zinc-950/30 flex items-center justify-center z-50 p-4">
      <div className="glass-card-elevated rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-border/50">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-muted">
              <Tag className="w-5 h-5 text-primary" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">{title}</h3>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-muted/50 rounded-lg transition-colors text-muted-foreground">✕</button>
        </div>

        <div className="p-6 space-y-5">
          {/* Preview */}
          <div className="flex items-center gap-3 p-4 rounded-xl" style={{ background: 'hsl(var(--muted))' }}>
            <span className="grid h-11 w-11 place-items-center rounded-xl border border-border/50" style={{ background: 'hsl(var(--card))' }}>
              <CategoryIcon icon={icon} className="h-5 w-5 text-foreground" />
            </span>
            <div>
              <p className="font-semibold text-foreground">{name || 'Nombre categoría'}</p>
              <p className="text-xs text-muted-foreground">
                Presupuesto: {budgetLimit ? formatCurrencyCompact(parseFloat(budgetLimit)) : '—'}/mes
              </p>
            </div>
            <div className="ml-auto w-4 h-4 rounded-full ring-2 ring-border/30" style={{ backgroundColor: color }} />
          </div>

          <div>
            <label className="text-sm font-medium text-foreground block mb-2">Nombre</label>
            <input type="text" value={name} onChange={e => setName(e.target.value)}
              placeholder="Ej: Restaurantes, Gym..."
              className="w-full px-4 py-3 rounded-xl text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
              style={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }} />
          </div>

          <div>
            <label className="text-sm font-medium text-foreground block mb-2">Icono</label>
            <div className="grid grid-cols-8 gap-2">
              {PRESET_ICONS.map(i => (
                <button key={i} type="button" onClick={() => setIcon(i)}
                  className={cn('grid place-items-center p-2 rounded-lg transition-all border',
                    icon === i ? 'bg-primary/20 ring-2 ring-primary border-primary/30' : 'border-transparent hover:bg-muted/50'
                  )}>
                  <CategoryIcon icon={i} className="h-[18px] w-[18px] text-foreground" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-foreground block mb-2">Color</label>
            <div className="flex flex-wrap gap-2">
              {PRESET_COLORS.map(c => (
                <button key={c} onClick={() => setColor(c)}
                  className={cn('w-8 h-8 rounded-full transition-all',
                    color === c ? 'ring-2 ring-offset-2 ring-offset-card ring-white scale-110' : 'hover:scale-105'
                  )}
                  style={{ backgroundColor: c }} />
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-foreground block mb-2">Presupuesto mensual (opcional)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">€</span>
              <input type="number" value={budgetLimit} onChange={e => setBudgetLimit(e.target.value)}
                placeholder="0"
                className="w-full pl-8 pr-4 py-3 rounded-xl text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                style={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }} />
            </div>
            <p className="text-xs text-muted-foreground mt-1">Deja en 0 para sin límite</p>
          </div>
        </div>

        <div className="flex gap-3 p-6 border-t border-border/50">
          <Button variant="outline" onClick={onClose} disabled={saving} className="flex-1 rounded-xl">Cancelar</Button>
          <Button onClick={handleSave} disabled={saving || !name.trim()} className="flex-1 rounded-xl">
            {saving ? 'Guardando...' : 'Guardar'}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export const CategoriesSection = ({
  categories,
  expensesByCategory,
  expenses = [],
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  monthlySavings = [],
}: CategoriesSectionProps) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  const uniqueCategories = useMemo(() => getUniqueCategories(categories), [categories]);

  // Meses disponibles según las fechas de los gastos (más reciente primero).
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const e of expenses) {
      if (e.is_payment_record) continue;
      const k = monthKey(e.created_at);
      if (k) set.add(k);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [expenses]);

  // Mes seleccionado: por defecto el último con datos.
  const [mes, setMes] = useState<string>('');
  const mesActivo = mes || availableMonths[0] || '';

  // Gasto por categoría del mes seleccionado (keyed por category_id).
  const spentByCat = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of expenses) {
      if (e.is_payment_record) continue;
      if (monthKey(e.created_at) !== mesActivo) continue;
      const amt = Number(e.amount || 0);
      if (!(amt > 0)) continue;
      const cid = e.category_id || '';
      m.set(cid, (m.get(cid) || 0) + amt);
    }
    return m;
  }, [expenses, mesActivo]);

  const totalBudget = uniqueCategories.reduce((sum, c) => sum + c.budget_limit, 0);
  // Total gastado del MES seleccionado (suma del gasto de las categorías ese mes).
  // La categoría Ahorro no es gasto (igual que en el Resumen y el Informe)
  const totalSpent = uniqueCategories
    .filter(c => !esCategoriaAhorro(c.name))
    .reduce((sum, c) => sum + (spentByCat.get(c.id) ?? 0), 0);
  const totalPct = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  const isOverall = totalSpent > totalBudget;

  return (
    <div className="space-y-10">
      {/* Cabecera: el mes y lo gastado frente al presupuesto */}
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-base font-medium text-muted-foreground">Categorías</h1>
          <div className="flex items-center gap-2">
            {availableMonths.length > 0 && (
              <select
                value={mesActivo}
                onChange={e => setMes(e.target.value)}
                className="h-9 rounded-md text-sm px-3 bg-card border border-border text-foreground"
                aria-label="Mes"
              >
                {availableMonths.map(k => <option key={k} value={k}>{monthLabel(k)}</option>)}
              </select>
            )}
            <Button onClick={() => setShowAddModal(true)} size="sm" className="h-9 gap-1.5">
              <Plus className="h-4 w-4" />Nueva
            </Button>
          </div>
        </div>

        <Cifra
          valor={totalSpent}
          className={cn('mt-4 text-[60px] sm:text-[76px]', isOverall && totalBudget > 0 ? 'text-expense' : 'text-foreground')}
        />
        <p className="mt-3 text-[15px] text-muted-foreground">
          {totalBudget > 0
            ? isOverall
              ? <>gastados en {monthLabel(mesActivo).toLowerCase()}, <span className="text-expense font-medium">{formatCurrency(totalSpent - totalBudget)} más</span> que tu presupuesto de {formatCurrency(totalBudget)}</>
              : <>gastados en {monthLabel(mesActivo).toLowerCase()} de un presupuesto de {formatCurrency(totalBudget)}. Quedan {formatCurrency(totalBudget - totalSpent)}</>
            : <>gastados en {monthLabel(mesActivo).toLowerCase()}, con los gastos fijos y sin lo apartado a ahorro. Ponle un límite a una categoría para seguir tu presupuesto.</>}
        </p>
        {totalBudget > 0 && (
          <div className="mt-6 h-2 max-w-xl rounded-full overflow-hidden bg-secondary">
            <div
              className={cn('h-full rounded-full transition-all duration-700', isOverall ? 'bg-expense' : 'bg-foreground')}
              style={{ width: `${Math.min(totalPct, 100)}%` }}
            />
          </div>
        )}
      </div>

      {/* Lista de categorías del mes */}
      {(() => {
        const withSpend = uniqueCategories
          .filter(cat => (spentByCat.get(cat.id) ?? 0) > 0 && !esCategoriaAhorro(cat.name))
          .sort((a, b) => (spentByCat.get(b.id) ?? 0) - (spentByCat.get(a.id) ?? 0));

        if (withSpend.length === 0) {
          return (
            <div className="border-y border-border py-14 flex flex-col items-center justify-center text-center">
              <FolderOpen className="w-7 h-7 mb-3 text-muted-foreground/60" />
              <h3 className="text-lg font-semibold text-foreground mb-1">No hay gastos con categoría este mes</h3>
              <p className="text-sm text-muted-foreground max-w-sm">Asigna una categoría a tus gastos y aparecerán aquí.</p>
            </div>
          );
        }

        return (
          <ul className="border-t border-border divide-y divide-border">
            {withSpend.map(cat => {
              const spent = spentByCat.get(cat.id) ?? 0;
              const pct = cat.budget_limit > 0 ? (spent / cat.budget_limit) * 100 : 0;
              const isOverBudget = cat.budget_limit > 0 && spent > cat.budget_limit;
              const isWarning = pct >= 80 && !isOverBudget;
              const remaining = cat.budget_limit - spent;

              return (
                <li key={cat.id} className="group grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3.5 sm:grid-cols-[24px_minmax(0,1fr)_minmax(0,260px)_110px_auto]">
                  <CategoryIcon icon={cat.icon} className="mx-auto h-[18px] w-[18px] text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium text-foreground">{cat.name}</p>
                    {cat.budget_limit > 0 && (
                      <p className={cn('text-xs', isOverBudget ? 'text-expense font-medium' : 'text-muted-foreground')}>
                        {isOverBudget
                          ? `Te has pasado ${formatCurrencyCompact(Math.abs(remaining))}`
                          : `Quedan ${formatCurrencyCompact(Math.max(remaining, 0))}`}
                      </p>
                    )}
                  </div>

                  {/* Barra del presupuesto (en móvil, en su propia línea) */}
                  <div className="order-last col-span-3 col-start-2 sm:order-none sm:col-span-1 sm:col-start-auto">
                    {cat.budget_limit > 0 && (
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full overflow-hidden bg-secondary">
                          <div
                            className={cn('h-full rounded-full transition-all duration-700',
                              isOverBudget ? 'bg-expense' : isWarning ? 'bg-amber-600' : 'bg-foreground')}
                            style={{ width: `${Math.min(pct, 100)}%` }}
                          />
                        </div>
                        <span className="w-28 shrink-0 whitespace-nowrap text-right text-xs text-muted-foreground tabular">
                          {Math.round(pct)} % de {formatCurrencyCompact(cat.budget_limit)}
                        </span>
                      </div>
                    )}
                  </div>

                  <span className="hidden text-right text-[15px] font-medium font-mono text-foreground sm:block">{formatCurrency(spent)}</span>

                  <div className="flex items-center justify-end gap-0.5">
                    <span className="mr-2 text-[15px] font-medium font-mono text-foreground sm:hidden">{formatCurrency(spent)}</span>
                    {isOverBudget && <AlertTriangle className="h-4 w-4 text-expense" aria-label="Presupuesto superado" />}
                    <button onClick={() => setEditingCategory(cat)} aria-label={`Editar ${cat.name}`}
                      className="p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground rounded-md transition-colors">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {!cat.is_default && (
                      <button onClick={() => onDeleteCategory(cat.id)} aria-label={`Eliminar ${cat.name}`}
                        className="p-1.5 text-muted-foreground hover:bg-expense-light hover:text-expense rounded-md transition-colors">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        );
      })()}

      {/* Ahorros mensuales */}
      <section>
        <h2 className="text-lg font-semibold tracking-tight text-foreground mb-3">Ahorros de cada mes</h2>
        {monthlySavings.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aún no has registrado ahorros mensuales.</p>
        ) : (
          <ul className="border-t border-border divide-y divide-border">
            {monthlySavings.map(s => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">
                    {capitalize(MONTHS_ES[s.month - 1])} {s.year}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {BANK_LABELS[s.bank] || s.bank}
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-income">
                  +{formatCurrencyCompact(Number(s.amount || 0))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {showAddModal && (
        <CategoryModal title="Nueva Categoría" onClose={() => setShowAddModal(false)} onSave={onAddCategory} />
      )}
      {editingCategory && (
        <CategoryModal
          title="Editar Categoría"
          initial={editingCategory}
          onClose={() => setEditingCategory(null)}
          onSave={(name, color, icon, budgetLimit) =>
            onUpdateCategory(editingCategory.id, { name, color, icon, budget_limit: budgetLimit })
          }
        />
      )}
    </div>
  );
};