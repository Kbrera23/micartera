import { describe, it, expect } from 'vitest';
import { categoriaPorReglas } from './categoryRules';

describe('categoriaPorReglas — tildes', () => {
  it('una regla con tilde coincide con el concepto sin tilde y al revés', () => {
    expect(categoriaPorReglas('PAGO MOVIL EN CAFE ACORDE', [{ comercio: 'CAFÉ ACORDE', categoria: 'Ocio' }])).toBe('Ocio');
    expect(categoriaPorReglas('Panadería Lola', [{ comercio: 'PANADERIA LOLA', categoria: 'Alimentación' }])).toBe('Alimentación');
  });
});
