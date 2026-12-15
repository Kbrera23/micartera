import { describe, it, expect } from 'vitest';
import { cargosPendientes, gastadoHoy } from './pendientesDelMes';

const hoy = new Date(2026, 11, 15);

describe('cargosPendientes', () => {
  const fijos = [
    { name: 'Gimnasio', amount: 30, frequency: 'monthly', next_payment_date: '2026-12-20' },
    { name: 'Netflix', amount: 12.99, frequency: 'monthly' },
    { name: 'Seguro coche', amount: 400, frequency: 'annual' },
  ];

  it('quita los que ya pasaron por nombre o por importe', () => {
    const r = cargosPendientes(fijos, [
      { booking_date: '2026-12-03', amount: -12.99, concepto: 'Cargo recibo NFLX' },
    ], hoy);
    expect(r).toEqual([{ name: 'Gimnasio', amount: 30, dia: 20 }]);
  });

  it('un cargo de otro mes no cuenta', () => {
    const r = cargosPendientes(fijos, [
      { booking_date: '2026-11-20', amount: -30, concepto: 'GIMNASIO' },
    ], hoy);
    expect(r.map(c => c.name)).toEqual(['Gimnasio', 'Netflix']);
  });

  it('un mismo movimiento no tacha dos fijos', () => {
    const r = cargosPendientes(
      [{ name: 'A', amount: 10, frequency: 'monthly' }, { name: 'B', amount: 10, frequency: 'monthly' }],
      [{ booking_date: '2026-12-02', amount: -10, concepto: 'X' }],
      hoy,
    );
    expect(r).toHaveLength(1);
  });
});

describe('gastadoHoy', () => {
  it('suma las salidas de hoy sin traspasos ni ingresos', () => {
    const r = gastadoHoy([
      { booking_date: '2026-12-15', amount: -8.9, concepto: 'Bar' },
      { booking_date: '2026-12-15', amount: -100, concepto: 'TRASPASO A CAIXA' },
      { booking_date: '2026-12-15', amount: 40, concepto: 'Bizum de Juan' },
      { booking_date: '2026-12-14', amount: -20, concepto: 'Ayer' },
    ], c => c.includes('TRASPASO'), hoy);
    expect(r).toBe(8.9);
  });
});
