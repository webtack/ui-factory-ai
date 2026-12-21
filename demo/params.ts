/**
 * The parameters the demo page renders. The build's params input is the Vite env variable
 * `VITE_BUTTON_PARAMS`, a JSON object with concrete values, for example
 * `VITE_BUTTON_PARAMS='{"text":"Pay","background":"#b00020","color":"#ffffff","size":"xl"}' npm run build`.
 * An omitted key (or no input at all) takes the default of the `button` component:
 * text "Зберегти", navy background, white text, size `normal`.
 */
export interface DemoParams {
  text: string;
  /** CSS colour of the enabled button's background. */
  background: string;
  /** CSS colour of the enabled button's text. */
  color: string;
  /** `small` (14px), `normal` (16px) or `xl` (24px). */
  size: 'small' | 'normal' | 'xl';
}

/** The defaults, equal to the defaults the checker declares. */
export const DEFAULT_PARAMS: DemoParams = { text: 'Зберегти', background: '#1d3557', color: '#ffffff', size: 'normal' };

/**
 * Reads the demo params from the raw build input, keeping the default for anything missing or malformed.
 *
 * @example
 * readDemoParams('{"text":"Pay","size":"xl"}'); // { text: 'Pay', background: '#1d3557', color: '#ffffff', size: 'xl' }
 * readDemoParams(undefined);                      // the defaults
 */
export function readDemoParams(raw: string | undefined): DemoParams {
  if (!raw) return DEFAULT_PARAMS;
  try {
    const given = JSON.parse(raw) as Partial<DemoParams>;
    const size = given.size === 'small' || given.size === 'normal' || given.size === 'xl' ? given.size : DEFAULT_PARAMS.size;
    return {
      text: typeof given.text === 'string' && given.text !== '' ? given.text : DEFAULT_PARAMS.text,
      background: typeof given.background === 'string' ? given.background : DEFAULT_PARAMS.background,
      color: typeof given.color === 'string' ? given.color : DEFAULT_PARAMS.color,
      size,
    };
  } catch {
    return DEFAULT_PARAMS;
  }
}
