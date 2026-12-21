import type { ButtonHTMLAttributes } from 'react';
import './button.css';

/** Props of {@link Button}: every native `<button>` attribute is forwarded. */
export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;

/**
 * Accessible button built on the native `<button>` element.
 *
 * Using the native element gives, without extra code: the `button` role,
 * focus through `Tab`, activation by `Enter` and `Space`, and the native
 * `disabled` behaviour (skipped by `Tab`, never fires `onClick`).
 *
 * `type` defaults to `"button"` so the button does not submit a surrounding
 * `<form>` unless the caller passes `type="submit"`.
 *
 * @example
 * ```tsx
 * <Button onClick={() => save()}>Зберегти</Button>
 * <Button disabled>Зберегти</Button>
 * <Button type="submit">Зберегти</Button>
 * ```
 */
export function Button({ type = 'button', className, ...rest }: ButtonProps) {
  const classes = className ? `ui-button ${className}` : 'ui-button';
  return <button type={type} className={classes} {...rest} />;
}
