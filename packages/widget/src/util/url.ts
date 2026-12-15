/** Schemes a host-supplied link may use; anything else (javascript:, data:, vbscript:, …) is dropped. */
const SAFE_PROTOCOLS = ['http:', 'https:', 'mailto:'];

/**
 * Return the trimmed URL if its scheme is http:, https: or mailto:, or if it
 * is relative; otherwise `null`. The scheme is classified against a fixed
 * http base, not the document base: a relative URL cannot carry a scheme of
 * its own, so it always passes — also on file://, app:// or capacitor://
 * pages — while an absolute URL exposes its real scheme. Running the real URL
 * parser instead of a regex over the raw string closes the usual bypasses:
 * tab/newline inside the scheme (`java\tscript:`), leading control characters
 * or whitespace, mixed case.
 */
export function safeUrl(input: unknown): string | null {
  if (!input) return null;
  const url = String(input).trim();
  if (!url) return null;
  try {
    return SAFE_PROTOCOLS.includes(new URL(url, 'http://x/').protocol) ? url : null;
  } catch {
    return null;
  }
}
