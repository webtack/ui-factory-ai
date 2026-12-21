import { createHash } from 'node:crypto';
import { z } from 'zod';
import { type ComponentInfo, describeParams } from './registry.ts';

/** Free-text component value that cards used before the component registry; read as `button`. */
const LEGACY_BUTTON = 'Save button';

/**
 * The fields of a card, shared by the input schema and the schema used to read stored cards.
 * A card is a component and its params; everything the checker verifies is code in the checker, so the
 * card carries no title, free-text requirements or notes.
 */
const cardShape = {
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
  /**
   * Optional values for the parameters the component declares (for `button`: `text`, `background`, `color`,
   * `size`; colours and sizes are ids from the checker's palette). Shape only here; the controller validates
   * them against the declaration. An omitted parameter takes its declared default. The params are part of the
   * card hash, so a human approves them with the rest of the card.
   */
  params: z.record(z.string(), z.string()).optional(),
};

/**
 * The requirement card a human approves: a component and its params. Input is strict: a field that is not
 * part of the card (such as the removed `title`, `requirements` and `notes`) is rejected by name, so a
 * client cannot keep sending prose that would be ignored.
 */
export const CardSchema = z.strictObject(cardShape);
export type Card = z.infer<typeof CardSchema>;

/**
 * Schema for cards read from storage: unknown keys (the `title`, `requirements` and `notes` of cards stored
 * before they were removed) are dropped instead of rejected.
 */
const StoredCardSchema = z.object(cardShape);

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
 * hashCard({ component: 'button', params: { text: 'Pay' } });
 */
export function hashCard(card: Card): string {
  return createHash('sha256').update(JSON.stringify(canonical(card))).digest('hex');
}

/**
 * Validates untrusted card data. The component is only checked for shape and defaulted/mapped here;
 * use the registry (`assertSupportedComponent`) to check that it is supported.
 *
 * @throws {Error} with the list of problems when the data is not a valid card; a field that is not part of
 * the card is named in the message.
 * @example
 * parseCard({ component: 'button', params: { text: 'Pay' } });
 * parseCard({ component: 'button', requirements: ['x'] }); // Error: Invalid requirement card: card: Unrecognized key: "requirements"
 */
export function parseCard(data: unknown): Card {
  const parsed = CardSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`Invalid requirement card: ${parsed.error.issues.map((i) => `${i.path.join('.') || 'card'}: ${i.message}`).join('; ')}`);
  }
  return parsed.data;
}

/**
 * Reads a card from storage. Fields that no longer exist (`title`, `requirements`, `notes` of older cards)
 * are ignored. Only the shape is read: the stored card hash is never recomputed from the result, so an old
 * run keeps the hash and approval recorded for the card as it was approved.
 *
 * @example
 * readStoredCard({ title: 'Save', component: 'Save button', requirements: ['r'] }); // { component: 'button' }
 */
export function readStoredCard(data: unknown): Card {
  return StoredCardSchema.parse(data);
}

/**
 * Renders the task text given to the executor: the component, the effective params (given ones plus
 * defaults, by name and concrete value) and the id and title of every check the checker will run. The checker's
 * code stays hidden from the executor; only what is verified is named. There are no prose requirements.
 *
 * @example
 * renderTask(card, button);
 * // "# Button\n\nComponent: button\n\nParameters (the page must render exactly these):\n- Text: \"Pay\"...\n\nChecks that will verify the result:\n- build: The project builds with npm run build..."
 */
export function renderTask(card: Card, component: ComponentInfo): string {
  const params = describeParams(card.params, component);
  return [
    `# ${component.label}`,
    '',
    `Component: ${component.id}`,
    '',
    ...(params.length ? ['Parameters (the page must render exactly these):', ...params, ''] : []),
    'Checks that will verify the result:',
    ...component.checks.map((c) => `- ${c.id}: ${c.title}`),
    '',
  ].join('\n');
}
