// Lógica pura (sin dependencias) compartida entre la función del servidor
// y los tests de la app. Convierte movimientos de Enable Banking (PSD2)
// al formato que guarda micartera.

export interface EBAmount { amount: string | number; currency?: string }
export interface EBParty { name?: string | null }
export interface EBTransaction {
  entry_reference?: string | null;
  transaction_id?: string | null;
  transaction_amount: EBAmount;
  credit_debit_indicator?: 'CRDT' | 'DBIT' | string | null;
  status?: string | null;
  booking_date?: string | null;
  value_date?: string | null;
  transaction_date?: string | null;
  remittance_information?: string[] | null;
  creditor?: EBParty | null;
  debtor?: EBParty | null;
  bank_transaction_code?: { description?: string | null } | null;
}

export interface MovimientoBanco {
  external_id: string;
  booking_date: string;   // AAAA-MM-DD
  amount: number;         // con signo: negativo = cargo
  currency: string;
  concepto: string;
}

/** Hash corto y estable (FNV-1a 32 bits) para construir ids cuando el banco no da uno. */
export const hashCorto = (s: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
};

/** Concepto legible: la información de remesa del banco; si no hay, la contraparte. */
export const conceptoDe = (t: EBTransaction): string => {
  const remesa = (t.remittance_information || [])
    .map(s => (s || '').trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (remesa) return remesa;
  const esCargo = t.credit_debit_indicator === 'DBIT';
  const contraparte = (esCargo ? t.creditor?.name : t.debtor?.name) || t.creditor?.name || t.debtor?.name;
  if (contraparte) return contraparte.trim();
  return (t.bank_transaction_code?.description || 'Movimiento').trim();
};

/** Importe con signo según el indicador cargo/abono. */
export const importeDe = (t: EBTransaction): number => {
  const n = Math.abs(Number(String(t.transaction_amount?.amount ?? '0').replace(',', '.')));
  if (!Number.isFinite(n)) return 0;
  return t.credit_debit_indicator === 'DBIT' ? -n : n;
};

/**
 * Convierte un movimiento de la API. Devuelve null para los que no interesan:
 * pendientes (aún no contabilizados, pueden cambiar) o sin fecha.
 */
export const mapearMovimiento = (t: EBTransaction, bank: string): MovimientoBanco | null => {
  if (t.status && t.status !== 'BOOK') return null;
  const fecha = (t.booking_date || t.value_date || t.transaction_date || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const amount = importeDe(t);
  const concepto = conceptoDe(t);
  const idBanco = (t.transaction_id || t.entry_reference || '').trim();
  const external_id = idBanco
    ? `${bank}:${idBanco}`
    : `${bank}:h:${hashCorto(`${fecha}|${amount.toFixed(2)}|${concepto}`)}`;
  return {
    external_id,
    booking_date: fecha,
    amount: Math.round(amount * 100) / 100,
    currency: t.transaction_amount?.currency || 'EUR',
    concepto,
  };
};

/**
 * Mapea una lista y garantiza ids únicos: si el banco no da id y hay dos
 * movimientos idénticos el mismo día (dos cafés iguales), el segundo recibe ":2".
 */
export const mapearMovimientos = (lista: EBTransaction[], bank: string): MovimientoBanco[] => {
  const vistos = new Map<string, number>();
  const out: MovimientoBanco[] = [];
  for (const t of lista) {
    const m = mapearMovimiento(t, bank);
    if (!m) continue;
    const n = (vistos.get(m.external_id) || 0) + 1;
    vistos.set(m.external_id, n);
    out.push(n === 1 ? m : { ...m, external_id: `${m.external_id}:${n}` });
  }
  return out;
};

/** Saldo preferente: contabilizado actual (ITBD) > esperado > cierre > disponible > el primero que haya. */
export const elegirSaldo = (
  balances: { balance_type?: string; balance_amount?: EBAmount }[] = [],
): number | null => {
  const orden = ['ITBD', 'XPCD', 'CLBD', 'ITAV', 'CLAV', 'OPBD'];
  const ordenados = [...balances].sort((a, b) => {
    const ia = orden.indexOf(a.balance_type || ''); const ib = orden.indexOf(b.balance_type || '');
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  for (const b of ordenados) {
    const n = Number(String(b.balance_amount?.amount ?? '').replace(',', '.'));
    if (Number.isFinite(n)) return Math.round(n * 100) / 100;
  }
  return null;
};

/** Fecha desde la que pedir movimientos: 5 días antes de la última sincronización (o 2 años en la primera). */
export const fechaDesde = (ultimaSync: string | null, hoy = new Date()): string => {
  const d = ultimaSync ? new Date(ultimaSync) : new Date(hoy);
  if (ultimaSync) d.setUTCDate(d.getUTCDate() - 5);
  else d.setUTCFullYear(d.getUTCFullYear() - 2);
  return d.toISOString().slice(0, 10);
};

/** Huella de contenido: mismo día, mismo importe y mismo texto = mismo movimiento. */
export const huella = (m: { booking_date: string; amount: number; concepto: string }): string =>
  `${String(m.booking_date).slice(0, 10)}|${Number(m.amount).toFixed(2)}|${String(m.concepto || '').toUpperCase().replace(/\s+/g, ' ').trim()}`;

/**
 * De lo que manda el banco, solo lo que de verdad es nuevo.
 * Algunos bancos (Santander) cambian el identificador de un mismo movimiento entre
 * una consulta y otra (primero sin id y luego con uno), así que no basta con el id:
 * se cuenta cuántas veces aparece cada huella en la respuesta del banco y cuántas
 * hay ya guardadas, y solo se añade la diferencia. Dos cafés iguales el mismo día
 * siguen siendo dos; el mismo café visto dos veces, uno.
 */
export const soloNuevos = <T extends MovimientoBanco>(
  entrantes: T[],
  existentes: { external_id: string; booking_date: string; amount: number; concepto: string }[],
): T[] => {
  const idsGuardados = new Set(existentes.map(e => e.external_id));
  const guardados = new Map<string, number>();
  for (const e of existentes) guardados.set(huella(e), (guardados.get(huella(e)) || 0) + 1);
  const porHuella = new Map<string, T[]>();
  for (const m of entrantes) {
    const k = huella(m);
    if (!porHuella.has(k)) porHuella.set(k, []);
    porHuella.get(k)!.push(m);
  }
  const out: T[] = [];
  for (const [k, lista] of porHuella) {
    const faltan = lista.length - (guardados.get(k) || 0);
    if (faltan <= 0) continue;
    out.push(...lista.filter(m => !idsGuardados.has(m.external_id)).slice(0, faltan));
  }
  return out;
};
