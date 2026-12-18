import { supabase } from '@/integrations/supabase/client';

/** Gasto ya revisado, listo para guardarse. */
export interface GastoImportado {
  concepto: string;
  importe: number;
  fecha: string | null;
  categoria: string;
  /** Movimiento del banco del que sale (enlace único: evita duplicados). */
  bankTransactionId?: string;
}

const CATEGORY_DEFAULTS: Record<string, { icon: string; color: string }> = {
  'Alimentación':   { icon: '🛒', color: '#10b981' },
  'Suplementación': { icon: '💪', color: '#84cc16' },
  'Transporte':     { icon: '🚌', color: '#3b82f6' },
  'Suscripción':    { icon: '📺', color: '#f59e0b' },
  'Viajes':         { icon: '✈️', color: '#06b6d4' },
  'Salud':          { icon: '💊', color: '#ef4444' },
  'Ocio':           { icon: '🎮', color: '#8b5cf6' },
  'Vivienda':       { icon: '🏠', color: '#f97316' },
  'Servicios':      { icon: '💡', color: '#eab308' },
  'Compras':        { icon: '🛍️', color: '#ec4899' },
  'Ropa':           { icon: '👕', color: '#f472b6' },
  'Ahorro':         { icon: '🐷', color: '#14b8a6' },
  'Otros':          { icon: '📁', color: '#6b7280' },
};
const norm = (s: string) => s.trim().toLocaleLowerCase('es-ES');

/**
 * Guarda gastos importados (del Excel o del banco) en `expenses`, creando las
 * categorías que falten. Devuelve cuántos se han guardado. Lanza si falla.
 */
export const guardarGastosImportados = async (userId: string, gastos: GastoImportado[]): Promise<number> => {
  if (!gastos.length) return 0;
  const { data: existingCats } = await supabase
    .from('categories')
    .select('id, name')
    .eq('user_id', userId);

  const catMap = new Map<string, string>();
  (existingCats || []).forEach((c: any) => catMap.set(norm(c.name), c.id));

  const neededNames = Array.from(new Set(gastos.map(m => m.categoria).filter(Boolean)));
  const toCreate = neededNames.filter(n => !catMap.has(norm(n)));
  if (toCreate.length) {
    const rows = toCreate.map(name => {
      const def = CATEGORY_DEFAULTS[name] || CATEGORY_DEFAULTS['Otros'];
      return { user_id: userId, name, color: def.color, icon: def.icon, budget_limit: 0, is_default: false };
    });
    const { data: created } = await supabase.from('categories').insert(rows).select('id, name');
    (created || []).forEach((c: any) => catMap.set(norm(c.name), c.id));
  }

  const expenseRows = gastos.map(m => ({
    user_id: userId,
    name: m.concepto,
    amount: m.importe,
    is_recurring: false,
    frequency: 'monthly' as const,
    bank: null,
    is_payment_record: false,
    category_id: catMap.get(norm(m.categoria)) || null,
    created_at: m.fecha || new Date().toISOString(),
    ...(m.bankTransactionId ? { bank_transaction_id: m.bankTransactionId } : {}),
  }));
  for (let i = 0; i < expenseRows.length; i += 500) {
    const { error } = await supabase.from('expenses').insert(expenseRows.slice(i, i + 500) as any);
    if (error) throw error;
  }
  return expenseRows.length;
};
