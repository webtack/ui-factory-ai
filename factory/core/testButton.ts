import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type ComponentInfo, parseComponent } from './registry.ts';

/**
 * The real `button` component as the controller reads it (from the checker folder of the working tree).
 * Used by tests only, so they cannot drift from the checker's declaration.
 *
 * @example
 * renderTask(card, buttonComponent());
 */
export function buttonComponent(): ComponentInfo {
  const dir = resolve(import.meta.dirname, '..', '..', 'checker', 'components', 'button');
  const info = parseComponent('button', readFileSync(resolve(dir, 'component.json'), 'utf8'), readFileSync(resolve(dir, 'checks.mjs'), 'utf8'));
  if (!info) throw new Error('The button component is not supported by the checker folder');
  return info;
}
