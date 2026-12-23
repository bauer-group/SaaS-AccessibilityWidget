/**
 * The core's own <script>, read while the core runs for the first time
 * (only then is currentScript set), as the loader reads its own (SEC-02):
 * through the Document.prototype getter, as an injected
 * <img name="currentScript"> shadows document.currentScript, and only a
 * real <script>. null for a core run as a module or from a test.
 */
const desc =
  typeof document < 'u' && Object.getOwnPropertyDescriptor(Document.prototype, 'currentScript');
const me: unknown = desc && desc.get && desc.get.call(document);
export const coreScript: HTMLScriptElement | null = me instanceof HTMLScriptElement ? me : null;
