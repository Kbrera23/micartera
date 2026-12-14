import { describe, it, expect } from 'vitest';
import { categorizarGasto } from './bankParsing';

const cat = (c: string) => categorizarGasto(c).categoria;

describe('categorizarGasto con textos del banco (API)', () => {
  it('gasolineras aunque vayan tras "PAGO MOVIL EN"', () => {
    expect(cat('PAGO MOVIL EN E.S. BP AP4 CUA, JEREZ ES, TARJ. :*665417')).toBe('Transporte');
    expect(cat('PAGO MOVIL EN EESS ALCAMPO SE, SEVILLA ES, TARJ. :*324200')).toBe('Transporte');
    expect(cat('PAGO MOVIL EN AREA DE SERVICI, ARCHIDONA ES')).toBe('Transporte');
  });
  it('súper abreviados', () => {
    expect(cat('PAGO MOVIL EN CARREF MONTEQUI, SEVILLA ES')).toBe('Alimentación');
    expect(cat('PAGO MOVIL EN TU SUPER24H, SEVILLA ES')).toBe('Alimentación');
    expect(cat('PAGO MOVIL EN CASH FRESH MONT, DOS HERMANAS ES')).toBe('Alimentación');
    expect(cat('PAGO MOVIL EN BADULAQUE, DOS HERMANAS ES')).toBe('Alimentación');
  });
  it('ocio, viajes y compras', () => {
    expect(cat('PAGO MOVIL EN HELADERIA LA FA, SEVILLA ES')).toBe('Ocio');
    expect(cat('PAGO MOVIL EN ALPHA LOUNGE, DOS HERMANAS ES')).toBe('Ocio');
    expect(cat('PAGO MOVIL EN AEROPUERTO SEVI, SEVILLA ES')).toBe('Viajes');
    expect(cat('PAGO MOVIL EN BAZAR DAYAL, SEVILLA ES')).toBe('Compras');
    expect(cat('COMPRA PAYPAL *PAGO 3 PLAZOS, 918362990')).toBe('Compras');
  });
  it('los Bizum siguen sin categoría automática', () => {
    expect(cat('BIZUM A FAVOR DE JUAN PEREZ CONCEPTO cena')).toBe('Otros');
  });
});
