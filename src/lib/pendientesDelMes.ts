/**
 * Con los movimientos del banco de este mes:
 *  - qué gastos fijos aún no han pasado (ya están descontados de «Te quedan»),
 *  - cuánto llevas gastado hoy.
 * Código puro para poder probarlo.
 */
import { conceptoContieneNombre, diaDeCobro, type CargoFijo } from './fixedCharges';

export interface MovBanco {
  booking_date: string; // AAAA-MM-DD
  amount: number;       // negativo = sale dinero
  concepto: string;
}

export interface CargoPendiente {
  name: string;
  amount: number;
  dia: number | null;
}

const tolerancia = (n: number) => Math.max(0.5, Math.abs(n) * 0.01);
const clave = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const iso = (d: Date) => `${clave(d)}-${String(d.getDate()).padStart(2, '0')}`;

/** Gastos fijos mensuales que todavía no aparecen en el banco este mes. */
export const cargosPendientes = (
  fijos: (CargoFijo & { frequency?: string; is_payment_record?: boolean })[],
  movimientos: MovBanco[],
  hoy: Date = new Date(),
): CargoPendiente[] => {
  const mes = clave(hoy);
  const salidas = movimientos.filter(m => m.amount < 0 && m.booking_date.startsWith(mes));
  const usados = new Set<number>();

  const pendientes: CargoPendiente[] = [];
  for (const c of fijos) {
    if (c.is_payment_record) continue;
    if (c.frequency && c.frequency !== 'monthly') continue;
    const amount = Number(c.amount || 0);
    if (!(amount > 0)) continue;

    // Ya pasó si hay un cargo con su nombre o con el mismo importe (±1 %)
    const i = salidas.findIndex((m, idx) =>
      !usados.has(idx) &&
      (conceptoContieneNombre(m.concepto, c.name) || Math.abs(Math.abs(m.amount) - amount) <= tolerancia(amount)),
    );
    if (i >= 0) { usados.add(i); continue; }

    pendientes.push({ name: c.name, amount, dia: diaDeCobro(c) });
  }

  return pendientes.sort((a, b) => (a.dia ?? 99) - (b.dia ?? 99));
};

/**
 * Gastado hoy según el banco: salidas de hoy, sin traspasos entre tus cuentas.
 * `esTraspaso` lo decide quien llama (reglas de transferencias del usuario).
 */
export const gastadoHoy = (
  movimientos: MovBanco[],
  esTraspaso: (concepto: string) => boolean,
  hoy: Date = new Date(),
): number => {
  const dia = iso(hoy);
  const total = movimientos
    .filter(m => m.booking_date.slice(0, 10) === dia && m.amount < 0 && !esTraspaso(m.concepto))
    .reduce((s, m) => s + Math.abs(m.amount), 0);
  return Math.round(total * 100) / 100;
};
