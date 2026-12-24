/**
 * Add `css` to the styles of `to`, the document or the widget's shadow root
 * (PLAT-04), CSP-safely (SEC-02): as a constructed stylesheet, which
 * style-src does not restrict in Chromium, Firefox or WebKit; without
 * constructable stylesheets (Chromium < 99, where the array is frozen and
 * push() throws; Firefox < 101; Safari < 16.4) as a <style> carrying
 * `nonce`, or allowed by its sha256 hash, which scripts/build.ts publishes.
 * Returns what it added, for its removal.
 */
export function adoptCss(
  to: Document | ShadowRoot,
  css: string,
  nonce: string,
): CSSStyleSheet | HTMLStyleElement {
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    to.adoptedStyleSheets.push(sheet);
    return sheet;
  } catch {
    const style = document.createElement('style');
    style.nonce = nonce;
    style.textContent = css;
    (to instanceof ShadowRoot ? to : document.head || document.documentElement).appendChild(style);
    return style;
  }
}
