import { useState } from 'react';
import { Wand2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency } from '@/lib/currency';
import { getCategoryMeta } from '@/lib/bankParsing';
import { normalizar } from '@/lib/fixedCharges';
import { CategoryRule } from '@/lib/categoryRules';
import { proponerRecategorizacion, PropuestaCategoria } from '@/lib/recategorize';
import type { Expense, Category } from '@/hooks/useSupabaseFinances';
import { CategoryIcon } from '@/components/CategoryIcon';

/**
 * Botón "Recategorizar": revisa los gastos en "Otros" o sin categoría,
 * propone una categoría (reglas aprendidas + palabras clave) y, tras
 * confirmar, la guarda. No toca gastos que ya tienen otra categoría.
 */

interface Props {
  expenses: Expense[];
  categories: Category[];
  onDone?: () => void;
}

// Mismos colores que usa el importador al crear categorías nuevas.
const COLOR_POR_CATEGORIA: Record<string, string> = {
  'Alimentación': '#10b981', 'Suplementación': '#84cc16', 'Transporte': '#3b82f6',
  'Suscripción': '#f59e0b', 'Viajes': '#06b6d4', 'Salud': '#ef4444', 'Ocio': '#8b5cf6',
  'Vivienda': '#f97316', 'Servicios': '#eab308', 'Compras': '#ec4899', 'Ropa': '#f472b6',
  'Ahorro': '#14b8a6', 'Otros': '#6b7280',
};

const fechaES = (iso: string) => {
  const [y, m, d] = (iso || '').slice(0, 10).split('-');
  return d ? `${d}/${m}/${y}` : '';
};

export const RecategorizeButton = ({ expenses, categories, onDone }: Props) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [propuestas, setPropuestas] = useState<PropuestaCategoria[]>([]);
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());

  const revisar = async () => {
    if (!user) return;
    setLoading(true);
    try {
      let reglas: CategoryRule[] = [];
      const { data, error } = await supabase
        .from('category_rules')
        .select('comercio, categoria')
        .eq('user_id', user.id);
      if (error) console.error('Error cargando reglas', error);
      else reglas = (data || []) as CategoryRule[];

      const p = proponerRecategorizacion(expenses, categories, reglas);
      if (!p.length) {
        toast.info('No hay gastos en "Otros" que se puedan recategorizar con las reglas actuales');
        return;
      }
      setPropuestas(p);
      // Los Bizums empiezan desmarcados: hay que revisarlos uno a uno.
      setMarcadas(new Set(p.filter(x => x.origen !== 'bizum').map(x => x.id)));
      setOpen(true);
    } finally {
      setLoading(false);
    }
  };

  const numBizums = propuestas.filter(p => p.origen === 'bizum').length;

  const toggle = (id: string) => setMarcadas(prev => {
    const n = new Set(prev);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  const aplicar = async () => {
    if (!user) return;
    const elegidas = propuestas.filter(p => marcadas.has(p.id));
    if (!elegidas.length) { setOpen(false); return; }
    setSaving(true);
    try {
      // Mapa nombre de categoría → id (sin tildes ni mayúsculas); crea las que falten.
      const idPorNombre = new Map(categories.map(c => [normalizar(c.name), c.id]));
      const faltan = Array.from(new Set(elegidas.map(p => p.nueva)))
        .filter(n => !idPorNombre.has(normalizar(n)));
      if (faltan.length) {
        const { data: creadas, error } = await supabase.from('categories').insert(
          faltan.map(name => ({
            user_id: user.id, name,
            color: COLOR_POR_CATEGORIA[name] || COLOR_POR_CATEGORIA['Otros'],
            icon: getCategoryMeta(name).icon,
            budget_limit: 0, is_default: false,
          }))
        ).select('id, name');
        if (error) throw error;
        (creadas || []).forEach((c: any) => idPorNombre.set(normalizar(c.name), c.id));
      }

      // Una actualización por categoría destino.
      const porCategoria = new Map<string, string[]>();
      for (const p of elegidas) {
        const cid = idPorNombre.get(normalizar(p.nueva));
        if (!cid) continue;
        porCategoria.set(cid, [...(porCategoria.get(cid) || []), p.id]);
      }
      let ok = 0;
      for (const [cid, ids] of porCategoria) {
        const { error } = await supabase
          .from('expenses')
          .update({ category_id: cid })
          .eq('user_id', user.id)
          .in('id', ids);
        if (error) { console.error('Error recategorizando', error); continue; }
        ok += ids.length;
      }
      if (ok === elegidas.length) toast.success(`${ok} gastos recategorizados`);
      else toast.warning(`${ok} de ${elegidas.length} gastos recategorizados; el resto falló`);
      setOpen(false);
      onDone?.();
    } catch (err) {
      console.error(err);
      toast.error('No se pudo recategorizar');
    } finally {
      setSaving(false);
    }
  };

  // Solo tiene sentido si hay gastos en «Otros» o sin categoría
  const idOtros = new Set(categories.filter(c => normalizar(c.name) === normalizar('Otros')).map(c => c.id));
  const hayOtros = expenses.some(e => !e.category_id || idOtros.has(e.category_id));
  if (!hayOtros && !open) return null;

  return (
    <>
      <Button variant="outline" size="sm" className="rounded-xl gap-2" onClick={revisar} disabled={loading}>
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
        Recategorizar «Otros»
      </Button>

      <Dialog open={open} onOpenChange={o => { if (!saving) setOpen(o); }}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Recategorizar gastos</DialogTitle>
            <DialogDescription>
              {propuestas.length} gastos en "Otros" o sin categoría tienen una categoría propuesta.
              Desmarca los que no quieras cambiar.
              {numBizums > 0 && (
                <> Los {numBizums} Bizums enviados aparecen al final <b>sin marcar</b>: marca solo los que sean Ocio.</>
              )}
            </DialogDescription>
            {numBizums > 0 && (
              <button
                type="button"
                className="self-start text-xs text-primary underline underline-offset-2"
                onClick={() => setMarcadas(prev => {
                  const n = new Set(prev);
                  const bizums = propuestas.filter(p => p.origen === 'bizum');
                  const todosMarcados = bizums.every(p => n.has(p.id));
                  bizums.forEach(p => (todosMarcados ? n.delete(p.id) : n.add(p.id)));
                  return n;
                })}
              >
                Marcar / desmarcar todos los Bizums
              </button>
            )}
          </DialogHeader>

          <div className="flex-1 overflow-y-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-background">
                <tr className="text-left text-muted-foreground">
                  <th className="px-3 py-2 w-8">
                    <input
                      type="checkbox"
                      checked={marcadas.size === propuestas.length}
                      onChange={e => setMarcadas(e.target.checked ? new Set(propuestas.map(p => p.id)) : new Set())}
                      aria-label="Marcar todos"
                    />
                  </th>
                  <th className="px-3 py-2 font-medium">Gasto</th>
                  <th className="px-3 py-2 font-medium whitespace-nowrap">Fecha</th>
                  <th className="px-3 py-2 font-medium text-right">Importe</th>
                  <th className="px-3 py-2 font-medium">Nueva categoría</th>
                </tr>
              </thead>
              <tbody>
                {propuestas.map(p => (
                  <tr key={p.id} className="border-t border-border/50">
                    <td className="px-3 py-2">
                      <input type="checkbox" checked={marcadas.has(p.id)} onChange={() => toggle(p.id)} />
                    </td>
                    <td className="px-3 py-2 text-foreground">{p.name}</td>
                    <td className="px-3 py-2 text-muted-foreground font-mono">{fechaES(p.created_at)}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatCurrency(p.amount)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <CategoryIcon icon={getCategoryMeta(p.nueva).icon} className="h-3.5 w-3.5 text-muted-foreground" />
                        {p.nueva}
                      </span>
                      {p.origen === 'regla' && <span className="ml-1 text-[10px] text-primary">(tu regla)</span>}
                      {p.origen === 'bizum' && <span className="ml-1 text-[10px] text-amber-700">(Bizum, revísalo)</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex gap-2 justify-end pt-2">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancelar</Button>
            <Button onClick={aplicar} disabled={saving || marcadas.size === 0}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Aplicar {marcadas.size} {marcadas.size === 1 ? 'cambio' : 'cambios'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
