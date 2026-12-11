/**
 * Tests de la categorización con conceptos reales del extracto (Fase 2).
 * Ejecutar con:  npm test
 */
import { describe, it, expect } from 'vitest';
import { categorizarGasto, getCategoryMeta } from './bankParsing';

describe('categorizarGasto — conceptos reales del extracto (Fase 2)', () => {
  const cat = (c: string) => categorizarGasto(c).categoria;
  it('farmacias abreviadas', () => {
    expect(cat('Fcia.condequint Dos Hermanas Tarj. :*324200')).toBe('Salud');
  });
  it('estaciones de servicio aunque lleven nombre de súper', () => {
    expect(cat('E.s. Bp Ap4 Cua Jerez Tarj. :*665417')).toBe('Transporte');
    expect(cat('Eess Alcampo Se Sevilla Tarj. :*324200')).toBe('Transporte');
  });
  it('Uber *eats con asterisco es comida', () => {
    expect(cat('Compra Uber *eats Help.uber.com Tarjeta')).toBe('Alimentación');
  });
  it('restauración → Ocio', () => {
    expect(cat('Pizzeria Franve Dos Hermanas')).toBe('Ocio');
    expect(cat('Unagui Sushi Dos Hermanas')).toBe('Ocio');
    expect(cat("Friday's Nervio Sevilla")).toBe('Ocio');
    expect(cat('Retaurante la C Mairena del Aes')).toBe('Ocio');
    expect(cat('Lido Caffe Dos Hermanas')).toBe('Ocio');
  });
  it('ropa y deporte', () => {
    expect(cat('Pull And Bear Sevilla')).toBe('Ropa');
    expect(cat('Lefties Dos Hermanas')).toBe('Ropa');
    expect(cat('Compra Foot Locker Sevilla')).toBe('Ropa');
    expect(cat('96i Sprinter Se Sevilla')).toBe('Ropa');
  });
  it('otros comercios reales', () => {
    expect(cat('Hsn Store.com Albolote')).toBe('Suplementación');
    expect(cat('Ferreteria el B Sevilla')).toBe('Compras');
    expect(cat('El Corte Ingles Sevilla')).toBe('Compras');
    expect(cat('Compra Sp Holafly.com Dublin')).toBe('Viajes');
    expect(cat('Frutas la Nave Dos Hermanas')).toBe('Alimentación');
  });
  it('ignora tildes en el concepto', () => {
    expect(cat('FARMACIA PEÑALVER')).toBe('Salud');
    expect(cat('Ferretería López')).toBe('Compras');
  });
  it('los Bizums no se categorizan por palabras clave', () => {
    const r = categorizarGasto('Bizum Hsn Store Com');
    expect(r.categoria).toBe('Otros');
    expect(r.auto).toBe(false);
    expect(cat('Bizum Favor de Jose Concepto pizza viernes')).toBe('Otros');
  });
  it('Ahorro existe como categoría', () => {
    expect(getCategoryMeta('Ahorro').name).toBe('Ahorro');
  });
});
