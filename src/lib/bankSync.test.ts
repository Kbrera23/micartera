import { describe, it, expect, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

import { diasRestantes, tocaSincronizar, haceCuanto, nombreBanco } from './bankSync';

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
