import { type Card, CardSchema } from './core/card.ts';
import type { ComponentInfo } from './core/registry.ts';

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
 * @example
 * plannerPrompt('A Save button', { id: 'button', label: 'Save button' });
 */
export function plannerPrompt(order: string, component: ComponentInfo): string {
  return [
    `Turn the order below into a requirement card for one UI component (${component.label}).`,
    `Answer with JSON only: {"title": string, "component": "${component.id}", "requirements": string[], "notes"?: string}.`,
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
 * const card = await planCard('A Save button that works with the keyboard', generate, { id: 'button', label: 'Save button' });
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
  return parsed.data;
}
