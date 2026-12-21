/**
 * El mes visto desde el banco: lo que entra, lo que sale (por categoría y por
 * día) y lo que mandas a tus cuentas de ahorro. Código puro para poder probarlo.
 *
 *  - Entradas: todo abono, salvo dinero que viene de otra cuenta tuya.
 *  - Salidas: todo cargo (fijos incluidos), salvo lo que mandas a tus cuentas de ahorro.
 *  - Ahorrado: lo que mandas a tus cuentas de ahorro (traspasos).
 *  - Los movimientos marcados como duplicado no cuentan.
 */
import { conceptoContieneNombre } from './fixedCharges';
import { detectarTransferencia, type TransferRule } from './transferRules';

export interface MovMes {
  id: string;
  booking_date: string;     // AAAA-MM-DD
  amount: number;           // negativo = sale
  concepto: string;
  clase?: string | null;    // gasto | fijo | ingreso | traspaso | duplicado | null (sin aplicar)
  categoria?: string | null;
}

export interface FijoMes {
  name: string;
  amount: number;
  categoria?: string | null;
}

export interface FlujoMes {
  entradas: number;
  salidas: number;
  ahorrado: number;
  /** Entradas − salidas − ahorrado: lo que el mes suma (o resta) a tu saldo. */
  balance: number;
  porDia: number[];
  porCategoria: { nombre: string; importe: number; movimientos: number }[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const tolerancia = (n: number) => Math.max(0.5, Math.abs(n) * 0.01);

const VIVIENDA = /alquiler|piso|aportaci|hipoteca|comunidad|luz|agua|\bgas\b|internet|fibra|seguro/i;

/** Categoría de un cargo fijo: la del gasto fijo con el que casa; si no tiene, Vivienda o Suscripciones. */
export const categoriaDeFijo = (m: Pick<MovMes, 'amount' | 'concepto'>, fijos: FijoMes[]): string => {
  const importe = Math.abs(m.amount);
  const f =
    fijos.find(x => conceptoContieneNombre(m.concepto, x.name)) ||
    fijos.find(x => Math.abs(importe - Number(x.amount || 0)) <= tolerancia(Number(x.amount || 0)));
  if (f?.categoria) return f.categoria;
  const texto = `${f?.name || ''} ${m.concepto}`;
  return VIVIENDA.test(texto) ? 'Vivienda' : 'Suscripciones';
};

export const calcularFlujoMes = (
  movimientos: MovMes[],
  opciones: {
    hoy?: Date;
    /** Categoría que tiene cada movimiento en su gasto apuntado (la que tú hayas elegido). */
    categoriaPorMovimiento?: Map<string, string>;
    fijos?: FijoMes[];
    traspasos?: TransferRule[];
  } = {},
): FlujoMes => {
  const hoy = opciones.hoy ?? new Date();
  const anio = hoy.getFullYear();
  const mes = hoy.getMonth() + 1;
  const prefijo = `${anio}-${String(mes).padStart(2, '0')}`;
  const dias = new Date(anio, mes, 0).getDate();
  const porDia = new Array<number>(dias).fill(0);
  const cats = new Map<string, { importe: number; movimientos: number }>();
  const fijos = opciones.fijos ?? [];
  const reglas = opciones.traspasos ?? [];
  let entradas = 0, salidas = 0, ahorrado = 0;

  for (const m of movimientos) {
    if (!String(m.booking_date || '').startsWith(prefijo)) continue;
    if (m.clase === 'duplicado') continue;
    const importe = Number(m.amount) || 0;
    const esTraspaso = m.clase === 'traspaso' || (!m.clase && !!detectarTransferencia(m.concepto, reglas));

    if (importe > 0) {
      if (!esTraspaso) entradas += importe;
      continue;
    }
    if (importe === 0) continue;
    const sale = -importe;
    if (esTraspaso) { ahorrado += sale; continue; }

    salidas += sale;
    const dia = Number(m.booking_date.slice(8, 10));
    if (dia >= 1 && dia <= dias) porDia[dia - 1] += sale;

    const nombre =
      m.clase === 'fijo' ? categoriaDeFijo(m, fijos)
      : !m.clase ? 'Por revisar'
      : opciones.categoriaPorMovimiento?.get(m.id) || m.categoria || 'Otros';
    const c = cats.get(nombre) ?? { importe: 0, movimientos: 0 };
    c.importe += sale; c.movimientos += 1;
    cats.set(nombre, c);
  }

  return {
    entradas: r2(entradas),
    salidas: r2(salidas),
    ahorrado: r2(ahorrado),
    balance: r2(entradas - salidas - ahorrado),
    porDia: porDia.map(r2),
    porCategoria: Array.from(cats.entries())
      .map(([nombre, v]) => ({ nombre, importe: r2(v.importe), movimientos: v.movimientos }))
      .sort((a, b) => b.importe - a.importe),
  };
};
