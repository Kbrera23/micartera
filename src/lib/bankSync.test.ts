import { describe, it, expect, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

import { diasRestantes, tocaSincronizar, haceCuanto, nombreBanco, agruparPorMes, etiquetaMes } from './bankSync';

const ahora = new Date('2026-12-14T12:00:00Z');

describe('bankSync helpers', () => {
  it('diasRestantes', () => {
    expect(diasRestantes(null, ahora)).toBeNull();
    expect(diasRestantes('2026-12-20T12:00:00Z', ahora)).toBe(6);
    expect(diasRestantes('2026-12-13T12:00:00Z', ahora)).toBe(-1);
  });

  it('tocaSincronizar: nunca o hace más de 6 h', () => {
    expect(tocaSincronizar(null, 6, ahora)).toBe(true);
    expect(tocaSincronizar('2026-12-14T09:00:00Z', 6, ahora)).toBe(false);
    expect(tocaSincronizar('2026-12-14T05:00:00Z', 6, ahora)).toBe(true);
  });

  it('haceCuanto', () => {
    expect(haceCuanto(null, ahora)).toBe('nunca');
    expect(haceCuanto('2026-12-14T11:59:40Z', ahora)).toBe('ahora mismo');
    expect(haceCuanto('2026-12-14T11:30:00Z', ahora)).toBe('hace 30 min');
    expect(haceCuanto('2026-12-14T09:00:00Z', ahora)).toBe('hace 3 h');
    expect(haceCuanto('2026-12-13T12:00:00Z', ahora)).toBe('hace 1 día');
  });

  it('nombreBanco', () => {
    expect(nombreBanco('lacaixa')).toBe('CaixaBank');
    expect(nombreBanco('otro')).toBe('otro');
  });
});

describe('revisión mes a mes', () => {
  it('agrupa por mes, del más antiguo al más reciente', () => {
    const g = agruparPorMes([
      { fecha: '2026-03-02T12:00:00.000Z', id: 1 },
      { fecha: '2026-01-15T12:00:00.000Z', id: 2 },
      { fecha: '2026-03-20T12:00:00.000Z', id: 3 },
    ]);
    expect(g.map(x => x.mes)).toEqual(['2026-01', '2026-03']);
    expect(g[1].filas.map(f => f.id)).toEqual([1, 3]);
  });
  it('etiquetaMes', () => {
    expect(etiquetaMes('2026-01')).toBe('Enero 2026');
    expect(etiquetaMes('2026-12')).toBe('Diciembre 2026');
  });
});
