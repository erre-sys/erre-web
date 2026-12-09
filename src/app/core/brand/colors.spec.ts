import { contrastWithWhite, formatContrast, isHexColor, tint } from './colors';

describe('brand colors', () => {
  it('accepts only #rrggbb', () => {
    expect(isHexColor('#0f766e')).toBe(true);
    expect(isHexColor('#0F766E')).toBe(true);
    expect(isHexColor('0f766e')).toBe(false);
    expect(isHexColor('#0f766')).toBe(false);
    expect(isHexColor('#0f766g')).toBe(false);
  });

  it('measures the contrast with white like erre-negocio', () => {
    expect(contrastWithWhite('#ffffff')).toBeCloseTo(1, 2);
    expect(contrastWithWhite('#000000')).toBeCloseTo(21, 2);
    expect(contrastWithWhite('#0f766e')).toBeCloseTo(5.47, 2);
    expect(contrastWithWhite('#14b8a6')).toBeCloseTo(2.49, 2);
    expect(contrastWithWhite('#0a0a0a')).toBeCloseTo(19.8, 1);
  });

  it('shows the contrast with one decimal and a comma', () => {
    expect(formatContrast(2.489)).toBe('2,5');
    expect(formatContrast(21)).toBe('21,0');
  });

  it('mixes a color with white', () => {
    expect(tint('#0f766e', 0)).toBe('#0f766e');
    expect(tint('#0f766e', 1)).toBe('#ffffff');
    expect(tint('#000000', 0.5)).toBe('#808080');
  });
});
