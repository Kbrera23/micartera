/**
 * Patrimonio en el tiempo: funciones puras (sin Supabase ni React) para poder testearlas.
 *
 * Una "foto" es el saldo de una cuenta en un mes. El patrimonio de un mes es la
 * suma de las fotos de ese mes. Las fotos del mes en curso las guarda la app sola
 * ('auto'); las de meses pasados las mete el usuario ('manual'), y una foto manual
 * nunca se sobrescribe con una automática.
 */

export const BANCOS: { id: string; nombre: string; color: string }[] = [
  { id: 'santander',     nombre: 'Santander',      color: '#C0574F' },
  { id: 'traderepublic', nombre: 'Trade Republic', color: '#3F3F46' },
  { id: 'ing',           nombre: 'ING',            color: '#C98A55' },
  { id: 'lacaixa',       nombre: 'CaixaBank',      color: '#5B7FA6' },
  { id: 'revolut',       nombre: 'Revolut',        color: '#8E8BA3' },
  { id: 'bbva',          nombre: 'BBVA',           color: '#4C6C99' },
];

export const nombreBanco = (id: string) => BANCOS.find(b => b.id === id)?.nombre ?? id;
export const colorBanco = (id: string) => BANCOS.find(b => b.id === id)?.color ?? '#A1A1AA';

export type OrigenFoto = 'auto' | 'manual';

export interface Foto {
  anio: number;
  mes: number;      // 1-12
  banco: string;
  saldo: number;
  origen: OrigenFoto;
}

const redondear = (n: number) => Math.round(n * 100) / 100;

/**
 * Saldo actual de cada cuenta activa. Misma fórmula que las tarjetas de bancos
 * del Dashboard: saldo base (Ajustes) + transferencias detectadas a esa cuenta.
 */
export const saldosActuales = (
  userBanks: { bank: string; initial_balance: number }[],
  savingsByBank: Record<string, number> = {},
  conectados: string[] = [],
): { banco: string; saldo: number }[] =>
  userBanks.map(b => ({
    banco: b.bank,
    // Un banco conectado ya trae su saldo real: no se le suman los traspasos detectados.
    saldo: redondear(Number(b.initial_balance || 0) + (conectados.includes(b.bank) ? 0 : Number(savingsByBank[b.bank] || 0))),
  }));

/**
 * Qué fotos automáticas hay que guardar para el mes en curso:
 *  - nunca se toca una cuenta que ya tiene foto manual ese mes;
 *  - no se reescribe si el saldo no ha cambiado (evita escrituras en cada visita).
 */
export const fotosAutoPendientes = (
  actuales: { banco: string; saldo: number }[],
  existentesDelMes: Pick<Foto, 'banco' | 'saldo' | 'origen'>[],
): { banco: string; saldo: number }[] =>
  actuales.filter(a => {
    const ex = existentesDelMes.find(e => e.banco === a.banco);
    if (!ex) return true;
    if (ex.origen === 'manual') return false;
    return Math.abs(Number(ex.saldo) - a.saldo) >= 0.005;
  });

export interface PuntoSerie {
  clave: string;                 // AAAA-MM
  etiqueta: string;              // "dic 26"
  total: number;
  porBanco: Record<string, number>;
}

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const claveMes = (anio: number, mes: number) => `${anio}-${String(mes).padStart(2, '0')}`;
export const etiquetaMes = (anio: number, mes: number) => `${MESES_CORTOS[mes - 1]} ${String(anio).slice(2)}`;

/** Agrupa las fotos por mes (ascendente) y se queda con los últimos `maxMeses`. */
export const construirSerie = (fotos: Foto[], maxMeses = 12): PuntoSerie[] => {
  const porMes = new Map<string, PuntoSerie>();
  for (const f of fotos) {
    if (!(f.mes >= 1 && f.mes <= 12)) continue;
    const clave = claveMes(f.anio, f.mes);
    if (!porMes.has(clave)) {
      porMes.set(clave, { clave, etiqueta: etiquetaMes(f.anio, f.mes), total: 0, porBanco: {} });
    }
    const p = porMes.get(clave)!;
    const saldo = Number(f.saldo) || 0;
    p.porBanco[f.banco] = redondear((p.porBanco[f.banco] || 0) + saldo);
    p.total = redondear(p.total + saldo);
  }
  return Array.from(porMes.values())
    .sort((a, b) => a.clave.localeCompare(b.clave))
    .slice(-maxMeses);
};

/** Cambio del último mes de la serie respecto al anterior. null si no hay dos meses. */
export const variacionUltimoMes = (serie: PuntoSerie[]): { importe: number; pct: number | null } | null => {
  if (serie.length < 2) return null;
  const actual = serie[serie.length - 1].total;
  const previo = serie[serie.length - 2].total;
  const importe = redondear(actual - previo);
  return { importe, pct: previo !== 0 ? (importe / Math.abs(previo)) * 100 : null };
};

/** Lista de meses (más reciente primero) para el selector de "añadir meses anteriores". */
export const mesesRecientes = (hoy: Date, cuantos = 24): { anio: number; mes: number }[] => {
  const res: { anio: number; mes: number }[] = [];
  let anio = hoy.getFullYear();
  let mes = hoy.getMonth() + 1;
  for (let i = 0; i < cuantos; i++) {
    res.push({ anio, mes });
    mes--;
    if (mes < 1) { mes = 12; anio--; }
  }
  return res;
};
