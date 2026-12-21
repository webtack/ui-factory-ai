// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { hashCard, parseCard, renderTask } from './card.ts';
import { buttonComponent } from './testButton.ts';

const base = { title: 'Pay', component: 'button', requirements: ['Is a native button'] };

describe('card params', () => {
  it('leaves the hash of a card without params unchanged and changes it when params change', () => {
    const plain = parseCard(base);
    expect(parseCard({ ...base, params: undefined })).toEqual(plain);
    const navy = parseCard({ ...base, params: { background: 'navy' } });
    const red = parseCard({ ...base, params: { background: 'red' } });
    expect(hashCard(navy)).not.toBe(hashCard(red));
    expect(hashCard(navy)).not.toBe(hashCard(plain));
  });

  it('states the text, both colours and the size by name and value', () => {
    const task = renderTask(parseCard({ ...base, params: { text: 'Pay', background: 'navy', color: 'white', size: 'xl' } }), buttonComponent());
    expect(task).toContain('- Text: "Pay"');
    expect(task).toContain('- Background colour: navy (#1d3557)');
    expect(task).toContain('- Text colour: white (#ffffff)');
    expect(task).toContain('- Size: xl (font size 24px)');
  });

  it('states the defaults for a card without params', () => {
    const task = renderTask(parseCard(base), buttonComponent());
    expect(task).toContain('- Text: "Зберегти"');
    expect(task).toContain('- Background colour: navy (#1d3557)');
    expect(task).toContain('- Size: normal (font size 16px)');
  });

  it('omits the parameter section without a component declaration', () => {
    expect(renderTask(parseCard(base))).not.toContain('Parameters');
  });
});
