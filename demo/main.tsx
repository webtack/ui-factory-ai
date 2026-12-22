import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '../src/button/Button';

/** Label of both demo buttons. */
const LABEL = 'Зберегти';

/**
 * Demo page served at the root route. Its `data-testid` values are a public
 * contract used by the independent acceptance checker; changing them requires
 * a spec change (see `docs/button.md`).
 */
function Demo() {
  const [saveCount, setSaveCount] = useState(0);
  const [disabledCount, setDisabledCount] = useState(0);

  return (
    <main>
      <h1>Button demo</h1>

      <section>
        <Button data-testid="save-button" onClick={() => setSaveCount((n) => n + 1)}>
          {LABEL}
        </Button>
        <p>
          Saved: <span data-testid="save-counter">{saveCount}</span>
        </p>
      </section>

      <section>
        <Button
          data-testid="save-button-disabled"
          disabled
          onClick={() => setDisabledCount((n) => n + 1)}
        >
          {LABEL}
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
