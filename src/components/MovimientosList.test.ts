import { describe, it, expect } from 'vitest';
import { agruparGastosPorDia, etiquetaDia } from './MovimientosList';

const g = (id: string, created_at: string, amount: number) =>
  ({ id, created_at, amount, name: id, user_id: 'u', is_recurring: false, frequency: 'monthly', bank: null }) as any;

describe('MovimientosList', () => {
  it('etiquetaDia', () => {
    expect(etiquetaDia('2026-12-13')).toBe('Domingo, 13 dic');
    expect(etiquetaDia('2026-12-12')).toBe('Sábado, 12 dic');
    expect(etiquetaDia('sin-fecha')).toBe('Sin fecha');
  });

  it('agrupa por día, del más reciente al más antiguo, con su total', () => {
    const r = agruparGastosPorDia([
      g('a', '2026-12-10T12:00:00.000Z', 10),
      g('b', '2026-12-12T12:00:00.000Z', 5),
      g('c', '2026-12-10T12:00:00.000Z', 2.5),
    ]);
    expect(r.map(x => x.dia)).toEqual(['2026-12-12', '2026-12-10']);
    expect(r[1].gastos.map(x => x.id)).toEqual(['a', 'c']);
    expect(r[1].total).toBe(12.5);
  });
});
