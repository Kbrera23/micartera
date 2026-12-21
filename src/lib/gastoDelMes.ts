/**
 * Una sola definición de «gastado» para toda la app (Resumen, Gastos, Informe):
 *  - Solo gastos únicos (no fijos) y que no sean registros de pago de un fijo.
 *  - La categoría «Ahorro» NO es gasto: es dinero que guardas.
 * Código puro para poder probarlo.
 */

interface GastoBase {
  amount: number | string;
  created_at: string;
  category_id?: string | null;
  is_recurring?: boolean;
  is_payment_record?: boolean | null;
}

interface CategoriaBase {
  id: string;
  name: string;
}

const sinTildes = (s: string) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export const esCategoriaAhorro = (nombre?: string | null) => sinTildes(nombre || '') === 'ahorro';

/** IDs de las categorías que son ahorro. */
export const idsAhorro = (categorias: CategoriaBase[]) =>
  new Set(categorias.filter(c => esCategoriaAhorro(c.name)).map(c => c.id));

/** ¿Este gasto cuenta como «gastado en el día a día»? */
export const esGastoDelDia = (g: GastoBase, ahorro: Set<string>) =>
  !g.is_recurring && !g.is_payment_record && Number(g.amount) > 0 && !(g.category_id && ahorro.has(g.category_id));

/** ¿Este movimiento es dinero apartado a ahorro (categoría Ahorro)? */
export const esAhorroCategoria = (g: GastoBase, ahorro: Set<string>) =>
  !g.is_recurring && !g.is_payment_record && Number(g.amount) > 0 && !!g.category_id && ahorro.has(g.category_id);

const delMes = (g: GastoBase, anio: number, mes0: number) => {
  const d = new Date(g.created_at);
  return d.getFullYear() === anio && d.getMonth() === mes0;
};

/** Gastado en el día a día y apartado a ahorro (categoría) en un mes. */
export const resumenGastoMes = (
  gastos: GastoBase[],
  categorias: CategoriaBase[],
  fecha: Date = new Date(),
) => {
  const ahorro = idsAhorro(categorias);
  const anio = fecha.getFullYear();
  const mes0 = fecha.getMonth();
  let gastado = 0;
  let ahorroCategoria = 0;
  let movimientos = 0;
  for (const g of gastos) {
    if (!delMes(g, anio, mes0)) continue;
    if (esGastoDelDia(g, ahorro)) { gastado += Number(g.amount); movimientos++; }
    else if (esAhorroCategoria(g, ahorro)) ahorroCategoria += Number(g.amount);
  }
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return { gastado: r2(gastado), ahorroCategoria: r2(ahorroCategoria), movimientos };
};

/**
 * Gastado en el día a día, día por día, del mes de `fecha` (misma definición
 * que arriba). Devuelve un importe por día: [día 1, día 2, …].
 */
export const gastoPorDia = (
  gastos: GastoBase[],
  categorias: CategoriaBase[],
  fecha: Date = new Date(),
): number[] => {
  const ahorro = idsAhorro(categorias);
  const anio = fecha.getFullYear();
  const mes0 = fecha.getMonth();
  const dias = new Date(anio, mes0 + 1, 0).getDate();
  const out = new Array<number>(dias).fill(0);
  for (const g of gastos) {
    if (!delMes(g, anio, mes0) || !esGastoDelDia(g, ahorro)) continue;
    const d = new Date(g.created_at).getDate();
    out[d - 1] += Number(g.amount);
  }
  return out.map(n => Math.round(n * 100) / 100);
};
