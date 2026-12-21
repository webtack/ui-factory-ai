import { type Card, CardSchema } from './core/card.ts';
import { type ComponentInfo, ComponentError, validateCardParams } from './core/registry.ts';

/** Thrown when the planner's output is not a valid card. The human then edits the card manually. */
export class PlannerError extends Error {
  readonly raw: string;

  constructor(message: string, raw: string) {
    super(message);
    this.name = 'PlannerError';
    this.raw = raw;
  }
}

/** Text generator behind the planner (a model call in production, a fake in tests). */
export type Generate = (prompt: string) => Promise<string>;

/**
 * Builds the planner prompt for a free-text order. The component comes from the registry, so the prompt
 * names its label and its id and never a component the checker does not support.
 *
 * When the component declares parameters, the prompt lists them with their allowed values so the card may
 * contain `params` within the declaration.
 *
 * @example
 * plannerPrompt('A red Pay button', buttonComponent);
 */
export function plannerPrompt(order: string, component: ComponentInfo): string {
  const decl = component.declaration;
  const paramLines = Object.entries(decl.params).map(([name, spec]) => {
    const list = spec.palette ? decl.palettes[spec.palette] : spec.options ? (decl as unknown as Record<string, { id: string }[]>)[spec.options] : null;
    const allowed = list ? `one of ${list.map((o) => o.id).join(', ')}` : `text of ${spec.minLength ?? 1} to ${spec.maxLength ?? 'any number of'} characters`;
    return `  - ${name}: ${allowed} (default ${JSON.stringify(spec.default)})`;
  });
  return [
    `Turn the order below into a requirement card for one UI component (${component.label}).`,
    `Answer with JSON only: {"title": string, "component": "${component.id}", "requirements": string[], "notes"?: string${paramLines.length ? ', "params"?: object' : ''}}.`,
    ...(paramLines.length ? ['"params" may only contain these parameters; leave out one the order does not mention:', ...paramLines] : []),
    'Requirements must be concrete and checkable (keyboard behaviour, disabled state, visible focus, accessible name).',
    '',
    `Order: ${order}`,
  ].join('\n');
}

/** Extracts the first top-level JSON object from model text (it may be wrapped in a code fence). */
function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('no JSON object found');
  return JSON.parse(text.slice(start, end + 1));
}

/**
 * Plans a card draft from a free-text order and validates it with `zod`. The card is only a draft:
 * a human still approves a specific version, and may skip the planner and write the card by hand.
 *
 * @throws {PlannerError} when the output is not valid JSON or does not match the card schema.
 * @example
 * const card = await planCard('A Save button that works with the keyboard', generate, buttonComponent);
 */
export async function planCard(order: string, generate: Generate, component: ComponentInfo): Promise<Card> {
  const raw = await generate(plannerPrompt(order, component));
  let data: unknown;
  try {
    data = extractJson(raw);
  } catch (error) {
    throw new PlannerError(`Planner output is not JSON: ${(error as Error).message}`, raw);
  }
  const parsed = CardSchema.safeParse(data);
  if (!parsed.success) {
    throw new PlannerError(`Planner output is not a valid card: ${parsed.error.issues.map((i) => `${i.path.join('.') || 'card'}: ${i.message}`).join('; ')}`, raw);
  }
  try {
    validateCardParams(parsed.data.params, component);
  } catch (error) {
    if (error instanceof ComponentError) throw new PlannerError(`Planner output is not a valid card: ${error.message}`, raw);
    throw error;
  }
  return parsed.data;
}
