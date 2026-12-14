import { describe, it, expect, beforeEach } from 'vitest';
import { recordarDestino, consumirDestino, esRutaInterna } from './volverTrasLogin';

describe('volverTrasLogin', () => {
  beforeEach(() => sessionStorage.clear());

  it('vuelve a la página del banco con sus parámetros, una sola vez', () => {
    recordarDestino('/conectar-banco?code=abc&state=xyz');
    expect(consumirDestino()).toBe('/conectar-banco?code=abc&state=xyz');
    expect(consumirDestino()).toBe('/');
  });

  it('el destino del router tiene prioridad', () => {
    recordarDestino('/informe');
    expect(consumirDestino('/conectar-banco?code=1')).toBe('/conectar-banco?code=1');
  });

  it('solo acepta rutas internas', () => {
    expect(esRutaInterna('https://malo.com')).toBe(false);
    expect(esRutaInterna('//malo.com')).toBe(false);
    expect(esRutaInterna('/auth')).toBe(false);
    recordarDestino('https://malo.com');
    expect(consumirDestino()).toBe('/');
  });
});
