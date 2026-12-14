import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileSpreadsheet, Check, ArrowRight, X, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency } from '@/lib/currency';
import { toast } from 'sonner';
import { guardarGastosImportados } from '@/lib/importarGastos';

interface PendingMovimiento {
  concepto: string;
  importe: number;
  fecha: string | null;
  categoria: string;
  autoCategorized: boolean;
}

interface PendingImport {
  id: string;
  file_name: string | null;
  created_at: string;
  movimientos: PendingMovimiento[];
}

interface Props {
  refetch: () => void;
}

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];


export const PendingImportCard = ({ refetch }: Props) => {
  const { user } = useAuth();
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const load = useCallback(async () => {
    if (!user) { setPending(null); return; }
    const { data, error } = await supabase
      .from('pending_imports')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) { setPending(null); return; }
    setPending({
      id: data.id,
      file_name: data.file_name,
      created_at: data.created_at,
      movimientos: (data.movimientos as unknown as PendingMovimiento[]) || [],
    });
  }, [user]);

  useEffect(() => {
    load();
    const handler = () => load();
    window.addEventListener('storage', handler);
    window.addEventListener('pending-import-updated', handler);
    return () => {
      window.removeEventListener('storage', handler);
      window.removeEventListener('pending-import-updated', handler);
    };
  }, [load]);

  if (!pending || !user) return null;

  const total = pending.movimientos.reduce((s, m) => s + m.importe, 0);
  const sinCategoria = pending.movimientos.filter(m => !m.autoCategorized).length;
  const mesNombre = MESES[new Date(pending.created_at).getMonth()];

  const handleAccept = async () => {
    setSaving(true);
    let expensesInserted = false;
    try {
      const n = await guardarGastosImportados(user.id, pending.movimientos);
      expensesInserted = true;
      await supabase.from('pending_imports').delete().eq('id', pending.id);
      setPending(null);
      window.dispatchEvent(new Event('pending-import-updated'));
      toast.success(`✓ ${n} gastos importados y categorizados`);
      try { refetch(); } catch (e) { console.error(e); }
    } catch (err) {
      console.error(err);
      if (expensesInserted) {
        await supabase.from('pending_imports').delete().eq('id', pending.id);
        setPending(null);
        window.dispatchEvent(new Event('pending-import-updated'));
      } else {
        toast.error('Error al guardar los movimientos');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = async () => {
    await supabase.from('pending_imports').delete().eq('id', pending.id);
    setPending(null);
    window.dispatchEvent(new Event('pending-import-updated'));
    toast.info('Importación descartada');
  };

  return (
    <Card
      className="glass-card rounded-xl text-foreground animate-fade-in"
      style={{ borderColor: 'hsl(var(--border))', borderWidth: 1, borderStyle: 'solid' }}
    >
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}
          >
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">
              Importación de Banco — {mesNombre}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {pending.movimientos.length} movimientos · {pending.file_name}
              {sinCategoria > 0 && (
                <span className="ml-1 text-amber-700">· ⚠ {sinCategoria} sin categoría</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-lg font-semibold font-mono text-expense">-{formatCurrency(total)}</span>
            <ArrowRight className="w-4 h-4 text-muted-foreground" />
            <Button
              size="sm"
              onClick={handleAccept}
              disabled={saving}
              className="text-xs flex items-center gap-1"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Aceptar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleDiscard}
              disabled={saving}
              className="text-muted-foreground hover:text-expense h-8 w-8 p-0"
              aria-label="Descartar"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <button
          onClick={() => setExpanded(v => !v)}
          className="mt-3 text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
        >
          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          {expanded ? 'Ocultar detalles' : 'Ver detalles de los gastos importados'}
        </button>

        {expanded && (
          <div className="mt-3 max-h-64 overflow-y-auto rounded-lg border" style={{ borderColor: 'hsl(var(--border))' }}>
            <table className="w-full text-xs">
              <tbody>
                {pending.movimientos.map((m, i) => (
                  <tr key={i} className="border-t" style={{ borderColor: 'hsl(var(--border))' }}>
                    <td className="px-3 py-2 text-foreground truncate max-w-[220px]" title={m.concepto}>{m.concepto}</td>
                    <td className="px-3 py-2 text-muted-foreground">{m.categoria}</td>
                    <td className="px-3 py-2 text-right font-mono text-expense">-{formatCurrency(m.importe)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
