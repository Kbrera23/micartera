// Ritmo de gasto del mes: cuánto del margen variable se ha gastado frente
// a cuántos días del mes han pasado. Código puro (sin React) para poder probarlo.

export interface RitmoMes {
  /** Lo que queda para gastar (puede ser negativo). */
  quedan: number;
  /** Margen variable del mes = lo que queda + lo ya gastado. */
  margen: number;
  /** Gastado neto en variables este mes. */
  gastado: number;
  /** 0..1+ — parte del margen ya gastada. */
  fraccionGastada: number;
  /** 0..1 — parte del mes ya transcurrida (cuenta el día de hoy). */
  fraccionMes: number;
  dia: number;
  diasMes: number;
  diasRestantes: number;
  /** Puntos porcentuales por encima (+) o por debajo (−) del ritmo. */
  desvio: number;
  estado: 'bien' | 'justo' | 'pasado' | 'sin-margen';
  /** Lo que podrías gastar cada día que queda para acabar a cero. */
  porDia: number;
}

export const calcularRitmoMes = (
  dineroLibre: number,
  gastadoVariable: number,
  ingresosNetos: number,
  hoy: Date = new Date(),
): RitmoMes => {
  const gastado = Math.max(0, (gastadoVariable || 0) - (ingresosNetos || 0));
  const quedan = dineroLibre || 0;
  const margen = quedan + gastado;
  const dia = hoy.getDate();
  const diasMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  const diasRestantes = diasMes - dia + 1;
  const fraccionMes = dia / diasMes;
  const fraccionGastada = margen > 0 ? gastado / margen : gastado > 0 ? 1 : 0;
  const desvio = Math.round((fraccionGastada - fraccionMes) * 100);

  let estado: RitmoMes['estado'];
  if (margen <= 0) estado = 'sin-margen';
  else if (quedan < 0) estado = 'pasado';
  else if (desvio > 5) estado = 'justo';
  else estado = 'bien';

  const porDia = quedan > 0 ? quedan / diasRestantes : 0;

  return { quedan, margen, gastado, fraccionGastada, fraccionMes, dia, diasMes, diasRestantes, desvio, estado, porDia };
};

/** Frase corta para debajo de la barra. */
export const fraseRitmo = (r: RitmoMes, formato: (n: number) => string): string => {
  if (r.estado === 'sin-margen') return 'Este mes no hay margen para gastos variables.';
  if (r.estado === 'pasado') return `Te has pasado ${formato(Math.abs(r.quedan))} del margen del mes.`;
  if (r.desvio > 5) return `Vas un ${r.desvio} % por encima del ritmo. Para llegar a fin de mes, unos ${formato(r.porDia)} al día.`;
  if (r.desvio < -5) return `Vas un ${Math.abs(r.desvio)} % por debajo del ritmo. Puedes gastar unos ${formato(r.porDia)} al día.`;
  return `Vas al ritmo del mes. Puedes gastar unos ${formato(r.porDia)} al día.`;
};
