/**
 * WCAG 2.x colour helpers shared by the checks.
 */

/** Minimum contrast ratio of normal text (WCAG 2.x level AA). Used for every size on purpose. */
export const MIN_CONTRAST = 4.5;

/**
 * Parses a CSS colour as the browser reports it (`rgb(r, g, b)` / `rgba(r, g, b, a)`)
 * or as a six-digit hex value.
 *
 * @param {string} css Colour text.
 * @returns {{r: number, g: number, b: number, a: number}|null} Channels 0-255 and alpha 0-1, or `null` when not understood.
 * @example
 * parseColor('rgb(29, 53, 87)'); // { r: 29, g: 53, b: 87, a: 1 }
 * parseColor('#ffffff');         // { r: 255, g: 255, b: 255, a: 1 }
 */
export function parseColor(css) {
  const text = String(css).trim().toLowerCase();
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(text);
  if (hex) return { r: parseInt(hex[1], 16), g: parseInt(hex[2], 16), b: parseInt(hex[3], 16), a: 1 };
  const rgb = /^rgba?\(\s*(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)(?:[ ,/]+(\d*\.?\d+%?))?\s*\)$/.exec(text);
  if (!rgb) return null;
  let a = 1;
  if (rgb[4] !== undefined) a = rgb[4].endsWith('%') ? parseFloat(rgb[4]) / 100 : parseFloat(rgb[4]);
  return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]), a };
}

/**
 * Normalises a colour to the `rgb(r, g, b)` text a browser reports for an opaque colour.
 *
 * @param {string} css Hex or `rgb()` colour.
 * @returns {string|null}
 * @example
 * toRgbString('#1d3557'); // 'rgb(29, 53, 87)'
 */
export function toRgbString(css) {
  const c = parseColor(css);
  return c ? `rgb(${c.r}, ${c.g}, ${c.b})` : null;
}

/**
 * Composites a colour over an opaque backdrop (a translucent colour is judged as rendered).
 *
 * @param {{r: number, g: number, b: number, a: number}} fg
 * @param {{r: number, g: number, b: number}} bg
 * @returns {{r: number, g: number, b: number}}
 */
export function composite(fg, bg) {
  const mix = (f, b) => f * fg.a + b * (1 - fg.a);
  return { r: mix(fg.r, bg.r), g: mix(fg.g, bg.g), b: mix(fg.b, bg.b) };
}

/**
 * WCAG relative luminance: each sRGB channel is linearised, then weighted
 * 0.2126 R + 0.7152 G + 0.0722 B.
 *
 * @param {{r: number, g: number, b: number}} c Channels 0-255.
 * @returns {number} 0 (black) to 1 (white).
 */
export function luminance({ r, g, b }) {
  const lin = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * WCAG contrast ratio `(L1 + 0.05) / (L2 + 0.05)` with L1 the lighter luminance, from 1 to 21.
 * A translucent text colour is composited over the background, a translucent background over white.
 *
 * @param {string} foreground CSS colour of the text.
 * @param {string} background CSS colour of the background.
 * @returns {number} The ratio, or `NaN` when a colour is not understood.
 * @example
 * contrastRatio('#ffffff', '#1d3557') >= MIN_CONTRAST; // true
 * contrastRatio('#ffffff', '#ffd60a');                 // about 1.4: unreadable
 */
export function contrastRatio(foreground, background) {
  const fg = parseColor(foreground);
  const bgRaw = parseColor(background);
  if (!fg || !bgRaw) return NaN;
  const bg = composite(bgRaw, { r: 255, g: 255, b: 255 });
  const l1 = luminance(composite(fg, bg));
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
