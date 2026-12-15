/** Schemes a host-supplied link may use; anything else (javascript:, data:, vbscript:, …) is dropped. */
const SAFE_PROTOCOLS = ['http:', 'https:', 'mailto:'];

/**
 * Return the trimmed URL if it resolves — against the document base, exactly
 * like the browser resolves the rendered `href` — to an http:, https: or
 * mailto: URL; otherwise `null`. Relative URLs inherit the page's scheme and
 * pass. Running the real URL parser instead of a regex over the raw string
 * closes the usual bypasses: tab/newline inside the scheme (`java\tscript:`),
 * leading control characters or whitespace, mixed case.
 */
export function safeUrl(input: unknown): string | null {
  if (!input) return null;
  const url = String(input).trim();
  if (!url) return null;
  try {
    return SAFE_PROTOCOLS.includes(new URL(url, document.baseURI).protocol) ? url : null;
  } catch {
    return null;
  }
}
