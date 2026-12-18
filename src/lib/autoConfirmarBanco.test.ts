import { describe, it, expect } from 'vitest';
import { gastosParaAutoguardar } from './autoConfirmarBanco';
import { clasificarFilas } from './clasificacion';

describe('gastosParaAutoguardar', () => {
  it('se queda solo con el gasto normal: fuera ingresos, transferencias y fijos', () => {
    const filas = [
      { concepto: 'Pago Movil En Mercadona, Sevilla', importe: -45.2, fecha: '2026-12-10T12:00:00.000Z', origenId: 'tx1' },
      { concepto: 'Nomina Diciembre Empresa SL', importe: 2228.31, fecha: '2026-12-01T12:00:00.000Z', origenId: 'tx2' },
      { concepto: 'Gimnasio Basic Fit', importe: -39.9, fecha: '2026-12-02T12:00:00.000Z', origenId: 'tx3' },
      { concepto: 'Traspaso a Trade Republic', importe: -300, fecha: '2026-12-03T12:00:00.000Z', origenId: 'tx4' },
    ];
    const reglasTransfer = [{ patron_concepto: 'trade republic', banco_destino: 'Trade Republic', etiqueta: 'ahorro', activa: true }];
    const movimientos = clasificarFilas(filas, [], [], ['Gimnasio'], reglasTransfer);
    const resultado = gastosParaAutoguardar(movimientos);
    expect(resultado).toHaveLength(1);
    expect(resultado[0].origenId).toBe('tx1');
  });

  it('da una lista vacía cuando todo son ingresos, transferencias o fijos', () => {
    const filas = [
      { concepto: 'Gimnasio Basic Fit', importe: -39.9, fecha: '2026-12-02T12:00:00.000Z', origenId: 'tx1' },
    ];
    const movimientos = clasificarFilas(filas, [], [], ['Gimnasio'], []);
    expect(gastosParaAutoguardar(movimientos)).toHaveLength(0);
  });
});
