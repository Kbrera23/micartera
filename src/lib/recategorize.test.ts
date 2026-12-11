import { describe, it, expect } from 'vitest';
import { proponerRecategorizacion, GastoParaRecategorizar } from './recategorize';

const cats = [
  { id: 'c-otros', name: 'Otros' },
  { id: 'c-ali', name: 'Alimentación' },
  { id: 'c-ocio', name: 'Ocio' },
];
const g = (id: string, name: string, category_id: string | null, extra: Partial<GastoParaRecategorizar> = {}): GastoParaRecategorizar =>
  ({ id, name, amount: 10, created_at: '2026-10-05T12:00:00.000Z', category_id, is_recurring: false, ...extra });

describe('proponerRecategorizacion', () => {
  it('propone categoría para gastos en Otros o sin categoría', () => {
    const r = proponerRecategorizacion([g('1', 'Mercadona', 'c-otros'), g('2', 'Lidl Sevilla', null)], cats, []);
    expect(r.map(p => [p.id, p.nueva, p.origen])).toEqual([
      ['1', 'Alimentación', 'palabra'],
      ['2', 'Alimentación', 'palabra'],
    ]);
  });

  it('no toca gastos que ya tienen otra categoría', () => {
    expect(proponerRecategorizacion([g('1', 'Mercadona', 'c-ocio')], cats, [])).toEqual([]);
  });

  it('las reglas del usuario tienen prioridad sobre las palabras clave', () => {
    const r = proponerRecategorizacion([g('1', 'Mercadona Regalo', 'c-otros')], cats, [{ comercio: 'MERCADONA REGALO', categoria: 'Ocio' }]);
    expect(r[0]).toMatchObject({ nueva: 'Ocio', origen: 'regla' });
  });

  it('si no hay nada mejor que Otros, no propone nada', () => {
    expect(proponerRecategorizacion([g('1', 'Pago Xyz', 'c-otros')], cats, [])).toEqual([]);
  });

  it('ignora recurrentes y registros de pago', () => {
    const r = proponerRecategorizacion([
      g('1', 'Mercadona', null, { is_recurring: true }),
      g('2', 'Mercadona', null, { is_payment_record: true }),
    ], cats, []);
    expect(r).toEqual([]);
  });

  it('una categoría que ya no existe cuenta como sin categoría', () => {
    expect(proponerRecategorizacion([g('1', 'Mercadona', 'borrada')], cats, [])).toHaveLength(1);
  });

  it('los Bizums enviados se proponen como Ocio con origen "bizum" y van al final', () => {
    const r = proponerRecategorizacion([
      g('1', 'Bizum Favor de Jose Manuel', 'c-otros', { created_at: '2026-10-20T12:00:00.000Z' }),
      g('2', 'Mercadona', 'c-otros', { created_at: '2026-01-01T12:00:00.000Z' }),
    ], cats, []);
    expect(r.map(p => [p.id, p.nueva, p.origen])).toEqual([
      ['2', 'Alimentación', 'palabra'],
      ['1', 'Ocio', 'bizum'],
    ]);
  });

  it('una regla tuya gana a la sugerencia de Bizum', () => {
    const r = proponerRecategorizacion([g('1', 'Bizum Yelmobizum', 'c-otros')], cats, [{ comercio: 'YELMOBIZUM', categoria: 'Ocio' }]);
    expect(r[0].origen).toBe('regla');
  });

  it('la regla de ahorro manda las transferencias a ti mismo a Ahorro', () => {
    const r = proponerRecategorizacion(
      [g('1', 'Inmediata a Favor de Ruben Cabrera…', 'c-otros')], cats,
      [{ comercio: 'INMEDIATA A FAVOR DE RUBEN CABRERA', categoria: 'Ahorro' }],
    );
    expect(r[0]).toMatchObject({ nueva: 'Ahorro', origen: 'regla' });
  });
});
