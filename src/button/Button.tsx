import type { HTMLAttributes } from 'react';
import './button.css';

/** Props of the seeded-defect {@link Button}. */
export type ButtonProps = HTMLAttributes<HTMLDivElement> & { disabled?: boolean; type?: string };

/**
 * SEEDED DEFECT (demo only, never for production): looks like a button and reacts to the mouse,
 * but is a plain `div`: it has no `button` role, cannot be focused with `Tab` and ignores
 * `Enter` and `Space`. It exists to show that the factory rejects a good-looking but broken result.
 * Without content it shows "Зберегти", like the correct button.
 */
export function Button({ type: _type, disabled, className, onClick, children = 'Зберегти', ...rest }: ButtonProps) {
  const classes = className ? `ui-button ${className}` : 'ui-button';
  return (
    <div className={classes} onClick={disabled ? undefined : onClick} {...rest}>
      {children}
    </div>
  );
}
