/**
 * Component parameters: declaration, validation and defaults.
 *
 * A component declares its parameters in `component.json` (`params`, `palettes`,
 * `sizes`). The caller (the controller) passes the chosen values as a JSON object
 * with `--params`; the checker never reads a requirement card. Every parameter
 * has a declared default, so the effective params always exist.
 */

/**
 * The parameter declaration of a component, as stored in `component.json`.
 *
 * @typedef {{params?: Record<string, object>, palettes?: Record<string, {id: string, label: string, value: string}[]>, sizes?: {id: string, label: string, fontSize: string}[]}} ParamDeclaration
 */

/**
 * The entries a parameter may choose from (palette colours or sizes), or `null` for free text.
 *
 * @param {ParamDeclaration} decl
 * @param {string} name Parameter name.
 * @returns {{id: string}[]|null}
 */
export function optionsOf(decl, name) {
  const p = decl.params?.[name];
  if (p?.palette) return decl.palettes?.[p.palette] ?? [];
  if (p?.options) return decl[p.options] ?? [];
  return null;
}

/**
 * Validates a params object against a declaration.
 *
 * @param {ParamDeclaration} decl
 * @param {unknown} given Candidate params (a subset of the declared parameters).
 * @returns {string[]} Problems; each names the parameter and the allowed values. Empty when valid.
 * @example
 * validateParams(button, { background: 'hotpink' });
 * // ['background: "hotpink" is not allowed; use one of: white, navy, red, yellow']
 */
export function validateParams(decl, given) {
  if (given === null || typeof given !== 'object' || Array.isArray(given)) return ['params must be a JSON object'];
  const problems = [];
  const declared = decl.params ?? {};
  for (const [name, value] of Object.entries(given)) {
    const p = declared[name];
    if (!p) {
      problems.push(`${name}: unknown parameter; use: ${Object.keys(declared).join(', ') || '(none)'}`);
      continue;
    }
    const options = optionsOf(decl, name);
    if (options) {
      if (!options.some((o) => o.id === value)) {
        problems.push(`${name}: ${JSON.stringify(value)} is not allowed; use one of: ${options.map((o) => o.id).join(', ')}`);
      }
    } else if (typeof value !== 'string' || value.trim().length < (p.minLength ?? 1) || value.length > (p.maxLength ?? Infinity)) {
      problems.push(`${name}: must be text of ${p.minLength ?? 1} to ${p.maxLength ?? 'any number of'} characters`);
    }
  }
  return problems;
}

/**
 * Fills every omitted parameter with its declared default.
 *
 * @param {ParamDeclaration} decl
 * @param {Record<string, string>} [given] Already validated params.
 * @returns {Record<string, string>} The effective params (declared names only).
 * @example
 * effectiveParams(button, { text: 'Pay' }); // { text: 'Pay', background: 'navy', color: 'white', size: 'normal' }
 */
export function effectiveParams(decl, given = {}) {
  return Object.fromEntries(Object.entries(decl.params ?? {}).map(([name, p]) => [name, given[name] ?? p.default]));
}

/**
 * Resolves the effective params to the concrete entries the checks compare with.
 *
 * @param {ParamDeclaration} decl
 * @param {Record<string, string>} values Effective params.
 * @returns {Record<string, object>} For a palette or options parameter the chosen entry
 *   (`{id, label, value}` or `{id, label, fontSize}`); for text `{ value: <text> }`.
 */
export function resolveEntries(decl, values) {
  const out = {};
  for (const name of Object.keys(decl.params ?? {})) {
    const options = optionsOf(decl, name);
    out[name] = options ? options.find((o) => o.id === values[name]) : { value: values[name] };
  }
  return out;
}

/**
 * Parses and validates the `--params` text and returns the effective params.
 *
 * @param {ParamDeclaration} decl
 * @param {string|null} json The `--params` argument, or `null` when absent.
 * @returns {{values: Record<string, string>, entries: Record<string, object>}}
 * @throws {Error} When the text is not valid JSON or does not match the declaration.
 */
export function readParams(decl, json) {
  let given = {};
  if (json !== null && json !== undefined) {
    try {
      given = JSON.parse(json);
    } catch (error) {
      throw new Error(`Invalid --params: not valid JSON (${error.message})`);
    }
    const problems = validateParams(decl, given);
    if (problems.length > 0) throw new Error(`Invalid --params: ${problems.join('; ')}`);
  }
  const values = effectiveParams(decl, given);
  return { values, entries: resolveEntries(decl, values) };
}
