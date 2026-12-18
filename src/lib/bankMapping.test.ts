import { describe, it, expect } from 'vitest';
import {
  mapearMovimiento, mapearMovimientos, conceptoDe, importeDe, elegirSaldo, fechaDesde, hashCorto,
} from '../../supabase/functions/_shared/bankMapping';

const base = {
  transaction_amount: { amount: '12.50', currency: 'EUR' },
  credit_debit_indicator: 'DBIT',
  status: 'BOOK',
  booking_date: '2026-12-10',
  remittance_information: ['Pago Movil En Mercadona', ' Sevilla '],
};

describe('bankMapping', () => {
  it('cargo → importe negativo; abono → positivo', () => {
    expect(importeDe(base)).toBe(-12.5);
    expect(importeDe({ ...base, credit_debit_indicator: 'CRDT' })).toBe(12.5);
    expect(importeDe({ ...base, transaction_amount: { amount: '-3,20' } })).toBe(-3.2);
  });

  it('concepto: une la remesa; si no hay, usa la contraparte', () => {
    expect(conceptoDe(base)).toBe('Pago Movil En Mercadona Sevilla');
    expect(conceptoDe({ ...base, remittance_information: [], creditor: { name: 'IBERDROLA' } })).toBe('IBERDROLA');
    expect(conceptoDe({ ...base, credit_debit_indicator: 'CRDT', remittance_information: null, debtor: { name: 'EMPRESA SL' } })).toBe('EMPRESA SL');
    expect(conceptoDe({ ...base, remittance_information: null })).toBe('Movimiento');
  });

  it('ignora pendientes y sin fecha', () => {
    expect(mapearMovimiento({ ...base, status: 'PDNG' }, 'santander')).toBeNull();
    expect(mapearMovimiento({ ...base, booking_date: null, value_date: null }, 'santander')).toBeNull();
  });

  it('usa el id del banco si existe; si no, un hash estable', () => {
    expect(mapearMovimiento({ ...base, entry_reference: 'ABC1' }, 'santander')!.external_id).toBe('santander:ABC1');
    const a = mapearMovimiento(base, 'santander')!;
    const b = mapearMovimiento({ ...base }, 'santander')!;
    expect(a.external_id).toBe(b.external_id);
    expect(a.external_id).toMatch(/^santander:h:[0-9a-f]{8}$/);
    expect(a).toMatchObject({ booking_date: '2026-12-10', amount: -12.5, currency: 'EUR' });
  });

  it('dos movimientos idénticos sin id no se pisan', () => {
    const r = mapearMovimientos([base, base, { ...base, status: 'PDNG' }], 'santander');
    expect(r).toHaveLength(2);
    expect(r[1].external_id).toBe(`${r[0].external_id}:2`);
  });

  it('elige el saldo contabilizado actual primero', () => {
    expect(elegirSaldo([
      { balance_type: 'CLAV', balance_amount: { amount: '10' } },
      { balance_type: 'ITBD', balance_amount: { amount: '574.39' } },
    ])).toBe(574.39);
    expect(elegirSaldo([{ balance_type: 'RARO', balance_amount: { amount: '5' } }])).toBe(5);
    expect(elegirSaldo([])).toBeNull();
  });

  it('fechaDesde: 2 años la primera vez, 5 días de margen después', () => {
    const hoy = new Date('2026-12-14T10:00:00Z');
    expect(fechaDesde(null, hoy)).toBe('2024-12-14');
    expect(fechaDesde('2026-12-10T08:00:00Z', hoy)).toBe('2026-12-05');
  });

  it('hashCorto es determinista', () => {
    expect(hashCorto('hola')).toBe(hashCorto('hola'));
    expect(hashCorto('hola')).not.toBe(hashCorto('adios'));
  });
});

import { esMismoImporteYDia } from './duplicateDetection';

describe('esMismoImporteYDia', () => {
  it('coincide con mismo importe y día aunque el texto cambie', () => {
    const a = { concepto: 'Pago Movil En Mercadona', importe: 12.5, fecha: '2026-12-10T12:00:00.000Z' };
    expect(esMismoImporteYDia(a, { concepto: 'MERCADONA S.A.', importe: 12.5, fecha: '2026-12-10T08:00:00Z' })).toBe(true);
    expect(esMismoImporteYDia(a, { ...a, importe: 12.51 })).toBe(false);
    expect(esMismoImporteYDia(a, { ...a, fecha: '2026-12-11T12:00:00.000Z' })).toBe(false);
    expect(esMismoImporteYDia(a, { ...a, fecha: null })).toBe(false);
  });
});

import { soloNuevos } from '../../supabase/functions/_shared/bankMapping';

describe('soloNuevos (el banco cambia el id de un mismo movimiento)', () => {
  const mov = (external_id: string, amount: number, concepto = 'PAGO MOVIL EN ZARA', booking_date = '2026-12-14') =>
    ({ external_id, booking_date, amount, currency: 'EUR', concepto });

  it('el mismo movimiento con otro id no entra dos veces', () => {
    const guardado = [mov('santander:h:fa997853', -59.9)];
    expect(soloNuevos([mov('santander:2026-12-14.2', -59.9)], guardado)).toEqual([]);
  });
  it('dos movimientos iguales el mismo día siguen siendo dos', () => {
    const guardado = [mov('santander:h:aaa', -46.5, 'BIZUM A FAVOR DE FERNANDO')];
    const entran = [mov('santander:2026-12-15.2', -46.5, 'BIZUM A FAVOR DE FERNANDO'), mov('santander:2026-12-15.3', -46.5, 'BIZUM A FAVOR DE FERNANDO')];
    expect(soloNuevos(entran, guardado)).toHaveLength(1);
  });
  it('lo nuevo de verdad entra', () => {
    expect(soloNuevos([mov('santander:2026-12-18.0', -0.7, 'METRO')], [mov('x', -59.9)])).toHaveLength(1);
  });
  it('mayúsculas y espacios no cuentan', () => {
    expect(soloNuevos([mov('b', -5, 'Pago  movil en ZARA')], [mov('a', -5, 'PAGO MOVIL EN ZARA')])).toEqual([]);
  });
});
