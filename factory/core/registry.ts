import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** A component the checker supports. */
export interface ComponentInfo {
  /** Registry key, equal to the folder name `checker/components/<id>/`. */
  id: string;
  /** Human-readable name, e.g. "Save button". */
  label: string;
}

/** Thrown when a card names a component the checker does not support, or disagrees with the requested one. */
export class ComponentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ComponentError';
  }
}

/** Allowed shape of a component id (the same rule the checker applies). */
const COMPONENT_ID = /^[a-z][a-z0-9-]*$/;

/**
 * A check definition in `checks.mjs` starts with an `id: '<check-id>'` property. The controller cannot
 * import the module (its dependencies belong to the checker), so "has at least one check" is read from
 * the source; the checker itself is authoritative and refuses a module that exports no checks.
 */
const CHECK_DEFINITION = /\bid:\s*['"`][a-z0-9-]+['"`]/;

/**
 * Applies the support rule to the files of one component folder: a valid `component.json` whose `id` equals
 * the folder name and has a label, and a `checks.mjs` that defines at least one check.
 *
 * @returns the component, or `null` when the folder does not count as supported.
 * @example
 * parseComponent('button', '{"id":"button","label":"Save button"}', "export const CHECKS = [{ id: 'a', title: 't' }];");
 */
export function parseComponent(folder: string, metaJson: string | null, checksSource: string | null): ComponentInfo | null {
  if (!COMPONENT_ID.test(folder) || metaJson === null || checksSource === null) return null;
  let meta: unknown;
  try {
    meta = JSON.parse(metaJson);
  } catch {
    return null;
  }
  const { id, label } = (meta ?? {}) as { id?: unknown; label?: unknown };
  if (id !== folder || typeof label !== 'string' || label.trim() === '') return null;
  return CHECK_DEFINITION.test(checksSource) ? { id, label } : null;
}

/**
 * Lists the supported components from a checker directory (a snapshot's `checker/` or the checker of a
 * checkout), sorted by id.
 *
 * @example
 * listComponentsInDir(snapshotDir); // [{ id: 'button', label: 'Save button' }]
 */
export function listComponentsInDir(checkerDir: string): ComponentInfo[] {
  const root = join(checkerDir, 'components');
  if (!existsSync(root)) return [];
  const read = (file: string): string | null => (existsSync(file) ? readFileSync(file, 'utf8') : null);
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => parseComponent(entry.name, read(join(root, entry.name, 'component.json')), read(join(root, entry.name, 'checks.mjs'))))
    .filter((c): c is ComponentInfo => c !== null)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

/**
 * Lists the supported components of the checker committed at `HEAD`, read through git. It needs neither a
 * snapshot nor a clean working tree, so card creation and the components endpoint work on a dirty tree.
 * The start-time check against the pinned snapshot ({@link listComponentsInDir}) is the authoritative one.
 *
 * @example
 * listComponentsAtHead('/path/to/repo'); // [{ id: 'button', label: 'Save button' }]
 */
export function listComponentsAtHead(repoRoot: string): ComponentInfo[] {
  const git = (args: string[]): string =>
    execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024 });
  const files = git(['ls-tree', '-r', '--name-only', 'HEAD', '--', 'checker/components']).split('\n').filter(Boolean);
  const show = (path: string): string | null => (files.includes(path) ? git(['show', `HEAD:${path}`]) : null);
  const folders = [...new Set(files.map((f) => f.split('/')[2]).filter((f): f is string => Boolean(f)))];
  return folders
    .map((folder) => parseComponent(folder, show(`checker/components/${folder}/component.json`), show(`checker/components/${folder}/checks.mjs`)))
    .filter((c): c is ComponentInfo => c !== null)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

/**
 * Throws a {@link ComponentError} naming the value and the supported ids unless `component` is supported.
 *
 * @example
 * assertSupportedComponent('modal', [{ id: 'button', label: 'Save button' }]);
 * // ComponentError: Unsupported component "modal". Supported components: button.
 */
export function assertSupportedComponent(component: string, supported: ComponentInfo[]): ComponentInfo {
  const found = supported.find((c) => c.id === component);
  if (!found) {
    const ids = supported.map((c) => c.id).join(', ') || 'none';
    throw new ComponentError(`Unsupported component "${component}". Supported components: ${ids}.`);
  }
  return found;
}
