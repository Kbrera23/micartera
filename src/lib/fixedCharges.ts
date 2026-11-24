/**
 * Gastos fijos: reconocerlos en el extracto y avisar de los que faltan.
 * Criterio: fiabilidad antes que cobertura (mejor no avisar que avisar en falso).
 */

/** Quita tildes, pasa a mayúsculas y compacta espacios. "Aportación  piso" → "APORTACION PISO". */
export const normalizar = (s: string): string =>
  (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

/** ¿El concepto del banco contiene el nombre del gasto fijo? (ignora tildes y mayúsculas) */
export const conceptoContieneNombre = (concepto: string, nombre: string): boolean => {
  const n = normalizar(nombre);
  if (n.length <= 2) return false;
  return normalizar(concepto).includes(n);
};

export interface CargoFijo {
  name: string;
  amount: number;
  frequency?: string;
  next_payment_date?: string | null;
  last_payment_date?: string | null;
}

export interface MovimientoExtracto {
  conceptoOriginal: string;
  importe: number;
  fecha: string | null;
  esIngreso?: boolean;
  esFijo?: boolean;
}

export interface CargoNoEncontrado {
  name: string;
  amount: number;
  mes: string;          // AAAA-MM
  dia: number | null;
}

const MARGEN_DIAS = 3;
const tolerancia = (amount: number) => Math.max(0.5, amount * 0.01);
const dia = (iso: string) => iso.slice(0, 10);
const diasDelMes = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const ymd = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const sumarDias = (fecha: string, n: number): string => {
  const [y, m, d] = fecha.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
};

/** Solo next_payment_date: last_payment_date guarda cuándo se pulsó "Hecho", no el día real del cargo. */
export const diaDeCobro = (c: CargoFijo): number | null => {
  const f = c.next_payment_date;
  if (!f) return null;
  const d = Number(String(f).slice(8, 10));
  return d >= 1 && d <= 31 ? d : null;
};

export const esMovimientoDelCargo = (c: CargoFijo, m: MovimientoExtracto): boolean => {
  if (m.esIngreso) return false;
  if (conceptoContieneNombre(m.conceptoOriginal, c.name)) return true;
  return !!m.esFijo && Math.abs(m.importe - c.amount) <= tolerancia(c.amount);
};

export const buscarCargosNoEncontrados = (
  cargos: CargoFijo[],
  movimientos: MovimientoExtracto[],
): CargoNoEncontrado[] => {
  const gastos = movimientos.filter(m => !m.esIngreso);
  const fechas = movimientos.map(m => m.fecha).filter((f): f is string => !!f).map(dia).sort();
  if (!fechas.length) return [];
  const ini = fechas[0];
  const fin = fechas[fechas.length - 1];

  const meses: { y: number; m: number }[] = [];
  let [y, m] = ini.split('-').map(Number);
  const [yf, mf] = fin.split('-').map(Number);
  while (y < yf || (y === yf && m <= mf)) {
    meses.push({ y, m });
    m++; if (m > 12) { m = 1; y++; }
  }

  const res: CargoNoEncontrado[] = [];
  for (const c of cargos) {
    if (!c || !(c.amount > 0) || normalizar(c.name).length <= 2) continue;
    if (c.frequency && c.frequency !== 'monthly') continue;
    const d = diaDeCobro(c);

    for (const { y, m } of meses) {
      const ultimo = diasDelMes(y, m);
      let desde: string, hasta: string;
      if (d) {
        const esperado = ymd(y, m, Math.min(d, ultimo));
        if (esperado < ini || sumarDias(esperado, MARGEN_DIAS) > fin) continue;
        desde = sumarDias(esperado, -(MARGEN_DIAS + 2));
        hasta = sumarDias(esperado, MARGEN_DIAS + 2);
      } else {
        if (ini > ymd(y, m, 3) || fin < ymd(y, m, ultimo)) continue;
        desde = sumarDias(ymd(y, m, 1), -2);
        hasta = sumarDias(ymd(y, m, ultimo), 2);
      }
      const encontrado = gastos.some(g => {
        if (!g.fecha) return false;
        const f = dia(g.fecha);
        return f >= desde && f <= hasta && esMovimientoDelCargo(c, g);
      });
      if (!encontrado) res.push({ name: c.name, amount: c.amount, mes: ymd(y, m, 1).slice(0, 7), dia: d });
    }
  }
  return res;
};
