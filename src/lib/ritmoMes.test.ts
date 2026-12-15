import { describe, it, expect } from 'vitest';
import { calcularRitmoMes, fraseRitmo } from './ritmoMes';

const eur = (n: number) => `${n.toFixed(2)} €`;

describe('calcularRitmoMes', () => {
  it('a mitad de mes con la mitad gastada va al ritmo', () => {
    const r = calcularRitmoMes(500, 500, 0, new Date(2026, 10, 15)); // 15 de 30
    expect(r.margen).toBe(1000);
    expect(r.fraccionGastada).toBe(0.5);
    expect(r.desvio).toBe(0);
    expect(r.estado).toBe('bien');
    expect(r.diasRestantes).toBe(16);
    expect(fraseRitmo(r, eur)).toContain('al ritmo');
  });

  it('gastar más deprisa que los días marca «justo»', () => {
    const r = calcularRitmoMes(200, 800, 0, new Date(2026, 11, 10));
    expect(r.estado).toBe('justo');
    expect(r.desvio).toBeGreaterThan(5);
    expect(fraseRitmo(r, eur)).toMatch(/por encima del ritmo/);
  });

  it('los ingresos del mes compensan lo gastado', () => {
    const r = calcularRitmoMes(900, 150, 100, new Date(2026, 11, 20));
    expect(r.gastado).toBe(50);
    expect(r.margen).toBe(950);
  });

  it('pasarse del margen', () => {
    const r = calcularRitmoMes(-40, 1040, 0, new Date(2026, 11, 28));
    expect(r.estado).toBe('pasado');
    expect(r.porDia).toBe(0);
    expect(fraseRitmo(r, eur)).toContain('Te has pasado 40.00 €');
  });

  it('sin margen', () => {
    const r = calcularRitmoMes(0, 0, 0, new Date(2026, 11, 1));
    expect(r.estado).toBe('sin-margen');
  });
});
