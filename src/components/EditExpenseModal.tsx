import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Save, DollarSign, Repeat, Trash2 } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { buttonVariants } from '@/components/ui/button';
import { ExpenseFrequency, BankType, Category } from '@/hooks/useSupabaseFinances';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { extraerComercio } from '@/lib/categoryRules';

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

interface Expense {
  id: string;
  name: string;
  amount: number;
  is_recurring: boolean;
  frequency: ExpenseFrequency;
  bank: BankType | null;
  created_at: string;
  category_id?: string | null;
}

interface EditExpenseModalProps {
  expense: Expense;
  isOpen: boolean;
  onClose: () => void;
  onSave: (id: string, updates: Partial<Expense>) => Promise<void>;
  categories?: Category[];
  /** Si se pasa, aparece «Eliminar» (con confirmación) en el pie. */
  onRemove?: (id: string) => void;
}

const BANKS: { value: BankType; label: string }[] = [
  { value: 'santander', label: 'Santander' },
  { value: 'lacaixa', label: 'La Caixa' },
  { value: 'ing', label: 'ING' },
  { value: 'revolut', label: 'Revolut' },
  { value: 'bbva', label: 'BBVA' },
  { value: 'traderepublic', label: 'Trade Republic' },
];

const FREQUENCIES: { value: ExpenseFrequency; label: string }[] = [
  { value: 'monthly', label: 'Mensual' },
  { value: 'quarterly', label: 'Trimestral' },
  { value: 'annual', label: 'Anual' },
];

export const EditExpenseModal = ({ expense, isOpen, onClose, onSave, categories = [], onRemove }: EditExpenseModalProps) => {
  const [name, setName] = useState(expense.name);
  const [amount, setAmount] = useState(expense.amount.toString());
  const [isRecurring, setIsRecurring] = useState(expense.is_recurring);
  const [frequency, setFrequency] = useState<ExpenseFrequency>(expense.frequency);
  const [bank, setBank] = useState<BankType | null>(expense.bank);
  const [categoryId, setCategoryId] = useState<string | null>(expense.category_id ?? null);
  const [saving, setSaving] = useState(false);
  const uniqueCategories = getUniqueCategories(categories);
  const { user } = useAuth();
  // Aprender la categoría para próximas importaciones (opcional, desmarcado por defecto).
  const [recordar, setRecordar] = useState(false);
  const [comercio, setComercio] = useState(() => extraerComercio(expense.name));

  useEffect(() => {
    setName(expense.name);
    setAmount(expense.amount.toString());
    setIsRecurring(expense.is_recurring);
    setFrequency(expense.frequency);
    setBank(expense.bank);
    setCategoryId(expense.category_id ?? null);
    setRecordar(false);
    setComercio(extraerComercio(expense.name));
  }, [expense]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  // Solo se ofrece si se cambia a una categoría concreta (que no sea "Otros") en un gasto no recurrente.
  const categoriaElegida = uniqueCategories.find(c => c.id === categoryId);
  const puedeRecordar =
    !isRecurring &&
    !!categoriaElegida &&
    categoryId !== (expense.category_id ?? null) &&
    normalizeCategoryName(categoriaElegida.name) !== 'otros';

  const handleSave = async () => {
    if (!name.trim()) {
      alert('⚠️ El nombre es obligatorio');
      return;
    }
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      alert('⚠️ El monto debe ser mayor a 0');
      return;
    }
    setSaving(true);
    try {
      await onSave(expense.id, {
        name: name.trim(),
        amount: parsedAmount,
        is_recurring: isRecurring,
        frequency: isRecurring ? frequency : 'monthly',
        bank,
        category_id: categoryId,
      });
      if (puedeRecordar && recordar && user) {
        const clave = comercio.trim().toUpperCase();
        if (clave.length > 2) {
          const { error } = await supabase
            .from('category_rules')
            .upsert(
              { user_id: user.id, comercio: clave, categoria: categoriaElegida!.name },
              { onConflict: 'user_id,comercio' }
            );
          if (error) {
            console.error('Error guardando la regla', error);
            toast.error('El gasto se guardó, pero no se pudo recordar la regla');
          } else {
            toast.success(`Recordado: ${clave} → ${categoriaElegida!.name}`);
          }
        }
      }
      onClose();
    } catch (error) {
      console.error('Error al guardar:', error);
      alert('Error al guardar el gasto');
    } finally {
      setSaving(false);
    }
  };

  const inputClass = "w-full px-3 py-2.5 bg-secondary/70 border border-border rounded-xl text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50 transition-all text-sm";
  const selectClass = "w-full px-3 py-2.5 bg-secondary/70 border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50 transition-all text-sm";

  const modal = (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(27,34,48,0.30)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}
    >
      <div
        className="glass-card-elevated rounded-xl w-full animate-in zoom-in-95 duration-200 flex flex-col"
        style={{ maxWidth: '480px', maxHeight: 'min(680px, 85vh)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-primary/10 rounded-lg">
              <DollarSign className="w-4 h-4 text-muted-foreground" />
            </div>
            <h3 className="text-base font-semibold text-foreground">Editar gasto</h3>
          </div>
          <button
            onClick={() => { if (!saving) onClose(); }}
            disabled={saving}
            className="p-1.5 hover:bg-muted rounded-lg transition-colors text-muted-foreground disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-3 overflow-y-auto flex-1 min-h-0">

          <div>
            <label className="block text-[13px] font-medium text-muted-foreground mb-1.5">
              Descripción
            </label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Ej: Netflix, Supermercado..."
              className={inputClass}
              disabled={saving}
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-muted-foreground mb-1.5">
              Importe
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.01"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0.00"
                className={`${inputClass} pr-10`}
                disabled={saving}
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground font-medium text-sm">€</span>
            </div>
          </div>

          <div className="flex items-center justify-between px-3 py-2.5 bg-muted/60 rounded-xl">
            <div className="flex items-center gap-2.5">
              <Repeat className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <div>
                <div className="text-sm font-medium text-foreground">Gasto recurrente</div>
                <div className="text-xs text-muted-foreground">Se repite periódicamente</div>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={e => setIsRecurring(e.target.checked)}
                className="sr-only peer"
                disabled={saving}
              />
              <div className="w-10 h-5 bg-muted-foreground/30 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary" />
            </label>
          </div>

          {isRecurring && (
            <div>
              <label className="block text-[13px] font-medium text-muted-foreground mb-1.5">
                Frecuencia
              </label>
              <div className="grid grid-cols-3 gap-2">
                {FREQUENCIES.map(freq => (
                  <button
                    key={freq.value}
                    onClick={() => setFrequency(freq.value)}
                    disabled={saving}
                    className={`py-2 rounded-xl font-medium text-sm transition-all disabled:opacity-50 ${
                      frequency === freq.value
                        ? 'bg-primary text-primary-foreground '
                        : 'bg-muted text-muted-foreground hover:bg-muted/80'
                    }`}
                  >
                    {freq.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-[13px] font-medium text-muted-foreground mb-1.5">
              Banco <span className="normal-case font-normal">(opcional)</span>
            </label>
            <select
              value={bank || ''}
              onChange={e => setBank(e.target.value as BankType || null)}
              disabled={saving}
              className={selectClass}
            >
              <option value="">Sin banco específico</option>
              {BANKS.map(b => (
                <option key={b.value} value={b.value}>{b.label}</option>
              ))}
            </select>
          </div>

          {uniqueCategories.length > 0 && (
            <div>
              <label className="block text-[13px] font-medium text-muted-foreground mb-1.5">
                Categoría <span className="normal-case font-normal">(opcional)</span>
              </label>
              <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto rounded-xl border border-border bg-secondary/40 p-2">
                <button
                  type="button"
                  onClick={() => setCategoryId(null)}
                  disabled={saving}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-all disabled:opacity-50 ${
                    !categoryId ? 'border-primary bg-primary/15 text-primary' : 'border-border/70 bg-card/60 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span className="grid h-6 w-6 place-items-center rounded-md bg-muted text-xs">—</span>
                  <span className="truncate">Sin categoría</span>
                </button>
                {uniqueCategories.map(cat => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    disabled={saving}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-all disabled:opacity-50 ${
                      categoryId === cat.id ? 'border-primary bg-primary/15 text-primary' : 'border-border/70 bg-card/60 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span className="grid h-6 w-6 place-items-center rounded-md bg-muted">{cat.icon}</span>
                    <span className="truncate">{cat.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {puedeRecordar && (
            <div className="rounded-xl border border-border bg-secondary/40 px-3 py-2.5 text-xs space-y-2">
              <label className="flex items-center gap-2 cursor-pointer text-foreground">
                <input
                  type="checkbox"
                  checked={recordar}
                  onChange={e => setRecordar(e.target.checked)}
                  disabled={saving}
                />
                Recordar para próximas importaciones
              </label>
              {recordar && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="shrink-0">Si el concepto contiene</span>
                  <input
                    type="text"
                    value={comercio}
                    onChange={e => setComercio(e.target.value)}
                    className="min-w-0 flex-1 px-2 py-1 bg-secondary/70 border border-border rounded-lg text-foreground uppercase"
                    disabled={saving}
                  />
                  <span className="shrink-0">→ {categoriaElegida?.name}</span>
                </div>
              )}
              {recordar && comercio.trim().length <= 2 && (
                <p className="text-amber-700">Escribe al menos 3 letras del comercio.</p>
              )}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="flex items-center gap-3 px-5 py-4 border-t border-border flex-shrink-0">
          {onRemove && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  type="button"
                  disabled={saving}
                  className="mr-auto flex items-center gap-1.5 rounded-md px-2 py-2 text-sm text-muted-foreground hover:text-expense disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  Eliminar
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Eliminar «{expense.name}»?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Se quita de tus gastos y dejará de contar en tus cifras. El movimiento del banco no se toca.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    className={buttonVariants({ variant: 'destructive' })}
                    onClick={() => { onRemove(expense.id); onClose(); }}
                  >
                    Eliminar
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          <button
            onClick={() => { if (!saving) onClose(); }}
            disabled={saving}
            className="px-4 py-2.5 bg-background border border-border hover:bg-muted text-foreground rounded-md font-medium text-sm transition-colors disabled:opacity-50 ml-auto"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-md font-medium text-sm transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {saving ? (
              <>
                <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                Guardando...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Guardar cambios
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};
