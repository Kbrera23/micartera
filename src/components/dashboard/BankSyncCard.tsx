import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Loader2, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { BankExcelImporter, type FilaMovimiento } from '@/components/BankExcelImporter';
import type { CargoFijo } from '@/lib/fixedCharges';
import {
  llamarBanco, cargarPendientesBanco, tocaSincronizar, haceCuanto, diasRestantes, nombreBanco,
  agruparPorMes, etiquetaMes, type ConexionBanco,
} from '@/lib/bankSync';

interface Procesado { gastos: number; ingresos: number; traspasos: number; fijos: number; enlazados: number; porRevisar: number; errores: number }
const aplicados = (p?: Procesado | null) => (p ? p.gastos + p.ingresos + p.traspasos + p.fijos + p.enlazados : 0);
const avisarAplicados = (p?: Procesado | null) => {
  if (!p) return;
  const partes: string[] = [];
  if (p.gastos) partes.push(`${p.gastos} ${p.gastos === 1 ? 'gasto' : 'gastos'}`);
  if (p.ingresos) partes.push(`${p.ingresos} ${p.ingresos === 1 ? 'ingreso' : 'ingresos'}`);
  if (p.traspasos) partes.push(`${p.traspasos} ${p.traspasos === 1 ? 'traspaso a ahorro' : 'traspasos a ahorro'}`);
  if (partes.length) toast.success(`Del banco: ${partes.join(', ')} aplicados al total`);
};

interface Props {
  gastosRecurrentes?: CargoFijo[];
  onImported?: () => void;
}

/**
 * Estado de la conexión con el banco en el Resumen.
 * - Sincroniza sola al abrir la app si hace más de 6 h.
 * - Avisa de movimientos nuevos y abre la misma revisión que el importador de Excel.
 * - Avisa cuando la autorización está a punto de caducar.
 * No muestra nada si no hay ningún banco conectado.
 */
export const BankSyncCard = ({ gastosRecurrentes = [], onImported }: Props) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [conexiones, setConexiones] = useState<ConexionBanco[]>([]);
  const [pendientes, setPendientes] = useState<FilaMovimiento[]>([]);
  const [sincronizando, setSincronizando] = useState(false);
  const [revisando, setRevisando] = useState(false);
  const [mesSel, setMesSel] = useState<string | null>(null);
  const autoHecho = useRef(false);
  const confirmando = useRef(false);

  // En una ref (no en las deps de `cargar`): onImported dispara un refetch que
  // recrea props del padre; si `cargar` dependiera de él, el efecto de abajo se
  // repetiría sin parar. Con la ref, `cargar` es estable y lee el valor actual.
  const onImportedRef = useRef(onImported);
  useEffect(() => { onImportedRef.current = onImported; }, [onImported]);

  const cargar = useCallback(async () => {
    if (!user) return;
    try {
      // 1) El servidor aplica solo lo nuevo (gastos, ingresos, ahorro) en una
      //    transacción por movimiento: no puede duplicar aunque se llame dos veces.
      if (!confirmando.current) {
        confirmando.current = true;
        try {
          const { procesado } = await llamarBanco<{ procesado: Procesado }>('procesar');
          avisarAplicados(procesado);
          if (aplicados(procesado) > 0) onImportedRef.current?.();
        } catch (e) {
          console.warn('No se pudieron aplicar los movimientos del banco', e);
        } finally {
          confirmando.current = false;
        }
      }
      // 2) Lo que queda sin aplicar: meses anteriores al automático y casos dudosos.
      const [{ conexiones: c }, p] = await Promise.all([
        llamarBanco<{ conexiones: ConexionBanco[] }>('status'),
        cargarPendientesBanco(user.id),
      ]);
      setConexiones(c || []);
      setPendientes(p);
      return c || [];
    } catch (e) {
      // Si la función aún no está desplegada o no hay conexión, no molestamos.
      console.warn('Sincronización bancaria no disponible', e);
      return [];
    }
  }, [user]);

  const sincronizar = useCallback(async (silencioso = false) => {
    setSincronizando(true);
    try {
      const r = await llamarBanco<{ nuevos: number; procesado?: Procesado; resultados: { bank: string; estado: string; error?: string }[] }>('sync');
      const fallos = (r.resultados || []).filter(x => x.estado !== 'active');
      avisarAplicados(r.procesado);
      if (!silencioso) {
        if (fallos.length) toast.error(`${nombreBanco(fallos[0].bank)}: ${fallos[0].estado === 'expired' ? 'la autorización ha caducado' : 'no se pudo sincronizar'}`);
        else if (!aplicados(r.procesado)) toast.success('Todo al día');
      }
      await cargar();
      onImported?.();
    } catch (e) {
      if (!silencioso) toast.error(e instanceof Error ? e.message : 'No se pudo sincronizar');
    } finally {
      setSincronizando(false);
    }
  }, [cargar, onImported]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const c = await cargar();
      if (!vivo || autoHecho.current || !c?.length) return;
      autoHecho.current = true;
      const activas = c.filter(x => x.status === 'active');
      if (activas.some(x => tocaSincronizar(x.last_sync_at))) sincronizar(true);
    })();
    const recargar = () => { cargar(); };
    window.addEventListener('bank-transactions-updated', recargar);
    return () => { vivo = false; window.removeEventListener('bank-transactions-updated', recargar); };
  }, [cargar, sincronizar]);

  if (!conexiones.length) return null;

  // Revisión mes a mes: por defecto, el mes pendiente más antiguo.
  const porMes = agruparPorMes(pendientes);
  const grupo = porMes.find(g => g.mes === mesSel) ?? porMes[0];
  const filasMes = grupo?.filas ?? [];

  const ultima = conexiones
    .map(c => c.last_sync_at)
    .filter((x): x is string => !!x)
    .sort()
    .pop() ?? null;
  const problemas = conexiones.filter(c => {
    const d = diasRestantes(c.valid_until);
    return c.status === 'expired' || c.status === 'error' || (d !== null && d <= 7);
  });

  return (
    <div className="border-y border-border">
      <div className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${pendientes.length > 0 ? 'bg-foreground' : 'bg-income'}`}
            aria-hidden
          />
          <p className="min-w-0 text-sm text-foreground">
            <span className="font-medium">
              {pendientes.length > 0
                ? `${pendientes.length} ${pendientes.length === 1 ? 'movimiento' : 'movimientos'} por revisar`
                : 'Todo al día'}
            </span>
            <span className="text-muted-foreground">
              {' '}— {conexiones.map(c => nombreBanco(c.bank)).join(' y ')},{' '}
              {sincronizando ? 'sincronizando…' : `sincronizado ${haceCuanto(ultima)}`}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 pl-5 sm:pl-0 min-w-0">
          <Button
            variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground"
            onClick={() => sincronizar(false)} disabled={sincronizando}
            aria-label="Sincronizar ahora"
          >
            {sincronizando ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          </Button>
          {pendientes.length > 0 && (
            <Button size="sm" className="h-8 shrink-0" onClick={() => setRevisando(true)}>
              {porMes.length > 1 && grupo ? `Revisar ${etiquetaMes(grupo.mes).split(' ')[0].toLowerCase()} (${grupo.filas.length})` : 'Revisar'}
            </Button>
          )}
        </div>
      </div>

      {problemas.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pb-3 text-xs">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
          <span className="flex-1 text-foreground">
            {problemas.map(c => {
              const d = diasRestantes(c.valid_until);
              if (c.status === 'expired' || (d !== null && d <= 0)) return `${nombreBanco(c.bank)}: autorización caducada`;
              if (c.status === 'error') return `${nombreBanco(c.bank)}: error al sincronizar`;
              return `${nombreBanco(c.bank)}: la autorización caduca en ${d} ${d === 1 ? 'día' : 'días'}`;
            }).join(' · ')}
          </span>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => navigate('/conectar-banco')}>
            Renovar
          </Button>
        </div>
      )}

      <BankExcelImporter
        sinBoton
        filasBanco={filasMes}
        abierto={revisando}
        onAbiertoChange={setRevisando}
        gastosRecurrentes={gastosRecurrentes}
        onImported={() => { setMesSel(null); cargar(); onImported?.(); }}
      />
    </div>
  );
};
