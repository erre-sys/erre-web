/**
 * Color math of the brand, the same as erre-negocio (WCAG 2.1): the app writes white text over the
 * brand colors, so each one must reach a contrast of 4.5:1 with white.
 */

/** WCAG AA for normal text. */
export const MIN_CONTRAST = 4.5;

const HEX = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: string): boolean {
  return HEX.test(value);
}

function channels(hex: string): [number, number, number] {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as [
    number,
    number,
    number,
  ];
}

function linear(value: number): number {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

/** From 1 (white on white) to 21 (white on black). */
export function contrastWithWhite(hex: string): number {
  const [red, green, blue] = channels(hex).map(linear);
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return 1.05 / (luminance + 0.05);
}

/** The contrast as people read it: one decimal, with a comma (2,5). */
export function formatContrast(contrast: number): string {
  return contrast.toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/**
 * The color mixed with white, from 0 (the color) to 1 (white): the light tints of the selected menu
 * entry and the hovers. Mixing keeps the hue, where NG-ZORRO's own tints turn dark colors gray.
 */
export function tint(hex: string, white: number): string {
  return (
    '#' +
    channels(hex)
      .map((value) => Math.round(value + (255 - value) * white))
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('')
  );
}
