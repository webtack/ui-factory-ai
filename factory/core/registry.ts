import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

/** One check the checker runs: its id in the report and the title that states what is verified. */
export interface CheckInfo {
  id: string;
  title: string;
  /** Repository path of the checker file that performs the check. */
  file: string;
}

/** A component the checker supports. */
export interface ComponentInfo {
  /** Registry key, equal to the folder name `checker/components/<id>/`. */
  id: string;
  /** Human-readable name, e.g. "Button". */
  label: string;
  /** Repository path of the component's source file, declared in `component.json`, e.g. `src/button/Button.tsx`. */
  source: string;
  /** Every check a run reports for this component, in report order: `build`, its own checks, the shared ones. */
  checks: CheckInfo[];
}

/** The file of the `build` check: its definition and `runBuild`, which performs it. */
export const BUILD_FILE = 'checker/lib/checks/build.mjs';

/** The module that lists the browser checks every component runs. */
export const SHARED_LIST = 'checker/lib/checks.mjs';

/** Reads a checker file by its repository path (`checker/...`); `null` when it does not exist. */
export type CheckerReader = (path: string) => string | null;

/** Thrown when a card names a component the checker does not support, or disagrees with the requested one. */
export class ComponentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ComponentError';
  }
}

/** Allowed shape of a component id (the same rule the checker applies). */
const COMPONENT_ID = /^[a-z][a-z0-9-]*$/;

/** Every `id: '<check-id>'` property of a check source; the number of these is the number of checks defined. */
const CHECK_ID_PROPERTY = /\bid:\s*['"`][a-z0-9-]+['"`]/g;

/** A default import of a check file, as the list modules are required to write it. */
const CHECK_IMPORT = /^import\s+([A-Za-z_$][\w$]*)\s+from\s+'\.\/checks\/([a-z0-9-]+)\.mjs';/gm;

/** A check definition written the way the checker sources are required to write it: `id: '...', title: '...'`. */
const CHECK_DEFINITION = /\bid:\s*'([a-z0-9-]+)'\s*,\s*title:\s*(?:'((?:[^'\\\n]|\\.)+)'|"((?:[^"\\\n]|\\.)+)")/g;

/**
 * Reads the checks defined in the source of one check file. The controller cannot import checker modules (their
 * dependencies belong to the checker), so ids and titles are read from the source; every definition must spell
 * them as plain string literals. The checker itself stays authoritative: a guard test compares the listed ids
 * with those of a real checker report.
 *
 * @returns the checks in source order, or `null` when a definition cannot be read (an id without a literal
 * title next to it), so that an unreadable check is never silently skipped.
 * @example
 * readChecks("export default { id: 'one', title: 'Does one thing', async run() {} };");
 * // [{ id: 'one', title: 'Does one thing' }]
 */
export function readChecks(source: string): Omit<CheckInfo, 'file'>[] | null {
  const checks = [...source.matchAll(CHECK_DEFINITION)].map((m) => ({ id: m[1], title: (m[2] ?? m[3]).trim() }));
  const defined = source.match(CHECK_ID_PROPERTY)?.length ?? 0;
  return checks.length === defined && checks.every((c) => c.title !== '') ? checks : null;
}

/**
 * The check defined in one check file, or `null` unless the file exists and defines exactly the check its name says.
 */
function readCheckFile(path: string, read: CheckerReader): CheckInfo | null {
  const source = read(path);
  const checks = source === null ? null : readChecks(source);
  if (checks?.length !== 1 || !path.endsWith(`/${checks[0].id}.mjs`)) return null;
  return { ...checks[0], file: path };
}

/**
 * Follows a list module: the array `arrayName` names the default imports of the check files next to it, and its
 * order is the report order.
 *
 * @returns the listed checks, or `null` when the array is missing, holds anything but imported names, or names a
 * file that cannot be read as its check, so that the list is never silently shortened.
 */
function readList(listPath: string, arrayName: string, read: CheckerReader): CheckInfo[] | null {
  const source = read(listPath);
  const array = source?.match(new RegExp(`^export const ${arrayName} = \\[([^\\]]*)\\];`, 'm'));
  if (!source || !array) return null;
  const imports = new Map([...source.matchAll(CHECK_IMPORT)].map((m) => [m[1], `${posix.dirname(listPath)}/checks/${m[2]}.mjs`]));
  const names = array[1].replace(/\/\/.*$/gm, '').split(',').map((n) => n.trim()).filter(Boolean);
  const checks = names.map((name) => {
    const path = imports.get(name);
    return path ? readCheckFile(path, read) : null;
  });
  return checks.every((c): c is CheckInfo => c !== null) ? checks : null;
}

/**
 * Applies the support rule to one component folder: a valid `component.json` whose `id` equals the folder name
 * and has a label and a `source` path, and a `checks.mjs` whose `CHECKS` lists at least one readable check file.
 * The checks of the component are combined with the shared ones (`build` first, the shared browser checks last).
 *
 * @param read Reads the checker files by repository path.
 * @returns the component, or `null` when the folder does not count as supported (including when a listed check
 * or a shared one cannot be read).
 * @example
 * parseComponent('button', (path) => readFileSync(join(repoRoot, path), 'utf8'));
 * // { id: 'button', ..., checks: [{ id: 'build', ... }, { id: 'focus-reachable', ... }, ...] }
 */
export function parseComponent(folder: string, read: CheckerReader): ComponentInfo | null {
  if (!COMPONENT_ID.test(folder)) return null;
  const dir = `checker/components/${folder}`;
  const metaJson = read(`${dir}/component.json`);
  if (metaJson === null) return null;
  let meta: unknown;
  try {
    meta = JSON.parse(metaJson);
  } catch {
    return null;
  }
  const { id, label, source } = (meta ?? {}) as { id?: unknown; label?: unknown; source?: unknown };
  if (id !== folder || typeof label !== 'string' || label.trim() === '') return null;
  if (typeof source !== 'string' || source.trim() === '') return null;
  const build = readCheckFile(BUILD_FILE, read);
  const own = readList(`${dir}/checks.mjs`, 'CHECKS', read);
  const shared = readList(SHARED_LIST, 'SHARED_BROWSER_CHECKS', read);
  if (!build || !own || own.length === 0 || !shared) return null;
  return { id, label, source, checks: [build, ...own, ...shared] };
}

/**
 * Lists the supported components from a checker directory (a snapshot's `checker/` or the checker of a
 * checkout), sorted by id.
 *
 * @example
 * listComponentsInDir(snapshotDir); // [{ id: 'button', label: 'Button', source: 'src/button/Button.tsx', checks: [...] }]
 */
export function listComponentsInDir(checkerDir: string): ComponentInfo[] {
  const root = join(checkerDir, 'components');
  if (!existsSync(root)) return [];
  const read: CheckerReader = (path) => {
    const file = join(checkerDir, posix.relative('checker', path));
    return existsSync(file) ? readFileSync(file, 'utf8') : null;
  };
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => parseComponent(entry.name, read))
    .filter((c): c is ComponentInfo => c !== null)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

/**
 * Lists the supported components of the checker committed at `HEAD`, read through git. It needs neither a
 * snapshot nor a clean working tree, so card creation and the components endpoint work on a dirty tree.
 * The start-time check against the pinned snapshot ({@link listComponentsInDir}) is the authoritative one.
 *
 * @example
 * listComponentsAtHead('/path/to/repo'); // [{ id: 'button', label: 'Button', source: 'src/button/Button.tsx', checks: [...] }]
 */
export function listComponentsAtHead(repoRoot: string): ComponentInfo[] {
  const git = (args: string[]): string =>
    execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024 });
  const files = git(['ls-tree', '-r', '--name-only', 'HEAD', '--', 'checker/components', 'checker/lib']).split('\n').filter(Boolean);
  const show: CheckerReader = (path) => (files.includes(path) ? git(['show', `HEAD:${path}`]) : null);
  const folders = [...new Set(files.filter((f) => f.startsWith('checker/components/')).map((f) => f.split('/')[2]).filter((f): f is string => Boolean(f)))];
  return folders
    .map((folder) => parseComponent(folder, show))
    .filter((c): c is ComponentInfo => c !== null)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

/**
 * The folder that holds the component: the directory of its declared `source`. It is what the executor may
 * change and what a passed run delivers.
 *
 * @throws {ComponentError} when `source` does not lie in a folder of its own inside the repository.
 * @example
 * componentFolder(button); // 'src/button'
 */
export function componentFolder(component: Pick<ComponentInfo, 'id' | 'source'>): string {
  const folder = posix.dirname(posix.normalize(component.source));
  if (folder === '.' || folder === '..' || folder.startsWith('../') || folder.startsWith('/')) {
    throw new ComponentError(`Component "${component.id}" declares "${component.source}", which is not inside a component folder.`);
  }
  return folder;
}

/**
 * Throws a {@link ComponentError} naming the value and the supported ids unless `component` is supported.
 *
 * @example
 * assertSupportedComponent('modal', listComponentsAtHead(repo));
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
