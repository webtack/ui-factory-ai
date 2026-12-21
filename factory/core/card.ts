import { createHash } from 'node:crypto';
import { z } from 'zod';
import { type ComponentInfo, describeParams } from './registry.ts';

/** Free-text component value that cards used before the component registry; read as `button`. */
const LEGACY_BUTTON = 'Save button';

/** The requirement card a human approves: what the executor is asked to build. */
export const CardSchema = z.object({
  title: z.string().min(1),
  /**
   * Registry key of the component (a folder under `checker/components/`, today only `button`). Omitted means
   * `button`. The legacy free-text value `Save button` of older cards is read as `button`. Whether the key is
   * supported is decided by the controller against the checker's registry, not by this schema.
   */
  component: z
    .string()
    .min(1)
    .transform((value) => (value === LEGACY_BUTTON ? 'button' : value))
    .default('button'),
  /** Concrete, checkable requirements. */
  requirements: z.array(z.string().min(1)).min(1),
  /** Optional free-text notes for the executor. */
  notes: z.string().optional(),
  /**
   * Optional values for the parameters the component declares (for `button`: `text`, `background`, `color`,
   * `size`; colours and sizes are ids from the checker's palette). Shape only here; the controller validates
   * them against the declaration. An omitted parameter takes its declared default. The params are part of the
   * card hash, so a human approves them with the rest of the card.
   */
  params: z.record(z.string(), z.string()).optional(),
});
export type Card = z.infer<typeof CardSchema>;

/** Recursively sorts object keys so that equal cards always serialise identically. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([k, v]) => [k, canonical(v)]),
    );
  }
  return value;
}

/**
 * Version hash of a card: SHA-256 of its canonical JSON. A human approves a hash, not "the card",
 * so any later edit changes the hash and voids the approval.
 *
 * @example
 * hashCard({ title: 'Save', component: 'button', requirements: ['Is a button'] });
 */
export function hashCard(card: Card): string {
  return createHash('sha256').update(JSON.stringify(canonical(card))).digest('hex');
}

/**
 * Validates untrusted card data. The component is only checked for shape and defaulted/mapped here;
 * use the registry (`assertSupportedComponent`) to check that it is supported.
 *
 * @throws {Error} with the list of problems when the data is not a valid card.
 */
export function parseCard(data: unknown): Card {
  const parsed = CardSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`Invalid requirement card: ${parsed.error.issues.map((i) => `${i.path.join('.') || 'card'}: ${i.message}`).join('; ')}`);
  }
  return parsed.data;
}

/**
 * Renders a card as the task text given to the executor. With the component's declaration the effective
 * params (given ones plus defaults) are stated by name and concrete value.
 *
 * @example
 * renderTask(card, button); // "...Parameters:\n- Text: \"Pay\"\n- Background colour: navy (#1d3557)..."
 */
export function renderTask(card: Card, component?: ComponentInfo): string {
  const params = component ? describeParams(card.params, component) : [];
  return [
    `# ${card.title}`,
    '',
    `Component: ${card.component}`,
    '',
    ...(params.length ? ['Parameters (the page must render exactly these):', ...params, ''] : []),
    'Requirements:',
    ...card.requirements.map((r) => `- ${r}`),
    ...(card.notes ? ['', `Notes: ${card.notes}`] : []),
    '',
  ].join('\n');
}
