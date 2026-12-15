/**
 * Informe mensual: funciones puras (sin Supabase ni React) para poder testearlas.
 *
 * Reglas del informe:
 *  - "Gasto" son los gastos únicos del mes (importados o a mano), SIN la categoría
 *    Ahorro y sin los registros de pago de fijos.
 *  - "Ahorro" es lo que está en la categoría Ahorro + los traspasos registrados
 *    a otras cuentas ese mes (savings_log). No cuenta como gasto.
 *  - "Fijos" son el alquiler del perfil + los gastos recurrentes mensuales.
 *  - "Ingresos" son la nómina del perfil + los ingresos del extracto (Bizums
 *    recibidos, etc.) con fecha en ese mes.
 *  - "Metas" es la cuota mensual de las metas de ahorro activas (misma fórmula
 *    que usa el Resumen para «dinero libre»): se resta del resultado para que
 *    el Informe cuadre con el "Te quedan" del Resumen.
 *  - La media se calcula con los demás meses que tienen gastos (sin el del informe).
 */
import { cuotaMensualMetas, MetaParaCuota } from './metasCuota';

export interface GastoInforme {
  id: string;
  name: string;
  amount: number;
  created_at: string;
  category_id?: string | null;
  is_recurring: boolean;
  frequency?: string;
  is_payment_record?: boolean;
}

export interface EntradaInforme {
  gastos: GastoInforme[];
  categorias: { id: string; name: string; color?: string | null }[];
  ingresos: { amount: number; tipo: string; fecha: string | null }[];
  traspasos: { anio: number; mes: number; cantidad: number }[];
  fotos: { anio: number; mes: number; banco: string; saldo: number }[];
  nomina: number;
  alquiler: number;
  /** Metas de ahorro activas (purchase_goals). Opcional por compatibilidad con llamadas antiguas. */
  metas?: MetaParaCuota[];
}

export interface FilaCategoria {
  nombre: string;
  color: string;
  importe: number;
  pct: number;          // % sobre el gasto del mes
  media: number;        // media de esa categoría en los demás meses
}

export interface InformeMensual {
  clave: string;        // AAAA-MM
  titulo: string;       // "Noviembre 2026"
  ingresos: { nomina: number; extra: number; total: number };
  fijos: { alquiler: number; recurrentes: number; total: number };
  gasto: number;        // gasto variable sin ahorro
  ahorro: { categoria: number; traspasos: number; total: number };
  cuotaMetas: number;   // cuota mensual de las metas de ahorro activas
  resultado: number;    // ingresos - fijos - gasto - ahorro - cuotaMetas
  porCategoria: FilaCategoria[];
  comparativa: {
    anterior: { clave: string; gasto: number } | null;
    media: { meses: number; gasto: number } | null;
  };
  top: { name: string; fecha: string; importe: number; categoria: string }[];
  patrimonio: { total: number; porBanco: { banco: string; saldo: number }[] } | null;
  numMovimientos: number;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const r2 = (n: number) => Math.round(n * 100) / 100;
const sinTildes = (s: string) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export const claveDe = (iso: string) => (iso || '').slice(0, 7);
export const tituloMes = (clave: string) => {
  const [y, m] = clave.split('-');
  const n = MESES[Number(m) - 1] || '';
  return `${n.charAt(0).toUpperCase()}${n.slice(1)} ${y}`;
};
export const mesAnterior = (clave: string) => {
  const [y, m] = clave.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};

/** Meses con gastos, del más reciente al más antiguo (para el selector). */
export const mesesConDatos = (gastos: GastoInforme[]): string[] =>
  Array.from(new Set(
    gastos.filter(g => !g.is_recurring && !g.is_payment_record).map(g => claveDe(g.created_at)).filter(Boolean),
  )).sort((a, b) => b.localeCompare(a));

export const construirInforme = (e: EntradaInforme, clave: string): InformeMensual => {
  const [anio, mes] = clave.split('-').map(Number);
  const catPorId = new Map(e.categorias.map(c => [c.id, c]));
  const nombreCat = (id?: string | null) => (id && catPorId.get(id)?.name) || 'Sin categoría';
  const colorCat = (id?: string | null) => (id && catPorId.get(id)?.color) || '#64748b';
  const esAhorro = (id?: string | null) => sinTildes(nombreCat(id)) === 'ahorro';

  const unicos = e.gastos.filter(g => !g.is_recurring && !g.is_payment_record && Number(g.amount) > 0);

  // Gasto por mes y categoría (sin ahorro), para el mes del informe y la media
  const porMes = new Map<string, { total: number; cat: Map<string, number> }>();
  for (const g of unicos) {
    if (esAhorro(g.category_id)) continue;
    const k = claveDe(g.created_at);
    if (!k) continue;
    if (!porMes.has(k)) porMes.set(k, { total: 0, cat: new Map() });
    const m = porMes.get(k)!;
    const n = nombreCat(g.category_id);
    m.total += Number(g.amount);
    m.cat.set(n, (m.cat.get(n) || 0) + Number(g.amount));
  }

  const actual = porMes.get(clave) || { total: 0, cat: new Map<string, number>() };
  const otros = Array.from(porMes.keys()).filter(k => k !== clave);
  const mediaCat = new Map<string, number>();
  for (const k of otros) for (const [c, v] of porMes.get(k)!.cat) mediaCat.set(c, (mediaCat.get(c) || 0) + v);
  const nOtros = otros.length;

  const colorPorNombre = new Map<string, string>();
  for (const g of unicos) colorPorNombre.set(nombreCat(g.category_id), colorCat(g.category_id));

  const gasto = r2(actual.total);
  const porCategoria: FilaCategoria[] = Array.from(actual.cat.entries())
    .map(([nombre, importe]) => ({
      nombre,
      color: colorPorNombre.get(nombre) || '#64748b',
      importe: r2(importe),
      pct: gasto > 0 ? (importe / gasto) * 100 : 0,
      media: nOtros ? r2((mediaCat.get(nombre) || 0) / nOtros) : 0,
    }))
    .sort((a, b) => b.importe - a.importe);

  // Ahorro: categoría Ahorro + traspasos registrados ese mes
  const ahorroCategoria = r2(unicos
    .filter(g => esAhorro(g.category_id) && claveDe(g.created_at) === clave)
    .reduce((s, g) => s + Number(g.amount), 0));
  const ahorroTraspasos = r2(e.traspasos
    .filter(t => t.anio === anio && t.mes === mes)
    .reduce((s, t) => s + Number(t.cantidad || 0), 0));

  // Ingresos
  const extra = r2(e.ingresos
    .filter(i => i.tipo === 'ingreso' && i.fecha && claveDe(i.fecha) === clave)
    .reduce((s, i) => s + Number(i.amount || 0), 0));
  const nomina = r2(Number(e.nomina || 0));

  // Fijos
  const recurrentes = r2(e.gastos
    .filter(g => g.is_recurring && !g.is_payment_record && (!g.frequency || g.frequency === 'monthly'))
    .reduce((s, g) => s + Number(g.amount || 0), 0));
  const alquiler = r2(Number(e.alquiler || 0));

  const ingresosTotal = r2(nomina + extra);
  const fijosTotal = r2(alquiler + recurrentes);
  const ahorroTotal = r2(ahorroCategoria + ahorroTraspasos);
  const cuotaMetas = r2(cuotaMensualMetas(e.metas || []));

  // Comparativa
  const claveAnt = mesAnterior(clave);
  const anterior = porMes.has(claveAnt) ? { clave: claveAnt, gasto: r2(porMes.get(claveAnt)!.total) } : null;
  const media = nOtros
    ? { meses: nOtros, gasto: r2(otros.reduce((s, k) => s + porMes.get(k)!.total, 0) / nOtros) }
    : null;

  // Top 5 gastos del mes (sin ahorro)
  const delMes = unicos.filter(g => claveDe(g.created_at) === clave && !esAhorro(g.category_id));
  const top = [...delMes]
    .sort((a, b) => Number(b.amount) - Number(a.amount))
    .slice(0, 5)
    .map(g => ({ name: g.name, fecha: g.created_at.slice(0, 10), importe: r2(Number(g.amount)), categoria: nombreCat(g.category_id) }));

  // Patrimonio a final de mes (si hay foto)
  const fotosMes = e.fotos.filter(f => f.anio === anio && f.mes === mes);
  const patrimonio = fotosMes.length
    ? {
        total: r2(fotosMes.reduce((s, f) => s + Number(f.saldo || 0), 0)),
        porBanco: fotosMes.map(f => ({ banco: f.banco, saldo: r2(Number(f.saldo || 0)) })).sort((a, b) => b.saldo - a.saldo),
      }
    : null;

  return {
    clave,
    titulo: tituloMes(clave),
    ingresos: { nomina, extra, total: ingresosTotal },
    fijos: { alquiler, recurrentes, total: fijosTotal },
    gasto,
    ahorro: { categoria: ahorroCategoria, traspasos: ahorroTraspasos, total: ahorroTotal },
    cuotaMetas,
    resultado: r2(ingresosTotal - fijosTotal - gasto - ahorroTotal - cuotaMetas),
    porCategoria,
    comparativa: { anterior, media },
    top,
    patrimonio,
    numMovimientos: delMes.length,
  };
};
