// Clasificación de movimientos bancarios (Excel o sincronización):
// ingresos, transferencias internas, gastos fijos y categoría por reglas/palabras clave.
// Código puro: lo usan el importador, la revisión del banco y la confirmación automática.

import { categorizarGasto, esGasto } from './bankParsing.ts';
import type { CategoryName } from './bankParsing.ts';
import { categoriaPorReglas, extraerComercio } from './categoryRules.ts';
import { normalizar, conceptoContieneNombre } from './fixedCharges.ts';
import { detectarTransferencia } from './transferRules.ts';
import type { TransferRule } from './transferRules.ts';

const STOPWORDS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'en', 'a', 'y', 'es']);
const capitalizeWords = (s: string) =>
  s.toLowerCase().split(/\s+/).map((w, i) => {
    if (!w) return w;
    if (i > 0 && STOPWORDS.has(w)) return w;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');

export const limpiarConcepto = (concepto: string): string => {
  let t = (concepto || '').trim();

  // Bizum: extract person name
  const bizumMatch = t.match(/bizum\s+(?:de|a|recibido de|enviado a)?\s*[:\-]?\s*([a-záéíóúñA-ZÁÉÍÓÚÑ][a-záéíóúñA-ZÁÉÍÓÚÑ\s]{2,40})/i);
  if (/bizum/i.test(t) && bizumMatch) {
    const nombre = capitalizeWords(bizumMatch[1].trim().replace(/[,\.].*$/, '').trim());
    return `Bizum ${nombre}`.slice(0, 35);
  }

  // Remove card refs
  t = t.replace(/,?\s*tarj\.?:?\s*\*?\d+/gi, '');
  t = t.replace(/\btarj\s*\*?\d+/gi, '');

  // Remove common bank prefixes
  t = t.replace(/\b(pago\s+movil\s+en|pago\s+móvil\s+en|compra\s+en|pago\s+en|bizum\s+de|bizum\s+a|recibo\s+de|recibo|transferencia\s+a|transferencia\s+de|transferencia)\b/gi, '');

  // Remove the word "concepto" and stray "es," city codes
  t = t.replace(/\bconcepto\b[:\s]*/gi, '');
  t = t.replace(/\bes\s*,/gi, ',');
  t = t.replace(/\b[a-záéíóúñ]+\s+es\b\s*,?/gi, m => /,/.test(m) ? ',' : ' ');

  // Cleanup separators
  t = t.replace(/[,;]+/g, ' ');
  t = t.replace(/\s{2,}/g, ' ').trim();
  t = t.replace(/^[,\s\-]+|[,\s\-]+$/g, '');

  if (!t) return concepto.slice(0, 35);

  t = capitalizeWords(t);

  if (t.length > 35) t = t.slice(0, 34).trimEnd() + '…';
  return t;
};

export interface Movimiento {
  id: string;
  concepto: string;
  conceptoOriginal: string;
  importe: number;
  fecha: string | null;
  categoria: CategoryName;
  autoCategorized: boolean;
  duplicado: boolean;
  incluir: boolean;
  esFijo: boolean;
  esIngreso: boolean;
  tipo?: 'ingreso' | 'nomina';
  // Transferencia interna detectada (Modelo A): no es gasto, es dinero movido a otra cuenta.
  esTransferencia?: boolean;
  transferBanco?: string;
  transferTipo?: string;
  /** Id del movimiento en bank_transactions cuando viene de la sincronización bancaria. */
  origenId?: string;
}

/** Fila bruta (de un Excel o de la sincronización bancaria) antes de clasificarla. */
export interface FilaMovimiento {
  concepto: string;
  importe: number;        // con signo: negativo = cargo
  fecha: string | null;   // ISO
  origenId?: string;      // id en bank_transactions (solo sincronización bancaria)
}

export type Regla = { comercio: string; categoria: string };


/** La nómina más reciente (por fecha) de una lista de ingresos, o null. */
export const ultimaNomina = <T extends { tipo?: string; fecha: string | null; importe: number }>(ingresos: T[]): T | null =>
  ingresos
    .filter(m => m.tipo === 'nomina' && m.importe > 0)
    .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))[0] ?? null;

/**
 * Clasifica filas brutas (Excel o banco): ingresos, transferencias internas,
 * gastos fijos y categoría por reglas/palabras clave. Mismo criterio para ambos orígenes.
 */
export const clasificarFilas = (
  filas: FilaMovimiento[],
  reglas: Regla[] = [],
  reglasFijos: string[] = [],
  nombresRecurrentes: string[] = [],
  reglasTransfer: TransferRule[] = [],
): Movimiento[] => {
  const fijosSet = new Set(reglasFijos.map(normalizar).filter(Boolean));
  const recurrentes = nombresRecurrentes.filter(n => normalizar(n).length > 2);

  const movimientos: Movimiento[] = [];
  for (let i = 0; i < filas.length; i++) {
    const { concepto, importe, fecha, origenId } = filas[i];

    if (!esGasto(importe)) {
      // Positivo: ingreso (Bizum recibido, nómina...). Sin fijos ni categorización.
      if (!isFinite(importe) || importe <= 0) continue;
      const low = concepto.toLowerCase();
      movimientos.push({
        id: `${i}-${Math.random().toString(36).slice(2, 8)}`,
        origenId,
        concepto: limpiarConcepto(concepto),
        conceptoOriginal: concepto,
        importe: Math.abs(importe),
        fecha,
        categoria: 'Otros',
        autoCategorized: true,
        duplicado: false,
        incluir: true,
        esFijo: false,
        esIngreso: true,
        tipo: low.includes('nomina') || low.includes('nómina') ? 'nomina' : 'ingreso',
      });
      continue;
    }

    // ¿Es una transferencia interna a otra de mis cuentas? (Modelo A)
    const transfer = detectarTransferencia(concepto, reglasTransfer);
    if (transfer) {
      movimientos.push({
        id: `${i}-${Math.random().toString(36).slice(2, 8)}`,
        origenId,
        concepto: limpiarConcepto(concepto),
        conceptoOriginal: concepto,
        importe: Math.abs(importe),
        fecha,
        categoria: 'Otros',
        autoCategorized: true,
        duplicado: false,
        incluir: true,
        esFijo: false,
        esIngreso: false,
        esTransferencia: true,
        transferBanco: transfer.banco,
        transferTipo: transfer.tipo,
      });
      continue;
    }

    const porRegla = categoriaPorReglas(concepto, reglas);
    const cat = porRegla
      ? { categoria: porRegla as CategoryName, auto: true }
      : categorizarGasto(concepto);

    // ¿Es un gasto fijo? Por regla aprendida o por coincidir con un recurrente ya registrado.
    const comercio = extraerComercio(concepto);
    const esFijo =
      (!!comercio && fijosSet.has(normalizar(comercio))) ||
      recurrentes.some(n => conceptoContieneNombre(concepto, n));

    movimientos.push({
      id: `${i}-${Math.random().toString(36).slice(2, 8)}`,
      origenId,
      concepto: limpiarConcepto(concepto),
      conceptoOriginal: concepto,
      importe: Math.abs(importe),
      fecha,
      categoria: cat.categoria,
      autoCategorized: cat.auto,
      duplicado: false,
      incluir: !esFijo,
      esFijo,
      esIngreso: false,
    });
  }
  return movimientos;
};


