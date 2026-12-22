/**
 * Syntax highlighting with Shiki, loaded on first use. The JavaScript regex engine is used, so the content
 * security policy needs no WebAssembly permission. The result is tokens, which React renders as text.
 */

/** A piece of a line and its color. */
export interface Token {
  content: string;
  color?: string;
}

const THEME = 'github-dark-default';

/** Language by file extension; anything else stays plain. */
const LANGUAGES: Record<string, 'typescript' | 'tsx' | 'javascript' | 'css' | 'json' | 'markdown'> = {
  ts: 'typescript', tsx: 'tsx', js: 'javascript', mjs: 'javascript', jsx: 'tsx', css: 'css', json: 'json', md: 'markdown',
};

async function create() {
  const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([import('shiki/core'), import('shiki/engine/javascript')]);
  return createHighlighterCore({
    themes: [import('@shikijs/themes/github-dark-default')],
    langs: [
      import('@shikijs/langs/typescript'),
      import('@shikijs/langs/tsx'),
      import('@shikijs/langs/javascript'),
      import('@shikijs/langs/css'),
      import('@shikijs/langs/json'),
      import('@shikijs/langs/markdown'),
    ],
    engine: createJavaScriptRegexEngine(),
  });
}

let highlighter: ReturnType<typeof create> | null = null;

/**
 * The lines of `code` as colored tokens, or `null` when the language of `path` is not known.
 *
 * @example
 * const lines = await highlight('const a = 1;', 'a.ts'); // lines[0][0] is { content: 'const', color: '#…' }
 */
export async function highlight(code: string, path: string): Promise<Token[][] | null> {
  const lang = LANGUAGES[path.slice(path.lastIndexOf('.') + 1)];
  if (!lang) return null;
  highlighter ??= create();
  return (await highlighter).codeToTokens(code, { lang, theme: THEME }).tokens;
}
