import { supabase } from '@/integrations/supabase/client';
import type { FilaMovimiento } from '@/components/BankExcelImporter';

/** Bancos que se pueden conectar (los que cubre Enable Banking de los tuyos). */
export const BANCOS_CONECTABLES = [
  { id: 'santander', nombre: 'Santander' },
  { id: 'ing', nombre: 'ING' },
  { id: 'lacaixa', nombre: 'CaixaBank' },
  { id: 'revolut', nombre: 'Revolut' },
] as const;

export const nombreBanco = (id: string) =>
  BANCOS_CONECTABLES.find(b => b.id === id)?.nombre ?? id;

export interface ConexionBanco {
  id: string;
  bank: string;
  aspsp_name: string;
  status: 'active' | 'expired' | 'error' | 'pending';
  valid_until: string | null;
  last_sync_at: string | null;
  last_error: string | null;
  accounts: { iban: string | null; name: string | null }[];
}

/** Llama a la función del servidor y devuelve el JSON o lanza un error legible. */
export const llamarBanco = async <T = any>(action: string, payload: Record<string, unknown> = {}): Promise<T> => {
  const { data, error } = await supabase.functions.invoke('enable-banking', { body: { action, ...payload } });
  if (error) {
    let msg = error.message;
    try {
      const ctx = (error as any).context;
      if (ctx && typeof ctx.json === 'function') {
        const j = await ctx.json();
        if (j?.error) msg = j.error;
      }
    } catch { /* sin cuerpo */ }
    throw new Error(msg);
  }
  if ((data as any)?.error) throw new Error((data as any).error);
  return data as T;
};

/** Días que faltan para que caduque la autorización (null si no se sabe). */
export const diasRestantes = (validUntil: string | null, ahora = new Date()): number | null => {
  if (!validUntil) return null;
  return Math.ceil((new Date(validUntil).getTime() - ahora.getTime()) / 86400000);
};

/** ¿Toca sincronizar? Si nunca se hizo o hace más de `horas`. */
export const tocaSincronizar = (lastSync: string | null, horas = 6, ahora = new Date()): boolean =>
  !lastSync || ahora.getTime() - new Date(lastSync).getTime() > horas * 3600000;

/** "hace 5 min", "hace 3 h", "hace 2 días". */
export const haceCuanto = (iso: string | null, ahora = new Date()): string => {
  if (!iso) return 'nunca';
  const min = Math.max(0, Math.round((ahora.getTime() - new Date(iso).getTime()) / 60000));
  if (min < 1) return 'ahora mismo';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return `hace ${d} ${d === 1 ? 'día' : 'días'}`;
};

/** Movimientos sincronizados pendientes de revisar, en el formato del importador. */
export const cargarPendientesBanco = async (userId: string): Promise<FilaMovimiento[]> => {
  const { data, error } = await supabase
    .from('bank_transactions' as any)
    .select('id, booking_date, amount, concepto')
    .eq('user_id', userId)
    .eq('reviewed', false)
    .order('booking_date', { ascending: false })
    .limit(5000);
  if (error) throw error;
  return ((data || []) as any[]).map(r => ({
    origenId: r.id as string,
    concepto: String(r.concepto || ''),
    importe: Number(r.amount),
    fecha: r.booking_date ? `${String(r.booking_date).slice(0, 10)}T12:00:00.000Z` : null,
  }));
};

const MESES_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** "2026-03" → "Marzo 2026". */
export const etiquetaMes = (clave: string): string => {
  const [y, m] = clave.split('-').map(Number);
  return `${MESES_ES[(m || 1) - 1]} ${y}`;
};

/** Agrupa movimientos pendientes por mes (AAAA-MM), del más antiguo al más reciente. */
export const agruparPorMes = <T extends { fecha: string | null }>(filas: T[]): { mes: string; filas: T[] }[] => {
  const mapa = new Map<string, T[]>();
  for (const f of filas) {
    const k = (f.fecha || '').slice(0, 7) || 'sin-fecha';
    if (!mapa.has(k)) mapa.set(k, []);
    mapa.get(k)!.push(f);
  }
  return Array.from(mapa.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([mes, filas]) => ({ mes, filas }));
};
