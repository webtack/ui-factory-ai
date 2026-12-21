import { describe, expect, it } from 'vitest';
import pairs from '../../checker/test/contrast-pairs.json';
import { contrastRatio, MIN_CONTRAST } from './contrast.ts';

describe('contrastRatio', () => {
  it('agrees with the checker on the shared pairs', () => {
    expect(pairs.minRatio).toBe(MIN_CONTRAST);
    for (const { fg, bg, ok } of pairs.pairs) expect(contrastRatio(fg, bg) >= MIN_CONTRAST, `${fg} on ${bg}`).toBe(ok);
  });
  it('is 21 for black on white and 1 for equal colours', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 9);
    expect(contrastRatio('#ffd60a', '#ffd60a')).toBeCloseTo(1, 9);
  });
});
