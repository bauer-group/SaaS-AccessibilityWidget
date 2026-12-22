# Single-page apps

<a id="english"></a>

> The widget in single-page apps and behind client-side routers — React, Vue, Next.js, Nuxt, Astro, Turbo, htmx — without any framework package: load it once, keep it across navigations, remove it where it does not belong.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

Ready-made wrappers for React, Vue, Angular, Svelte, Next.js, Nuxt and Astro live in the separate [integrations repository](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations). This page shows what they build on: the loader tag and the [runtime API](./configuration.md#runtime-api), with no framework dependency.

## In short

1. **Load the loader once per page load**, from the HTML document or the root layout, not from a component that mounts per route. It is a classic script, not a module.
2. **Navigation needs nothing.** Routers that re-render the framework's own tree (React Router, Vue Router, Next.js, Nuxt) leave the widget alone: the frameworks do not remove nodes they did not create. When a router replaces or empties `<body>` itself (Turbo Drive, htmx `hx-boost`, Astro view transitions), the widget puts back its button, an open panel, the reading aids and the visitor's settings on `<html>` in the next animation frame. Focus that was inside the panel goes with the old `<body>`.
3. **Removing it is optional.** `AccessibilityWidget.destroy()` takes the widget off the page, `AccessibilityWidget.mount()` brings it back; the visitor's stored settings stay. What `destroy()` removes: [package README](../packages/widget/README.md#runtime-api).
4. **Configuration:** set `window.AccessibilityWidgetConfig` before the loader runs. The loader reads it once: keep `storageKey`, the asset paths and the button options the same on every route. The panel reads it again each time it opens, so its options (`statementUrl`, `disclaimer`, `disabledFeatures`, …) can change per route.
5. **Several tabs:** a setting changed in one tab applies in the others at once and fires `stateChange` there. Nothing to set up.
6. **Events:** `AccessibilityWidget.on()` returns a function that unsubscribes; call it when your component unmounts. Subscriptions outlive `destroy()`.

## Load it once

The examples use the floating `v1` alias. To pin an immutable version with Subresource Integrity, take the tag from [usage.md](./usage.md) instead.

### Vite, Create React App, Vue CLI and other client-only apps

Put the tags into `index.html`, as on any page:

```html
<script>
  window.AccessibilityWidgetConfig = { statementUrl: '/accessibility' };
</script>
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js"
  defer
></script>
```

### Next.js (App Router)

In the root layout, which stays in place across navigations; `next/script` runs these scripts once per document load:

```tsx
// app/layout.tsx
import Script from 'next/script';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Script id="aw-config" strategy="beforeInteractive">
          {`window.AccessibilityWidgetConfig = { statementUrl: '/accessibility' };`}
        </Script>
        <Script src="https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js" />
      </body>
    </html>
  );
}
```

The loader then runs after hydration (`afterInteractive`, the default). If you add the optional [prepaint script](./usage.md#3-settings-before-first-paint-optional-prepaint-script) with `beforeInteractive`, it sets the visitor's settings as attributes on `<html>` before React hydrates, and React may report a hydration mismatch for `<html>` in development; `suppressHydrationWarning` on `<html>` silences it, as with theme scripts.

### Nuxt

In `nuxt.config.ts`: Nuxt renders `app.head` into every page and keeps it across client-side navigation.

```ts
export default defineNuxtConfig({
  app: {
    head: {
      script: [
        { innerHTML: "window.AccessibilityWidgetConfig = { statementUrl: '/accessibility' };" },
        {
          src: 'https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js',
          defer: true,
        },
      ],
    },
  },
});
```

### Astro

In the layout's `<head>`, as inline scripts so Astro leaves them as written:

```astro
---
// src/layouts/Layout.astro
import { ClientRouter } from 'astro:transitions';
---

<html lang="en">
  <head>
    <ClientRouter />
    <script is:inline>
      window.AccessibilityWidgetConfig = { statementUrl: '/accessibility' };
    </script>
    <script
      is:inline
      src="https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js"
      defer></script>
  </head>
  <body><slot /></body>
</html>
```

With the `<ClientRouter />`, Astro does not run a script again that it has run before. Each navigation replaces `<body>`, every attribute of `<html>` and the `<head>` elements the next page lacks; the widget restores its part of all three.

### Turbo, htmx

Put the tags into `<head>`. Turbo Drive replaces `<body>` on each visit and htmx's `hx-boost` swaps its children; the widget comes back by itself. A loader tag inside `<body>` runs again on each visit, which does no harm: a second loader only asks the first one to `mount()`.

## Load it from code

When you cannot edit the HTML, or want the widget on some views only, load it from your code. This helper has no dependency; it loads the loader once and returns the API. Set the configuration before the first call. To pin a version, also set `script.integrity` and `script.crossOrigin = 'anonymous'`; with a Content Security Policy, give the script your nonce (`script.nonce = …`), see [csp.md](./csp.md).

```js
// accessibility-widget.js
const SRC =
  'https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js';
let loading;

/**
 * The API the loader set. An element with id="AccessibilityWidget" shows up
 * as window.AccessibilityWidget too, but its mount is never a function. So
 * does a frame of that name; from another origin, reading its mount throws.
 */
function runningWidget() {
  try {
    const widget = window.AccessibilityWidget;
    return typeof widget?.mount === 'function' ? widget : undefined;
  } catch {
    return undefined; // the global the loader sets hides the frame
  }
}

/** Load the widget once; mount it again if it was destroyed. */
export function loadAccessibilityWidget() {
  const running = runningWidget();
  loading ||= running
    ? Promise.resolve(running)
    : new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = SRC;
        script.onload = () => {
          const widget = runningWidget();
          if (widget) resolve(widget);
          else reject(new Error(`${SRC} did not start the widget`));
        };
        script.onerror = () => reject(new Error(`Failed to load ${SRC}`));
        document.head.append(script);
      }).catch((error) => {
        loading = undefined; // the next call tries again
        throw error;
      });
  return loading.then((widget) => {
    widget.mount();
    return widget;
  });
}

/** Take the widget off the page; the visitor's settings stay stored. */
export function destroyAccessibilityWidget() {
  return loading?.then((widget) => widget.destroy());
}
```

Both wait for the same promise, so their calls take effect in the order they were made, also while the loader is still loading. That keeps the double mount of React's Strict Mode in development (mount, unmount, mount) at one mounted widget.

### React

```jsx
import { useEffect } from 'react';
import { destroyAccessibilityWidget, loadAccessibilityWidget } from './accessibility-widget.js';

/** Render once in the app's root, or in the views that should have the widget. */
export function AccessibilityWidget({ removeOnUnmount = false }) {
  useEffect(() => {
    loadAccessibilityWidget().catch(console.error);
    return removeOnUnmount ? () => void destroyAccessibilityWidget() : undefined;
  }, [removeOnUnmount]);
  return null;
}
```

### Vue

```vue
<script setup>
import { onBeforeUnmount, onMounted } from 'vue';
import { destroyAccessibilityWidget, loadAccessibilityWidget } from './accessibility-widget.js';

const props = defineProps({ removeOnUnmount: Boolean });
onMounted(() => loadAccessibilityWidget().catch(console.error));
onBeforeUnmount(() => {
  if (props.removeOnUnmount) destroyAccessibilityWidget();
});
</script>
```

### Per route, without a component

With the loader tag in the HTML, a router hook is enough, e.g. Vue Router:

```js
router.afterEach((to) => {
  if (to.path.startsWith('/checkout')) window.AccessibilityWidget?.destroy();
  else window.AccessibilityWidget?.mount();
});
```

## View transitions

- **Same-document** view transitions (`document.startViewTransition()`, Astro's `<ClientRouter />`, Turbo): when the update replaces or empties `<body>`, the widget comes back in the next animation frame. An open panel stays open.
- **Cross-document** view transitions (`@view-transition { navigation: auto; }`) load a new page for every navigation, and the loader runs on it as on any page. The deferred loader applies the visitor's settings after the page is parsed; to have them in the new page's first frame, add the [prepaint script](./usage.md#3-settings-before-first-paint-optional-prepaint-script).

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Das Widget in Single-Page-Apps und hinter clientseitigen Routern — React, Vue, Next.js, Nuxt, Astro, Turbo, htmx — ohne Framework-Paket: einmal laden, über Navigationen hinweg behalten, entfernen, wo es nicht hingehört.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

Fertige Wrapper für React, Vue, Angular, Svelte, Next.js, Nuxt und Astro liegen im separaten [Integrations-Repository](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations). Diese Seite zeigt, worauf sie aufbauen: das Loader-Tag und die [Runtime-API](./configuration.md#runtime-api), ohne Framework-Abhängigkeit.

### Kurz gefasst

1. **Den Loader einmal pro Seitenaufruf laden**, aus dem HTML-Dokument oder dem Root-Layout, nicht aus einer Komponente, die je Route eingebunden wird. Er ist ein klassisches Skript, kein Modul.
2. **Navigation braucht nichts.** Router, die den eigenen Baum des Frameworks neu rendern (React Router, Vue Router, Next.js, Nuxt), lassen das Widget in Ruhe: Die Frameworks entfernen keine Knoten, die sie nicht selbst erzeugt haben. Ersetzt oder leert ein Router `<body>` selbst (Turbo Drive, htmx `hx-boost`, Astro View Transitions), setzt das Widget im nächsten Animation Frame seinen Button, ein offenes Panel, die Lesehilfen und die Einstellungen der Besucher:innen auf `<html>` wieder ein. Ein Fokus im Panel geht mit dem alten `<body>` verloren.
3. **Entfernen ist optional.** `AccessibilityWidget.destroy()` nimmt das Widget von der Seite, `AccessibilityWidget.mount()` bringt es zurück; die gespeicherten Einstellungen der Besucher:innen bleiben. Was `destroy()` entfernt: [Package-README](../packages/widget/README.md#runtime-api).
4. **Konfiguration:** `window.AccessibilityWidgetConfig` setzen, bevor der Loader läuft. Der Loader liest sie einmal: `storageKey`, die Asset-Pfade und die Button-Optionen auf jeder Route gleich lassen. Das Panel liest sie bei jedem Öffnen neu, seine Optionen (`statementUrl`, `disclaimer`, `disabledFeatures`, …) dürfen also je Route wechseln.
5. **Mehrere Tabs:** Eine in einem Tab geänderte Einstellung greift sofort in den anderen und löst dort `stateChange` aus. Nichts einzurichten.
6. **Events:** `AccessibilityWidget.on()` gibt eine Funktion zurück, die das Abonnement beendet; ruf sie auf, wenn deine Komponente ausgehängt wird. Abonnements überdauern `destroy()`.

### Einmal laden

Die Beispiele nutzen den gleitenden Alias `v1`. Um eine unveränderliche Version mit Subresource Integrity zu pinnen, stattdessen das Tag aus [usage.md](./usage.md#-deutsch) nehmen.

#### Vite, Create React App, Vue CLI und andere reine Client-Apps

Die Tags in die `index.html`, wie auf jeder Seite:

```html
<script>
  window.AccessibilityWidgetConfig = { statementUrl: '/barrierefreiheit' };
</script>
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js"
  defer
></script>
```

#### Next.js (App Router)

Ins Root-Layout, das über Navigationen hinweg bestehen bleibt; `next/script` führt diese Skripte einmal pro Dokument-Ladevorgang aus:

```tsx
// app/layout.tsx
import Script from 'next/script';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>
        {children}
        <Script id="aw-config" strategy="beforeInteractive">
          {`window.AccessibilityWidgetConfig = { statementUrl: '/barrierefreiheit' };`}
        </Script>
        <Script src="https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js" />
      </body>
    </html>
  );
}
```

Der Loader läuft dann nach der Hydration (`afterInteractive`, der Standard). Fügst du das optionale [Prepaint-Skript](./usage.md#3-einstellungen-vor-dem-ersten-paint-optionales-prepaint-skript) mit `beforeInteractive` hinzu, setzt es die Einstellungen der Besucher:innen als Attribute auf `<html>`, bevor React hydriert, und React meldet in der Entwicklung womöglich einen Hydration-Mismatch für `<html>`; `suppressHydrationWarning` auf `<html>` unterdrückt ihn, wie bei Theme-Skripten.

#### Nuxt

In `nuxt.config.ts`: Nuxt rendert `app.head` in jede Seite und behält es bei clientseitiger Navigation.

```ts
export default defineNuxtConfig({
  app: {
    head: {
      script: [
        { innerHTML: "window.AccessibilityWidgetConfig = { statementUrl: '/barrierefreiheit' };" },
        {
          src: 'https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js',
          defer: true,
        },
      ],
    },
  },
});
```

#### Astro

In den `<head>` des Layouts, als Inline-Skripte, damit Astro sie lässt, wie sie geschrieben sind:

```astro
---
// src/layouts/Layout.astro
import { ClientRouter } from 'astro:transitions';
---

<html lang="de">
  <head>
    <ClientRouter />
    <script is:inline>
      window.AccessibilityWidgetConfig = { statementUrl: '/barrierefreiheit' };
    </script>
    <script
      is:inline
      src="https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js"
      defer></script>
  </head>
  <body><slot /></body>
</html>
```

Mit dem `<ClientRouter />` führt Astro ein Skript, das es schon ausgeführt hat, nicht erneut aus. Jede Navigation ersetzt `<body>`, jedes Attribut von `<html>` und die `<head>`-Elemente, die der nächsten Seite fehlen; das Widget stellt seinen Teil an allen dreien wieder her.

#### Turbo, htmx

Die Tags in den `<head>`. Turbo Drive ersetzt `<body>` bei jedem Besuch, und `hx-boost` von htmx tauscht seine Kinder aus; das Widget kommt von selbst zurück. Ein Loader-Tag innerhalb von `<body>` läuft bei jedem Besuch erneut, was nicht schadet: Ein zweiter Loader bittet nur den ersten um `mount()`.

### Aus dem Code laden

Kannst du das HTML nicht ändern oder willst du das Widget nur in manchen Ansichten, lade es aus deinem Code. Dieser Helper hat keine Abhängigkeit; er lädt den Loader einmal und liefert die API. Die Konfiguration vor dem ersten Aufruf setzen. Um eine Version zu pinnen, zusätzlich `script.integrity` und `script.crossOrigin = 'anonymous'` setzen; mit Content Security Policy dem Skript deine Nonce geben (`script.nonce = …`), siehe [csp.md](./csp.md#-deutsch).

```js
// accessibility-widget.js
const SRC =
  'https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js';
let loading;

/**
 * Die API, die der Loader gesetzt hat. Ein Element mit id="AccessibilityWidget"
 * erscheint auch als window.AccessibilityWidget, sein mount ist aber nie eine Funktion.
 * Ebenso ein Frame dieses Namens; von einem fremden Origin wirft schon das Lesen seines mount.
 */
function runningWidget() {
  try {
    const widget = window.AccessibilityWidget;
    return typeof widget?.mount === 'function' ? widget : undefined;
  } catch {
    return undefined; // das globale Objekt des Loaders verdeckt den Frame
  }
}

/** Das Widget einmal laden; nach destroy() wieder einbinden. */
export function loadAccessibilityWidget() {
  const running = runningWidget();
  loading ||= running
    ? Promise.resolve(running)
    : new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = SRC;
        script.onload = () => {
          const widget = runningWidget();
          if (widget) resolve(widget);
          else reject(new Error(`${SRC} did not start the widget`));
        };
        script.onerror = () => reject(new Error(`Failed to load ${SRC}`));
        document.head.append(script);
      }).catch((error) => {
        loading = undefined; // der nächste Aufruf versucht es erneut
        throw error;
      });
  return loading.then((widget) => {
    widget.mount();
    return widget;
  });
}

/** Das Widget von der Seite nehmen; die Einstellungen bleiben gespeichert. */
export function destroyAccessibilityWidget() {
  return loading?.then((widget) => widget.destroy());
}
```

Beide warten auf dasselbe Promise, ihre Aufrufe wirken also in der Reihenfolge, in der sie kamen, auch während der Loader noch lädt. So bleibt beim doppelten Einbinden durch den Strict Mode von React in der Entwicklung (einbinden, aushängen, einbinden) genau ein Widget eingebunden.

#### React

```jsx
import { useEffect } from 'react';
import { destroyAccessibilityWidget, loadAccessibilityWidget } from './accessibility-widget.js';

/** Einmal in der Wurzel der App rendern, oder in den Ansichten, die das Widget haben sollen. */
export function AccessibilityWidget({ removeOnUnmount = false }) {
  useEffect(() => {
    loadAccessibilityWidget().catch(console.error);
    return removeOnUnmount ? () => void destroyAccessibilityWidget() : undefined;
  }, [removeOnUnmount]);
  return null;
}
```

#### Vue

```vue
<script setup>
import { onBeforeUnmount, onMounted } from 'vue';
import { destroyAccessibilityWidget, loadAccessibilityWidget } from './accessibility-widget.js';

const props = defineProps({ removeOnUnmount: Boolean });
onMounted(() => loadAccessibilityWidget().catch(console.error));
onBeforeUnmount(() => {
  if (props.removeOnUnmount) destroyAccessibilityWidget();
});
</script>
```

#### Je Route, ohne Komponente

Mit dem Loader-Tag im HTML genügt ein Router-Hook, z. B. mit Vue Router:

```js
router.afterEach((to) => {
  if (to.path.startsWith('/checkout')) window.AccessibilityWidget?.destroy();
  else window.AccessibilityWidget?.mount();
});
```

### View Transitions

- **Same-Document**-View-Transitions (`document.startViewTransition()`, Astros `<ClientRouter />`, Turbo): Ersetzt oder leert das Update `<body>`, kommt das Widget im nächsten Animation Frame zurück. Ein offenes Panel bleibt offen.
- **Cross-Document**-View-Transitions (`@view-transition { navigation: auto; }`) laden für jede Navigation eine neue Seite, und der Loader läuft dort wie auf jeder Seite. Der aufgeschobene Loader wendet die Einstellungen der Besucher:innen an, nachdem die Seite geparst ist; damit sie schon im ersten Frame der neuen Seite stehen, das [Prepaint-Skript](./usage.md#3-einstellungen-vor-dem-ersten-paint-optionales-prepaint-skript) ergänzen.
