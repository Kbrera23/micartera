import { describe, expect, it } from 'vitest';
import { cuotaMensual, cuotaMensualMetas, mesesHastaFecha } from './metasCuota';

const hoy = new Date('2026-11-15T00:00:00');

describe('mesesHastaFecha', () => {
  it('cuenta los meses enteros hasta la fecha objetivo', () => {
    expect(mesesHastaFecha('2027-02-15', hoy)).toBe(3);
  });

  it('nunca da menos de 1 mes, aunque la fecha ya haya pasado', () => {
    expect(mesesHastaFecha('2026-01-01', hoy)).toBe(1);
  });
});

describe('cuotaMensual', () => {
  it('reparte lo que falta entre los meses restantes', () => {
    const meta = { target_amount: 1200, current_amount: 300, target_date: '2027-02-15', status: 'active' as const };
    expect(cuotaMensual(meta, hoy)).toBeCloseTo(300, 5); // 900 / 3
  });

  it('da 0 si la meta ya está cubierta', () => {
    const meta = { target_amount: 500, current_amount: 500, target_date: '2027-02-15', status: 'active' as const };
    expect(cuotaMensual(meta, hoy)).toBe(0);
  });
});

describe('cuotaMensualMetas', () => {
  it('suma solo las metas activas', () => {
    const metas = [
      { target_amount: 1200, current_amount: 300, target_date: '2027-02-15', status: 'active' as const }, // 300
      { target_amount: 600, current_amount: 0, target_date: '2027-05-15', status: 'active' as const }, // 100
      { target_amount: 1000, current_amount: 0, target_date: '2027-05-15', status: 'pending' as const }, // excluida
    ];
    expect(cuotaMensualMetas(metas, hoy)).toBeCloseTo(400, 5);
  });

  it('da 0 sin metas', () => {
    expect(cuotaMensualMetas([], hoy)).toBe(0);
  });
});
