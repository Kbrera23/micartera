// Qué se hace con cada movimiento del banco, sin intervención: lógica pura,
// compartida por el servidor (que la aplica) y los tests de la app.

import type { Movimiento } from './clasificacion.ts';

export type ClaseBanco = 'gasto' | 'fijo' | 'ingreso' | 'traspaso';

export interface AccionBanco {
  clase: ClaseBanco;
  nombre: string;
  categoria: string;
  tipoIngreso: 'ingreso' | 'nomina';
  transferTipo: string;
  transferDestino: string;
}

/**
 * Movimientos que NO se aplican solos porque contarlos podría duplicar dinero
 * ya contado (p. ej. la liquidación de la tarjeta de crédito, si las compras
 * con la tarjeta también llegan una a una). Se quedan para revisarlos.
 */
export const necesitaRevision = (conceptoOriginal: string): boolean =>
  /liquidaci[oó]n\b.*\btarjeta/i.test(conceptoOriginal || '');

/** Convierte un movimiento clasificado en la acción a aplicar, o null si debe revisarse. */
export const accionBanco = (m: Movimiento): AccionBanco | null => {
  if (necesitaRevision(m.conceptoOriginal)) return null;
  const base = {
    nombre: m.concepto,
    categoria: m.categoria || 'Otros',
    tipoIngreso: (m.tipo === 'nomina' ? 'nomina' : 'ingreso') as 'ingreso' | 'nomina',
    transferTipo: m.transferTipo || 'transferencia',
    transferDestino: m.transferBanco || '',
  };
  if (m.esIngreso) return { ...base, clase: 'ingreso' };
  if (m.esTransferencia) return { ...base, clase: 'traspaso' };
  if (m.esFijo) return { ...base, clase: 'fijo' };
  return { ...base, clase: 'gasto' };
};
