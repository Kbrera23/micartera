import { describe, it, expect } from 'vitest';
import { calcularFlujoMes, categoriaDeFijo, type MovMes } from './flujoMes';

const hoy = new Date(2026, 11, 21);
let n = 0;
const mv = (booking_date: string, amount: number, concepto: string, clase: string | null, categoria: string | null = null): MovMes =>
  ({ id: `t${++n}`, booking_date, amount, concepto, clase, categoria });

describe('calcularFlujoMes', () => {
  const movs = [
    mv('2026-12-01', 2010.48, 'TRANSFERENCIA DE ARRENDAMIENTOS CEGECINCO', 'ingreso'),
    mv('2026-12-01', 43.2, 'BIZUM DE ESTRELLA', 'ingreso'),
    mv('2026-12-01', -250, 'TRANSFERENCIA INMEDIATA A FAVOR DE ESTRELLA alquiler', 'fijo'),
    mv('2026-12-01', -86.41, 'PAGO MOVIL EN MERCADONA', 'gasto', 'Alimentación'),
    mv('2026-12-03', -5.99, 'COMPRA CRUNCHYROLL.COM', 'fijo'),
    mv('2026-12-05', -300, 'TRANSFERENCIA A TRADE REPUBLIC', 'traspaso'),
    mv('2026-12-14', -189.9, 'PAGO MOVIL EN SELVA NEGRA', 'gasto', 'Otros'),
    mv('2026-12-14', -189.9, 'PAGO MOVIL EN SELVA NEGRA', 'duplicado'),
    mv('2026-12-20', -412.33, 'LIQUIDACION DE LAS TARJETAS DE CREDITO', null),
    mv('2026-11-30', -99, 'OTRO MES', 'gasto', 'Otros'),
  ];

  it('suma entradas y salidas del mes, sin duplicados ni otros meses', () => {
    const f = calcularFlujoMes(movs, { hoy });
    expect(f.entradas).toBe(2053.68);
    expect(f.salidas).toBe(944.63);
    expect(f.ahorrado).toBe(300);
    expect(f.balance).toBe(Math.round((2053.68 - f.salidas - 300) * 100) / 100);
  });

  it('reparte por categoría: fijos, la categoría elegida y lo pendiente de revisar', () => {
    const elegida = new Map([[movs[3].id, 'Supermercado']]);
    const f = calcularFlujoMes(movs, { hoy, categoriaPorMovimiento: elegida });
    const por = Object.fromEntries(f.porCategoria.map(c => [c.nombre, c.importe]));
    expect(por['Vivienda']).toBe(250);
    expect(por['Suscripciones']).toBe(5.99);
    expect(por['Supermercado']).toBe(86.41);
    expect(por['Otros']).toBe(189.9);
    expect(por['Por revisar']).toBe(412.33);
    expect(f.porCategoria[0].nombre).toBe('Por revisar');
  });

  it('cuenta cada día lo que sale', () => {
    const f = calcularFlujoMes(movs, { hoy });
    expect(f.porDia).toHaveLength(31);
    expect(f.porDia[0]).toBe(336.41);
    expect(f.porDia[13]).toBe(189.9);
    expect(f.porDia[4]).toBe(0); // el traspaso no es gasto
  });

  it('un traspaso que vuelve a tu cuenta no es una entrada', () => {
    const f = calcularFlujoMes([mv('2026-12-10', 500, 'TRASPASO DESDE TRADE REPUBLIC', 'traspaso')], { hoy });
    expect(f.entradas).toBe(0);
  });
});

describe('categoriaDeFijo', () => {
  it('usa la categoría del gasto fijo con el que casa', () => {
    expect(categoriaDeFijo({ amount: -34.95, concepto: 'AREAFIT MONTEQUINTO' }, [{ name: 'Gimnasio', amount: 34.99, categoria: 'Deporte' }])).toBe('Deporte');
  });
  it('sin categoría: Vivienda para alquiler y piso, Suscripciones para lo demás', () => {
    expect(categoriaDeFijo({ amount: -150, concepto: 'TRANSFERENCIA A FAVOR DE RUBEN' }, [{ name: 'Aportación piso', amount: 150 }])).toBe('Vivienda');
    expect(categoriaDeFijo({ amount: -3.33, concepto: 'BIZUM A DANIEL' }, [{ name: 'Apple Music', amount: 3.33 }])).toBe('Suscripciones');
  });
});
