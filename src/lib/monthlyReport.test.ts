import { describe, it, expect } from 'vitest';
import { construirInforme, mesesConDatos, mesAnterior, tituloMes, EntradaInforme, GastoInforme } from './monthlyReport';

const cats = [
  { id: 'c-ali', name: 'Alimentación', color: '#10b981' },
  { id: 'c-ocio', name: 'Ocio', color: '#8b5cf6' },
  { id: 'c-aho', name: 'Ahorro', color: '#14b8a6' },
];
let n = 0;
const g = (fecha: string, amount: number, category_id: string | null, extra: Partial<GastoInforme> = {}): GastoInforme =>
  ({ id: String(++n), name: `Gasto ${n}`, amount, created_at: `${fecha}T12:00:00.000Z`, category_id, is_recurring: false, ...extra });

const base = (gastos: GastoInforme[], extra: Partial<EntradaInforme> = {}): EntradaInforme => ({
  gastos, categorias: cats, ingresos: [], traspasos: [], fotos: [], nomina: 2000, alquiler: 250, ...extra,
});

describe('utilidades', () => {
  it('mes anterior cruzando el año y título', () => {
    expect(mesAnterior('2026-01')).toBe('2025-12');
    expect(mesAnterior('2026-11')).toBe('2026-10');
    expect(tituloMes('2026-11')).toBe('Noviembre 2026');
  });
  it('meses con datos, del más reciente al más antiguo, sin recurrentes', () => {
    expect(mesesConDatos([
      g('2026-10-05', 10, 'c-ali'), g('2026-11-02', 5, 'c-ocio'),
      g('2026-12-01', 100, null, { is_recurring: true }),
    ])).toEqual(['2026-11', '2026-10']);
  });
});

describe('construirInforme', () => {
  const gastos = [
    g('2026-11-03', 60, 'c-ali'), g('2026-11-10', 40, 'c-ocio'), g('2026-11-20', 500, 'c-aho'),
    g('2026-10-03', 80, 'c-ali'), g('2026-10-15', 20, 'c-ocio'),
    g('2026-09-03', 100, 'c-ali'),
    g('2026-11-05', 100, null, { is_recurring: true, frequency: 'monthly', name: 'Aportación piso' }),
    g('2026-11-06', 300, null, { is_recurring: true, frequency: 'annual', name: 'Seguro' }),
    g('2026-11-07', 999, null, { is_payment_record: true }),
  ];

  it('separa gasto y ahorro: la categoría Ahorro no cuenta como gasto', () => {
    const inf = construirInforme(base(gastos), '2026-11');
    expect(inf.gasto).toBe(100);
    expect(inf.ahorro).toEqual({ categoria: 500, traspasos: 0, total: 500 });
    expect(inf.porCategoria.map(c => c.nombre)).toEqual(['Alimentación', 'Ocio']);
  });

  it('fijos: alquiler + recurrentes mensuales (no anuales ni registros de pago)', () => {
    expect(construirInforme(base(gastos), '2026-11').fijos).toEqual({ alquiler: 250, recurrentes: 100, total: 350 });
  });

  it('ingresos: nómina + ingresos del extracto de ese mes', () => {
    const inf = construirInforme(base(gastos, {
      ingresos: [
        { amount: 40, tipo: 'ingreso', fecha: '2026-11-12T12:00:00Z' },
        { amount: 99, tipo: 'ingreso', fecha: '2026-10-12T12:00:00Z' },
        { amount: 50, tipo: 'otro', fecha: '2026-11-12T12:00:00Z' },
      ],
    }), '2026-11');
    expect(inf.ingresos).toEqual({ nomina: 2000, extra: 40, total: 2040 });
  });

  it('traspasos del mes suman al ahorro y el resultado cuadra', () => {
    const inf = construirInforme(base(gastos, { traspasos: [{ anio: 2026, mes: 11, cantidad: 200 }, { anio: 2026, mes: 10, cantidad: 50 }] }), '2026-11');
    expect(inf.ahorro.total).toBe(700);
    expect(inf.resultado).toBe(2000 - 350 - 100 - 700);
  });

  it('resta la cuota de las metas activas del resultado (para cuadrar con el Resumen)', () => {
    const sinMetas = construirInforme(base(gastos), '2026-11');
    const conMetas = construirInforme(base(gastos, {
      metas: [
        { target_amount: 1200, current_amount: 300, target_date: '2027-02-15', status: 'active' },
        { target_amount: 600, current_amount: 600, target_date: '2027-05-15', status: 'pending' }, // excluida
      ],
    }), '2026-11');
    // La fórmula exacta de la cuota la cubre metasCuota.test.ts; aquí solo
    // comprobamos que se resta del resultado.
    expect(conMetas.cuotaMetas).toBeGreaterThan(0);
    expect(conMetas.resultado).toBe(sinMetas.resultado - conMetas.cuotaMetas);
    expect(sinMetas.cuotaMetas).toBe(0);
  });

  it('comparativa con el mes anterior y la media de los demás meses', () => {
    const inf = construirInforme(base(gastos), '2026-11');
    expect(inf.comparativa.anterior).toEqual({ clave: '2026-10', gasto: 100 });
    expect(inf.comparativa.media).toEqual({ meses: 2, gasto: 100 });
    const ali = inf.porCategoria.find(c => c.nombre === 'Alimentación')!;
    expect(ali.pct).toBeCloseTo(60);
    expect(ali.media).toBe(90); // (80 + 100) / 2
  });

  it('sin mes anterior con datos ni otros meses, la comparativa va vacía', () => {
    const inf = construirInforme(base([g('2026-11-03', 60, 'c-ali')]), '2026-11');
    expect(inf.comparativa).toEqual({ anterior: null, media: null });
  });

  it('top 5 del mes sin ahorro, de mayor a menor', () => {
    const muchos = [10, 70, 30, 50, 20, 60].map(a => g('2026-11-04', a, 'c-ocio'));
    const inf = construirInforme(base([...muchos, g('2026-11-05', 1000, 'c-aho')]), '2026-11');
    expect(inf.top.map(t => t.importe)).toEqual([70, 60, 50, 30, 20]);
  });

  it('patrimonio del mes si hay foto; null si no', () => {
    const fotos = [{ anio: 2026, mes: 11, banco: 'santander', saldo: 600 }, { anio: 2026, mes: 11, banco: 'traderepublic', saldo: 9610 }];
    expect(construirInforme(base(gastos, { fotos }), '2026-11').patrimonio).toEqual({
      total: 10210,
      porBanco: [{ banco: 'traderepublic', saldo: 9610 }, { banco: 'santander', saldo: 600 }],
    });
    expect(construirInforme(base(gastos, { fotos }), '2026-10').patrimonio).toBeNull();
  });

  it('gastos sin categoría aparecen como "Sin categoría"', () => {
    const inf = construirInforme(base([g('2026-11-03', 15, null)]), '2026-11');
    expect(inf.porCategoria[0].nombre).toBe('Sin categoría');
  });
});
