import { createHash } from 'node:crypto';
import { z } from 'zod';
import { componentFolder, type ComponentInfo } from './registry.ts';

/** Free-text component value that cards used before the component registry; read as `button`. */
const LEGACY_BUTTON = 'Save button';

/** Longest instruction a card may carry, counted after trimming. */
export const MAX_INSTRUCTION = 2000;

/**
 * The fields of a card, shared by the input schema and the schema used to read stored cards.
 * A card is a component and an optional instruction; everything the checker verifies is code in the checker,
 * so the checker never reads the card.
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
   * Optional free text that tells the executor what is wanted. It is trimmed, a blank value counts as absent,
   * and it is part of the card hash, so a human approves it with the card. No automated check verifies it.
   */
  instruction: z.string().trim().max(MAX_INSTRUCTION).optional(),
};

/** Leaves a blank instruction out of the card, so it serialises and hashes like a card without one. */
function withoutBlankInstruction({ component, instruction }: { component: string; instruction?: string }): Card {
  return instruction ? { component, instruction } : { component };
}

/** A requirement card: the component and, optionally, the instruction for the executor. */
export interface Card {
  component: string;
  instruction?: string;
}

/**
 * The requirement card a human approves: a component and an instruction. Input is strict: a field that is not
 * part of the card (such as the removed `params` or `requirements`) is rejected by name, so a client cannot
 * keep sending values that would be ignored.
 */
export const CardSchema = z.strictObject(cardShape).transform(withoutBlankInstruction);

/**
 * Schema for cards read from storage: unknown keys (the `title`, `requirements`, `notes` and `params` of cards
 * stored before they were removed) are dropped instead of rejected.
 */
const StoredCardSchema = z.object(cardShape).transform(withoutBlankInstruction);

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
 * hashCard({ component: 'button', instruction: 'Label it Pay' });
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
 * parseCard({ component: 'button', instruction: 'Label it Pay' });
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
 * Reads a card from storage. Fields that no longer exist (`title`, `requirements`, `notes`, `params` of older
 * cards) are ignored. Only the shape is read: the stored card hash is never recomputed from the result, so an old
 * run keeps the hash and approval recorded for the card as it was approved.
 *
 * @example
 * readStoredCard({ title: 'Save', component: 'Save button', requirements: ['r'] }); // { component: 'button' }
 */
export function readStoredCard(data: unknown): Card {
  return StoredCardSchema.parse(data);
}

/**
 * Renders the task text given to the executor: the component and its folder (the only place whose changes are
 * kept), the request for its `README.md`, the instruction of the card (unchanged, in its own section, when there
 * is one) and the id and title of every check the checker will run. The checker's code stays hidden from the
 * executor; only what is verified is named.
 *
 * @example
 * renderTask(card, button);
 * // "# Button\n\nComponent: button\n\nThe component is in `src/button/`. ...\n\nInstruction:\n\nLabel it Pay\n\n...Checks that will verify the result:\n- build: ..."
 */
export function renderTask(card: Card, component: ComponentInfo): string {
  const folder = componentFolder(component);
  return [
    `# ${component.label}`,
    '',
    `Component: ${component.id}`,
    '',
    `The component is in \`${folder}/\`. Only changes inside this folder are kept; a change to any other file is discarded before the check.`,
    `Describe the component in \`${folder}/README.md\`: what it is, how to use it with an example, and its states.`,
    '',
    ...(card.instruction ? ['Instruction:', '', card.instruction, '', 'The checks below apply whatever the instruction says.', ''] : []),
    'Checks that will verify the result:',
    ...component.checks.map((c) => `- ${c.id}: ${c.title}`),
    '',
  ].join('\n');
}
