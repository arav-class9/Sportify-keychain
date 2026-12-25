/**
 * Exact 24-bit RGB hex to 16-bit RGB565 conversion matching Adafruit_ST7789.
 * Ensures the 240x320 HTML5 canvas preview displays the exact quantized color
 * palette produced by the physical ST7789 TFT controller.
 */

export function parseHexColor(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(normalized, 16);
  if (Number.isNaN(num)) {
    return { r: 0, g: 0, b: 0 };
  }
  return {
    r: (num >> 16) & 0xff,
    g: (num >> 8) & 0xff,
    b: num & 0xff,
  };
}

export function hexToRgb565(hex: string): number {
  const { r, g, b } = parseHexColor(hex);
  return ((r & 0xf8) << 8) | ((g & 0xfc) << 3) | (b >> 3);
}

export function hexToRgb565Literal(hex: string): string {
  const value = hexToRgb565(hex);
  return `0x${value.toString(16).toUpperCase().padStart(4, '0')}`;
}

export function quantizeHexToRgb565(hex: string): string {
  const value = hexToRgb565(hex);
  const r5 = (value >> 11) & 0x1f;
  const g6 = (value >> 5) & 0x3f;
  const b5 = value & 0x1f;
  const r = Math.round((r5 * 255) / 31);
  const g = Math.round((g6 * 255) / 63);
  const b = Math.round((b5 * 255) / 31);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
}
