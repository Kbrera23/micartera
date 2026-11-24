import { describe, expect, it } from 'vitest';
import { categoriaPorReglas } from './categoryRules';
import {
  buscarCargosNoEncontrados,
  conceptoContieneNombre,
  esMovimientoDelCargo,
  normalizar,
  type CargoFijo,
  type MovimientoExtracto,
} from './fixedCharges';

const entrenador: CargoFijo = {
  name: 'Entrenador Personal',
  amount: 90,
  frequency: 'monthly',
  next_payment_date: '2026-10-15',
};

const movimiento = (overrides: Partial<MovimientoExtracto>): MovimientoExtracto => ({
  conceptoOriginal: 'COMPRA SUPERMERCADO',
  importe: 20,
  fecha: '2026-10-01',
  esIngreso: false,
  esFijo: false,
  ...overrides,
});

describe('normalización de conceptos y reglas', () => {
  it('ignora tildes, mayúsculas y espacios repetidos', () => {
    expect(normalizar('  Aportación   piso ')).toBe('APORTACION PISO');
    expect(conceptoContieneNombre('Recibo GIMNASIO Sevilla', 'gimnasio')).toBe(true);
    expect(categoriaPorReglas('Pago en Supercór', [{ comercio: 'SUPERCOR', categoria: 'Alimentación' }])).toBe('Alimentación');
  });
});

describe('reconocimiento de un cargo fijo', () => {
  it('no confunde un ingreso con el cargo', () => {
    expect(esMovimientoDelCargo(entrenador, movimiento({
      conceptoOriginal: 'ENTRENADOR PERSONAL',
      importe: 90,
      esIngreso: true,
    }))).toBe(false);
  });

  it('admite otro concepto solo si está marcado como fijo y coincide el importe', () => {
    expect(esMovimientoDelCargo(entrenador, movimiento({ importe: 90, esFijo: true }))).toBe(true);
    expect(esMovimientoDelCargo(entrenador, movimiento({ importe: 80, esFijo: true }))).toBe(false);
    expect(esMovimientoDelCargo(entrenador, movimiento({ importe: 90, esFijo: false }))).toBe(false);
  });
});

describe('cargos mensuales no encontrados', () => {
  const limitesDelExtracto = [
    movimiento({ fecha: '2026-10-01' }),
    movimiento({ fecha: '2026-10-31' }),
  ];

  it('avisa del cargo de 90 € previsto el día 15 si no aparece', () => {
    expect(buscarCargosNoEncontrados([entrenador], limitesDelExtracto)).toEqual([
      { name: 'Entrenador Personal', amount: 90, mes: '2026-10', dia: 15 },
    ]);
  });

  it('retira el aviso al marcar como fijo un movimiento de 90 € con otro concepto', () => {
    expect(buscarCargosNoEncontrados([entrenador], [
      ...limitesDelExtracto,
      movimiento({ conceptoOriginal: 'ADEUDO VARIO', importe: 90, fecha: '2026-10-16', esFijo: true }),
    ])).toEqual([]);
  });
});
