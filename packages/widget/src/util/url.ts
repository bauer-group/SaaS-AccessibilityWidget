/** Schemes a host-supplied link may use; anything else (javascript:, data:, vbscript:, …) is dropped. */
const SAFE_PROTOCOLS = ['http:', 'https:', 'mailto:'];

/** Placeholder base: relative values resolve onto its host, `x`. */
const BASE_HOST = 'x';

/**
 * Return the trimmed URL if it is an absolute http:, https: or mailto: URL,
 * or a relative path, query or fragment; otherwise `null`.
 *
 * The scheme is classified against a fixed http base, not the document base:
 * a relative URL cannot carry a scheme of its own, so it always passes — also
 * on file://, app:// or capacitor:// pages — while an absolute URL exposes its
 * real scheme. Running the real URL parser instead of a regex over the raw
 * string closes the usual bypasses: tab/newline inside the scheme
 * (`java\tscript:`), leading control characters or whitespace, mixed case.
 *
 * A relative value must also stay on the base host. Scheme-relative forms
 * (`//host`, `\\host`, `/\host`, `/\t/host`) look relative but name another
 * host and take the page's scheme: on a file:// page they become
 * `file://host/…` — a remote share on Windows — which is exactly what the
 * scheme check rejects when written out as `file://host/…`. Absolute
 * `https://` URLs to another host remain allowed.
 */
export function safeUrl(input: unknown): string | null {
  if (!input) return null;
  const url = String(input).trim();
  if (!url) return null;
  try {
    const resolved = new URL(url, `http://${BASE_HOST}/`);
    if (!SAFE_PROTOCOLS.includes(resolved.protocol)) return null;
    return resolved.host === BASE_HOST || isAbsolute(url) ? url : null;
  } catch {
    return null;
  }
}

/** True if `url` parses without a base, i.e. it names its own scheme. */
function isAbsolute(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}
