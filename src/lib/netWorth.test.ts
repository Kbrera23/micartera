import { describe, it, expect } from 'vitest';
import {
  saldosActuales, fotosAutoPendientes, construirSerie, variacionUltimoMes,
  mesesRecientes, Foto,
} from './netWorth';

const foto = (anio: number, mes: number, banco: string, saldo: number, origen: Foto['origen'] = 'auto'): Foto =>
  ({ anio, mes, banco, saldo, origen });

describe('saldosActuales', () => {
  it('saldo base + transferencias detectadas, como las tarjetas de bancos', () => {
    expect(saldosActuales(
      [{ bank: 'santander', initial_balance: 574.39 }, { bank: 'traderepublic', initial_balance: 9610 }],
      { traderepublic: 500 },
    )).toEqual([
      { banco: 'santander', saldo: 574.39 },
      { banco: 'traderepublic', saldo: 10110 },
    ]);
  });
});

describe('fotosAutoPendientes', () => {
  const actuales = [{ banco: 'santander', saldo: 600 }, { banco: 'traderepublic', saldo: 10000 }];

  it('guarda las cuentas sin foto este mes', () => {
    expect(fotosAutoPendientes(actuales, [])).toEqual(actuales);
  });
  it('no reescribe si el saldo no ha cambiado', () => {
    expect(fotosAutoPendientes(actuales, [
      { banco: 'santander', saldo: 600, origen: 'auto' },
      { banco: 'traderepublic', saldo: 10000, origen: 'auto' },
    ])).toEqual([]);
  });
  it('actualiza una foto automática si el saldo cambió', () => {
    expect(fotosAutoPendientes(actuales, [{ banco: 'santander', saldo: 550, origen: 'auto' }]))
      .toEqual(actuales);
  });
  it('nunca pisa una foto manual', () => {
    expect(fotosAutoPendientes(actuales, [{ banco: 'santander', saldo: 1, origen: 'manual' }]))
      .toEqual([{ banco: 'traderepublic', saldo: 10000 }]);
  });
});

describe('construirSerie', () => {
  it('suma por mes, ordena de antiguo a reciente y guarda el desglose por banco', () => {
    const s = construirSerie([
      foto(2026, 12, 'santander', 600), foto(2026, 12, 'traderepublic', 10000),
      foto(2026, 11, 'santander', 500.5), foto(2026, 11, 'traderepublic', 9610),
    ]);
    expect(s.map(p => [p.clave, p.etiqueta, p.total])).toEqual([
      ['2026-11', 'nov 26', 10110.5],
      ['2026-12', 'dic 26', 10600],
    ]);
    expect(s[1].porBanco).toEqual({ santander: 600, traderepublic: 10000 });
  });
  it('se queda con los últimos N meses', () => {
    const fotos = [1, 2, 3, 4, 5].map(m => foto(2026, m, 'santander', m * 100));
    expect(construirSerie(fotos, 3).map(p => p.clave)).toEqual(['2026-03', '2026-04', '2026-05']);
  });
  it('ignora meses inválidos', () => {
    expect(construirSerie([foto(2026, 13, 'santander', 1)])).toEqual([]);
  });
});

describe('variacionUltimoMes', () => {
  it('null con menos de dos meses', () => {
    expect(variacionUltimoMes(construirSerie([foto(2026, 12, 'santander', 100)]))).toBeNull();
  });
  it('importe y porcentaje respecto al mes anterior', () => {
    const v = variacionUltimoMes(construirSerie([foto(2026, 11, 'santander', 1000), foto(2026, 12, 'santander', 1100)]));
    expect(v).toEqual({ importe: 100, pct: 10 });
  });
  it('sin porcentaje si el mes anterior era 0', () => {
    const v = variacionUltimoMes(construirSerie([foto(2026, 11, 'santander', 0), foto(2026, 12, 'santander', 50)]));
    expect(v).toEqual({ importe: 50, pct: null });
  });
});

describe('mesesRecientes', () => {
  it('cuenta hacia atrás cruzando el año', () => {
    expect(mesesRecientes(new Date(2026, 1, 15), 3)).toEqual([
      { anio: 2026, mes: 2 }, { anio: 2026, mes: 1 }, { anio: 2025, mes: 12 },
    ]);
  });
});

describe('saldosActuales con bancos conectados', () => {
  it('no suma traspasos a un banco conectado (su saldo ya es real)', () => {
    const r = saldosActuales(
      [{ bank: 'lacaixa', initial_balance: 100 }, { bank: 'traderepublic', initial_balance: 9000 }],
      { lacaixa: 50, traderepublic: 300 },
      ['lacaixa'],
    );
    expect(r).toEqual([{ banco: 'lacaixa', saldo: 100 }, { banco: 'traderepublic', saldo: 9300 }]);
  });
});
