import { StrictMode, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '../src/button/Button';
import { readDemoParams } from './params';

/** Ordered params (text, colours, size), read once from the build input; see `demo/params.ts`. */
const params = readDemoParams(import.meta.env.VITE_BUTTON_PARAMS as string | undefined);
const sizeClass = `ui-button--${params.size}`;
const colors = { '--ui-button-bg': params.background, '--ui-button-fg': params.color } as CSSProperties;

/**
 * Demo page served at the root route. Its `data-testid` values are a public
 * contract used by the independent acceptance checker; changing them requires
 * a spec change (see `docs/button.md`). Both buttons show the ordered text and size; the ordered colours
 * apply to the enabled button, the disabled one keeps its disabled look.
 */
function Demo() {
  const [saveCount, setSaveCount] = useState(0);
  const [disabledCount, setDisabledCount] = useState(0);

  return (
    <main>
      <h1>Button demo</h1>

      <section>
        <Button className={sizeClass} style={colors} data-testid="save-button" onClick={() => setSaveCount((n) => n + 1)}>
          {params.text}
        </Button>
        <p>
          Saved: <span data-testid="save-counter">{saveCount}</span>
        </p>
      </section>

      <section>
        <Button
          className={sizeClass}
          style={colors}
          data-testid="save-button-disabled"
          disabled
          onClick={() => setDisabledCount((n) => n + 1)}
        >
          {params.text}
        </Button>
        <p>
          Disabled clicks: <span data-testid="disabled-counter">{disabledCount}</span>
        </p>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Demo />
  </StrictMode>,
);
