import { describe, it, expect } from 'vitest';
import { clasificarFilas, ultimaNomina } from './BankExcelImporter';

describe('clasificarFilas (Excel y banco usan el mismo criterio)', () => {
  const filas = [
    { concepto: 'Pago Movil En Mercadona, Sevilla', importe: -45.2, fecha: '2026-12-10T12:00:00.000Z', origenId: 'tx1' },
    { concepto: 'Nomina Diciembre Empresa SL', importe: 2228.31, fecha: '2026-12-01T12:00:00.000Z', origenId: 'tx2' },
    { concepto: 'Gimnasio Basic Fit', importe: -39.9, fecha: '2026-12-02T12:00:00.000Z', origenId: 'tx3' },
    { concepto: 'Comercio raro', importe: 0, fecha: '2026-12-03T12:00:00.000Z', origenId: 'tx4' },
  ];

  it('clasifica gastos, ingresos y fijos, y conserva el id de origen', () => {
    const r = clasificarFilas(filas, [], [], ['Gimnasio'], []);
    expect(r).toHaveLength(3); // el importe 0 se descarta
    const merc = r.find(m => m.origenId === 'tx1')!;
    expect(merc).toMatchObject({ esIngreso: false, importe: 45.2, categoria: 'Alimentación', incluir: true });
    const nomina = r.find(m => m.origenId === 'tx2')!;
    expect(nomina).toMatchObject({ esIngreso: true, tipo: 'nomina' });
    const gym = r.find(m => m.origenId === 'tx3')!;
    expect(gym).toMatchObject({ esFijo: true, incluir: false });
  });

  it('las reglas aprendidas mandan sobre las palabras clave', () => {
    const r = clasificarFilas([filas[0]], [{ comercio: 'MERCADONA', categoria: 'Hogar' }]);
    expect(r[0].categoria).toBe('Hogar');
  });
});

describe('ultimaNomina', () => {
  it('elige la nómina más reciente e ignora otros ingresos', () => {
    const r = ultimaNomina([
      { tipo: 'nomina', fecha: '2026-10-28T12:00:00.000Z', importe: 2200 },
      { tipo: 'ingreso', fecha: '2026-11-30T12:00:00.000Z', importe: 40 },
      { tipo: 'nomina', fecha: '2026-11-28T12:00:00.000Z', importe: 2228.31 },
    ]);
    expect(r?.importe).toBe(2228.31);
    expect(ultimaNomina([{ tipo: 'ingreso', fecha: null, importe: 5 }])).toBeNull();
  });
});
