/**
 * The sandboxed preview of the built component, shared by the run and the result screens so both isolate it
 * the same way: scripts may run, but there is no `allow-same-origin`, so the page cannot reach the panel.
 *
 * @param url The preview address from `GET /runs/:id/results`.
 * @example
 * <PreviewFrame url={results.previewUrl} />
 */
export function PreviewFrame({ url }: { url: string }) {
  return <iframe title="Component preview" src={url} sandbox="allow-scripts" />;
}
