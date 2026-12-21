/**
 * WCAG contrast ratio, used only to warn on the order screen. The checker (`checker/lib/contrast.mjs`)
 * decides; both implementations are pinned to the same pairs in `checker/test/contrast-pairs.json`.
 */

/** Minimum ratio of normal text (WCAG 2.x level AA); the checker uses the same value for every size. */
export const MIN_CONTRAST = 4.5;

/** Relative luminance of a `#rrggbb` colour: linearised sRGB channels weighted 0.2126 / 0.7152 / 0.0722. */
function luminance(hex: string): number {
  const channel = (i: number): number => {
    const s = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

/**
 * Contrast ratio `(L1 + 0.05) / (L2 + 0.05)` of two opaque `#rrggbb` colours, from 1 to 21.
 *
 * @example
 * contrastRatio('#ffffff', '#1d3557') >= MIN_CONTRAST; // true
 * contrastRatio('#ffffff', '#ffd60a');                 // about 1.4
 */
export function contrastRatio(foreground: string, background: string): number {
  const [a, b] = [luminance(foreground), luminance(background)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
