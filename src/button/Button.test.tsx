import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from './Button';

/**
 * The executor's own unit tests. They are shallow by design: jsdom has no real
 * focus order or key-to-click translation, so real keyboard behaviour is
 * verified only by the independent browser checker.
 */
afterEach(cleanup);

describe('Button', () => {
  it('exposes role button with the label as accessible name', () => {
    render(<Button>Зберегти</Button>);
    expect(screen.getByRole('button', { name: 'Зберегти' })).toBeTruthy();
  });

  it('shows its own label when it is given no content', () => {
    render(<Button />);
    expect(screen.getByRole('button', { name: 'Зберегти' })).toBeTruthy();
  });

  it('defaults to type="button" and allows overriding it', () => {
    const { rerender } = render(<Button>Зберегти</Button>);
    expect(screen.getByRole('button').getAttribute('type')).toBe('button');
    rerender(<Button type="submit">Зберегти</Button>);
    expect(screen.getByRole('button').getAttribute('type')).toBe('submit');
  });

  it('calls the handler exactly once per click', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Зберегти</Button>);
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not call the handler when disabled', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Зберегти
      </Button>,
    );
    const button = screen.getByRole('button') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('does not submit a surrounding form by default', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button>Зберегти</Button>
      </form>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
