/**
 * Component registry of the acceptance checker.
 *
 * A component is supported when `checker/components/<id>/` holds a valid
 * `component.json` (`id` equal to the folder name, a non-empty `label`, a non-empty `source`) and a
 * `checks.mjs` that exports at least one check as `CHECKS`. Every listed check is
 * the default export of `checks/<check id>.mjs` in that folder. The folder layout
 * is the only list; there is no second registry to keep in sync. `source` is the
 * repository path of the component's source file; the controller lists it so the panel can show where the
 * component lives.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Folder that holds one sub-folder per supported component. */
export const COMPONENTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'components');

/** Allowed shape of a component id; also keeps the id from escaping the components folder. */
export const COMPONENT_ID = /^[a-z][a-z0-9-]*$/;

/**
 * Verifies that a listed check is the default export of `checks/<check id>.mjs`, so the file that is shown for a
 * check is the file that performs it.
 *
 * @throws {Error} When the file is missing or its default export is another definition.
 */
async function assertOwnFile(component, dir, check) {
  const name = `checks/${check?.id}.mjs`;
  const file = path.join(dir, name);
  const own = COMPONENT_ID.test(check?.id) && fs.existsSync(file) ? (await import(pathToFileURL(file).href)).default : undefined;
  if (own !== check) {
    throw new Error(`Component "${component}" is unsupported: check "${check?.id}" is not defined in ${name}`);
  }
}

/**
 * Loads one component: its metadata and its checks.
 *
 * @param {string} id Component id, the folder name under `components/`.
 * @param {string} [componentsDir] Folder holding the components (override for tests).
 * @returns {Promise<{id: string, label: string, source: string, checks: import('./helpers.mjs').BrowserCheck[]}>}
 * @throws {Error} When the component is unknown or unsupported (unusable id, missing or
 *   invalid `component.json`, id different from the folder name, no label, no `source`, no checks, a listed check that is not the one in the file named by its id). The runner
 *   maps this to an environment error (exit code 2).
 * @example
 * const { label, checks } = await loadComponent('button');
 */
export async function loadComponent(id, componentsDir = COMPONENTS_DIR) {
  if (!COMPONENT_ID.test(id)) throw new Error(`Unknown component "${id}": not a valid component id`);
  const dir = path.join(componentsDir, id);
  const metaFile = path.join(dir, 'component.json');
  if (!fs.existsSync(metaFile)) throw new Error(`Unknown component "${id}": no ${path.relative(path.dirname(componentsDir), metaFile)}`);

  let meta;
  try {
    meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  } catch (error) {
    throw new Error(`Component "${id}" is unsupported: component.json is not valid JSON (${error.message})`);
  }
  if (meta?.id !== id) throw new Error(`Component "${id}" is unsupported: component.json declares id "${meta?.id}"`);
  if (typeof meta.label !== 'string' || meta.label.trim() === '') {
    throw new Error(`Component "${id}" is unsupported: component.json has no label`);
  }

  if (typeof meta.source !== 'string' || meta.source.trim() === '') {
    throw new Error(`Component "${id}" is unsupported: component.json has no source`);
  }

  const checksFile = path.join(dir, 'checks.mjs');
  if (!fs.existsSync(checksFile)) throw new Error(`Component "${id}" is unsupported: it has no checks.mjs`);
  const { CHECKS } = await import(pathToFileURL(checksFile).href);
  if (!Array.isArray(CHECKS) || CHECKS.length === 0) {
    throw new Error(`Component "${id}" is unsupported: checks.mjs exports no checks`);
  }
  for (const check of CHECKS) await assertOwnFile(id, dir, check);
  return { id, label: meta.label, source: meta.source, checks: CHECKS };
}
