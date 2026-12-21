import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** One parameter a component declares in `component.json`. */
export interface ParamSpec {
  /** Free `text`, a colour from a `palette`, or one of a list of `options`. */
  type: 'text' | 'palette' | 'options';
  label?: string;
  /** Name of the entry list under `palettes` (type `palette`). */
  palette?: string;
  /** Name of the entry list on the declaration, e.g. `sizes` (type `options`). */
  options?: string;
  minLength?: number;
  maxLength?: number;
  /** Value used when a card omits the parameter. */
  default: string;
}

/** An entry of a palette or of an options list: a colour (`value`) or a size (`fontSize`). */
export interface ParamOption {
  id: string;
  label: string;
  value?: string;
  fontSize?: string;
}

/** The parameter declaration of a component; empty `params` means it has none. The checker owns it. */
export interface ParamDeclaration {
  params: Record<string, ParamSpec>;
  palettes: Record<string, ParamOption[]>;
  sizes: ParamOption[];
}

/** One check the checker runs: its id in the report and the title that states what is verified. */
export interface CheckInfo {
  id: string;
  title: string;
}

/** A component the checker supports. */
export interface ComponentInfo {
  /** Registry key, equal to the folder name `checker/components/<id>/`. */
  id: string;
  /** Human-readable name, e.g. "Button". */
  label: string;
  /** Repository path of the component's source file, declared in `component.json`, e.g. `src/button/Button.tsx`. */
  source: string;
  /** The parameters the component declares, with defaults, palettes and sizes. */
  declaration: ParamDeclaration;
  /** Every check a run reports for this component, in report order: `build`, its own checks, the shared ones. */
  checks: CheckInfo[];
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

/** Every `id: '<check-id>'` property of a check source; the number of these is the number of checks defined. */
const CHECK_ID_PROPERTY = /\bid:\s*['"`][a-z0-9-]+['"`]/g;

/** A check definition written the way the checker sources are required to write it: `id: '...', title: '...'`. */
const CHECK_DEFINITION = /\bid:\s*'([a-z0-9-]+)'\s*,\s*title:\s*(?:'((?:[^'\\\n]|\\.)+)'|"((?:[^"\\\n]|\\.)+)")/g;

/**
 * Reads the checks defined in the source of a checker module (`checks.mjs` of a component or
 * `checker/lib/checks.mjs`). The controller cannot import the module (its dependencies belong to the
 * checker), so the list is read from the source; every definition must spell its id and title as plain
 * string literals. The checker itself stays authoritative: a guard test compares this list with the ids of
 * a real checker report.
 *
 * @returns the checks in source order, or `null` when a definition cannot be read (an id without a literal
 * title next to it), so that an unreadable check never silently shortens the list.
 * @example
 * readChecks("export const CHECKS = [{ id: 'one', title: 'Does one thing', async run() {} }];");
 * // [{ id: 'one', title: 'Does one thing' }]
 */
export function readChecks(source: string): CheckInfo[] | null {
  const checks = [...source.matchAll(CHECK_DEFINITION)].map((m) => ({ id: m[1], title: (m[2] ?? m[3]).trim() }));
  const defined = source.match(CHECK_ID_PROPERTY)?.length ?? 0;
  return checks.length === defined && checks.every((c) => c.title !== '') ? checks : null;
}

/**
 * Applies the support rule to the files of one component folder: a valid `component.json` whose `id` equals
 * the folder name and has a label and a `source` path, and a `checks.mjs` that defines at least one readable check. The checks
 * of the component are combined with the shared ones (`build` first, the shared browser checks last).
 *
 * @param sharedSource Source of `checker/lib/checks.mjs`, where `build` and the shared checks are defined.
 * @returns the component, or `null` when the folder does not count as supported (including when a check
 * definition cannot be read).
 * @example
 * parseComponent('button', '{"id":"button","label":"Button","source":"src/button/Button.tsx"}', "export const CHECKS = [{ id: 'a', title: 'A' }];", sharedSource);
 * // { id: 'button', ..., checks: [{ id: 'build', ... }, { id: 'a', title: 'A' }, { id: 'a11y-scan', ... }] }
 */
export function parseComponent(folder: string, metaJson: string | null, checksSource: string | null, sharedSource: string | null): ComponentInfo | null {
  if (!COMPONENT_ID.test(folder) || metaJson === null || checksSource === null || sharedSource === null) return null;
  let meta: unknown;
  try {
    meta = JSON.parse(metaJson);
  } catch {
    return null;
  }
  const { id, label, source, params, palettes, sizes } = (meta ?? {}) as { id?: unknown; label?: unknown; source?: unknown; params?: unknown; palettes?: unknown; sizes?: unknown };
  if (id !== folder || typeof label !== 'string' || label.trim() === '') return null;
  if (typeof source !== 'string' || source.trim() === '') return null;
  const declaration: ParamDeclaration = {
    params: (params && typeof params === 'object' ? params : {}) as ParamDeclaration['params'],
    palettes: (palettes && typeof palettes === 'object' ? palettes : {}) as ParamDeclaration['palettes'],
    sizes: Array.isArray(sizes) ? (sizes as ParamOption[]) : [],
  };
  const own = readChecks(checksSource);
  const shared = readChecks(sharedSource);
  if (!own || own.length === 0 || !shared) return null;
  const build = shared.filter((c) => c.id === 'build');
  if (build.length !== 1) return null;
  return { id, label, source, declaration, checks: [...build, ...own, ...shared.filter((c) => c.id !== 'build')] };
}

/**
 * Lists the supported components from a checker directory (a snapshot's `checker/` or the checker of a
 * checkout), sorted by id.
 *
 * @example
 * listComponentsInDir(snapshotDir); // [{ id: 'button', label: 'Button', source: 'src/button/Button.tsx', declaration: {...}, checks: [...] }]
 */
export function listComponentsInDir(checkerDir: string): ComponentInfo[] {
  const root = join(checkerDir, 'components');
  if (!existsSync(root)) return [];
  const read = (file: string): string | null => (existsSync(file) ? readFileSync(file, 'utf8') : null);
  const shared = read(join(checkerDir, 'lib', 'checks.mjs'));
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => parseComponent(entry.name, read(join(root, entry.name, 'component.json')), read(join(root, entry.name, 'checks.mjs')), shared))
    .filter((c): c is ComponentInfo => c !== null)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

/**
 * Lists the supported components of the checker committed at `HEAD`, read through git. It needs neither a
 * snapshot nor a clean working tree, so card creation and the components endpoint work on a dirty tree.
 * The start-time check against the pinned snapshot ({@link listComponentsInDir}) is the authoritative one.
 *
 * @example
 * listComponentsAtHead('/path/to/repo'); // [{ id: 'button', label: 'Button', source: 'src/button/Button.tsx', declaration: {...}, checks: [...] }]
 */
export function listComponentsAtHead(repoRoot: string): ComponentInfo[] {
  const git = (args: string[]): string =>
    execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024 });
  const files = git(['ls-tree', '-r', '--name-only', 'HEAD', '--', 'checker/components', 'checker/lib/checks.mjs']).split('\n').filter(Boolean);
  const show = (path: string): string | null => (files.includes(path) ? git(['show', `HEAD:${path}`]) : null);
  const shared = show('checker/lib/checks.mjs');
  const folders = [...new Set(files.filter((f) => f.startsWith('checker/components/')).map((f) => f.split('/')[2]).filter((f): f is string => Boolean(f)))];
  return folders
    .map((folder) => parseComponent(folder, show(`checker/components/${folder}/component.json`), show(`checker/components/${folder}/checks.mjs`), shared))
    .filter((c): c is ComponentInfo => c !== null)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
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

/** The entries a parameter chooses from (palette colours or sizes), or `null` for free text. */
function optionsOf(decl: ParamDeclaration, name: string): ParamOption[] | null {
  const spec = decl.params[name];
  if (spec?.palette) return decl.palettes[spec.palette] ?? [];
  if (spec?.options) return (decl as unknown as Record<string, ParamOption[]>)[spec.options] ?? [];
  return null;
}

/**
 * Validates the `params` of a card against what its component declares. A missing `params`, or a missing
 * parameter, is valid (the default applies).
 *
 * @throws {ComponentError} naming the parameter, the offending value and the allowed values.
 * @example
 * validateCardParams({ background: 'hotpink' }, button);
 * // ComponentError: Invalid params: background: "hotpink" is not allowed; use one of: white, navy, red, yellow
 */
export function validateCardParams(params: Record<string, string> | undefined, component: ComponentInfo): void {
  const problems: string[] = [];
  for (const [name, value] of Object.entries(params ?? {})) {
    const spec = component.declaration.params[name];
    if (!spec) {
      problems.push(`${name}: unknown parameter; ${Object.keys(component.declaration.params).length ? `use: ${Object.keys(component.declaration.params).join(', ')}` : `component "${component.id}" has no parameters`}`);
      continue;
    }
    const options = optionsOf(component.declaration, name);
    if (options) {
      if (!options.some((o) => o.id === value)) problems.push(`${name}: ${JSON.stringify(value)} is not allowed; use one of: ${options.map((o) => o.id).join(', ')}`);
    } else if (typeof value !== 'string' || value.trim().length < (spec.minLength ?? 1) || value.length > (spec.maxLength ?? Infinity)) {
      problems.push(`${name}: must be text of ${spec.minLength ?? 1} to ${spec.maxLength ?? 'any number of'} characters`);
    }
  }
  if (problems.length) throw new ComponentError(`Invalid params: ${problems.join('; ')}`);
}

/**
 * The effective params of a card: the given ones plus the declared default for each omitted parameter.
 *
 * @example
 * effectiveParams(undefined, button); // { text: 'Зберегти', background: 'navy', color: 'white', size: 'normal' }
 */
export function effectiveParams(params: Record<string, string> | undefined, component: ComponentInfo): Record<string, string> {
  return Object.fromEntries(Object.entries(component.declaration.params).map(([name, spec]) => [name, params?.[name] ?? spec.default]));
}

/**
 * Describes the effective params for the task text: palette colours and sizes by name and concrete value.
 *
 * @returns one line per parameter, empty when the component declares none.
 * @example
 * describeParams({ size: 'xl' }, button); // [..., '- Size: xl (font size 24px)']
 */
export function describeParams(params: Record<string, string> | undefined, component: ComponentInfo): string[] {
  const effective = effectiveParams(params, component);
  return Object.entries(effective).map(([name, value]) => {
    const label = component.declaration.params[name].label ?? name;
    const entry = optionsOf(component.declaration, name)?.find((o) => o.id === value);
    if (!entry) return `- ${label}: ${JSON.stringify(value)}`;
    return `- ${label}: ${entry.id}${entry.value ? ` (${entry.value})` : ''}${entry.fontSize ? ` (font size ${entry.fontSize})` : ''}`;
  });
}

/**
 * The effective params of a card resolved to the concrete values the demo page takes: a palette id becomes
 * its CSS colour, an option id (a size) stays its id, free text stays as it is. A component without
 * parameters gives `{}`.
 *
 * @example
 * resolveDemoParams({ background: 'red', size: 'small' }, button);
 * // { text: 'Зберегти', background: '#b00020', color: '#ffffff', size: 'small' }
 */
export function resolveDemoParams(params: Record<string, string> | undefined, component: ComponentInfo): Record<string, string> {
  const effective = effectiveParams(params, component);
  return Object.fromEntries(
    Object.entries(effective).map(([name, value]) => {
      const spec = component.declaration.params[name];
      const entry = spec.palette ? optionsOf(component.declaration, name)?.find((o) => o.id === value) : undefined;
      return [name, entry?.value ?? value];
    }),
  );
}
