import { describe, it, expect } from 'vitest';
import { clasificarFilas } from '@/lib/clasificacion';
import { accionBanco, necesitaRevision } from '../../supabase/functions/_shared/clasificacion/autoBanco';

const f = (concepto: string, importe: number, origenId: string) => ({ concepto, importe, fecha: '2026-12-10T12:00:00.000Z', origenId });

describe('accionBanco', () => {
  const movs = clasificarFilas(
    [
      f('COMPRA EN MERCADONA, TARJ. :*1234', -48.1, 'a'),
      f('NOMINA DICIEMBRE EMPRESA SL', 2228.31, 'b'),
      f('BIZUM DE PEPE CENA', 20, 'c'),
      f('TRANSFERENCIA A TRADE REPUBLIC AHORRO', -300, 'd'),
      f('RECIBO GIMNASIO FIT', -39.9, 'e'),
      f('LIQUIDACION DE LAS TARJETAS DE CREDITO', -412.33, 'g'),
    ],
    [{ comercio: 'MERCADONA', categoria: 'Alimentación' }],
    [],
    ['Gimnasio'],
    [{ patron_concepto: 'TRADE REPUBLIC', banco_destino: 'revolut', etiqueta: 'ahorro_personal', activa: true } as any],
  );
  const por = (id: string) => accionBanco(movs.find(m => m.origenId === id)!);

  it('un gasto normal se aplica con su categoría', () => {
    expect(por('a')).toMatchObject({ clase: 'gasto', categoria: 'Alimentación' });
  });
  it('la nómina y los Bizums recibidos son ingresos', () => {
    expect(por('b')).toMatchObject({ clase: 'ingreso', tipoIngreso: 'nomina' });
    expect(por('c')).toMatchObject({ clase: 'ingreso', tipoIngreso: 'ingreso' });
  });
  it('un traspaso a tu ahorro no es gasto', () => {
    expect(por('d')?.clase).toBe('traspaso');
  });
  it('un fijo ya contado no se vuelve a restar', () => {
    expect(por('e')?.clase).toBe('fijo');
  });
  it('la liquidación de la tarjeta se queda para revisar', () => {
    expect(por('g')).toBeNull();
    expect(necesitaRevision('Liquidación de las tarjetas de crédito')).toBe(true);
    expect(necesitaRevision('Compra en Mercadona')).toBe(false);
  });
});
