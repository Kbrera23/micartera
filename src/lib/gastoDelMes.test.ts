import { describe, it, expect } from 'vitest';
import { resumenGastoMes, esCategoriaAhorro } from './gastoDelMes';

const cats = [
  { id: 'ali', name: 'Alimentación' },
  { id: 'aho', name: 'Ahorro' },
];

describe('resumenGastoMes', () => {
  const hoy = new Date(2026, 11, 15);
  const g = (amount: number, category_id: string, extra: Record<string, unknown> = {}) =>
    ({ amount, category_id, created_at: '2026-12-05T10:00:00', is_recurring: false, ...extra });

  it('la categoría Ahorro no cuenta como gasto', () => {
    const r = resumenGastoMes([g(50, 'ali'), g(300, 'aho')], cats, hoy);
    expect(r.gastado).toBe(50);
    expect(r.ahorroCategoria).toBe(300);
    expect(r.movimientos).toBe(1);
  });

  it('ignora fijos, registros de pago y otros meses', () => {
    const r = resumenGastoMes([
      g(20, 'ali', { is_recurring: true }),
      g(30, 'ali', { is_payment_record: true }),
      g(40, 'ali', { created_at: '2026-11-30T10:00:00' }),
      g(10, 'ali'),
    ], cats, hoy);
    expect(r.gastado).toBe(10);
  });

  it('reconoce «ahorro» sin tildes ni mayúsculas', () => {
    expect(esCategoriaAhorro(' AHORRO ')).toBe(true);
    expect(esCategoriaAhorro('Ahorros')).toBe(false);
  });
});
