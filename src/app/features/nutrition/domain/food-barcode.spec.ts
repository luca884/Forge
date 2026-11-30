import { GTIN_LENGTHS, gtinCheckDigit, isGtin, normalizeGtin } from './food-barcode';

// Códigos reales, uno de cada largo: el verificador de cada uno cierra con el que trae el envase.
const EAN_8 = '96385074';
const UPC_A = '036000291452';
const EAN_13 = '4006381333931';

describe('food barcode', () => {
  it('accepts the three lengths the packages use', () => {
    expect(GTIN_LENGTHS).toEqual([8, 12, 13]);
    expect([isGtin(EAN_8), isGtin(UPC_A), isGtin(EAN_13)]).toEqual([true, true, true]);
  });

  it('computes the check digit the package carries', () => {
    expect(gtinCheckDigit(EAN_8)).toBe(4);
    expect(gtinCheckDigit(UPC_A)).toBe(2);
    expect(gtinCheckDigit(EAN_13)).toBe(1);
  });

  it('rejects a code whose check digit does not add up', () => {
    expect(isGtin('4006381333932')).toBe(false);
    expect(isGtin('96385075')).toBe(false);
    expect(isGtin('036000291453')).toBe(false);
  });

  it.each([
    ['an empty code', ''],
    ['a blank code', '   '],
    ['a short code', '1234567'],
    ['a long code', '400638133393112'],
    ['a code with letters', '40063813339a1'],
    ['a code written with spaces', '4006 3813 33931'],
    ['a code written with hyphens', '4006-3813-33931'],
    ['a code with a decimal part', '4006381333931.0'],
  ])('rejects %s', (_case, value) => {
    expect(isGtin(value)).toBe(false);
  });

  it('normalizes what the user types without turning the code into a number', () => {
    expect(normalizeGtin('  4006 3813-33931 ')).toBe(EAN_13);
    expect(normalizeGtin(UPC_A)).toBe(UPC_A);
    expect(isGtin(normalizeGtin(' 0360 0029 1452 '))).toBe(true);
  });
});
