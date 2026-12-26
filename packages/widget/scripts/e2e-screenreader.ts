/**
 * Screen reader check of the BUILT widget (`pnpm build` first): drives the
 * FAB and the panel with a real screen reader, keyboard only, and compares
 * what it SAYS with what the focused element is. Run by
 * .github/workflows/screen-reader.yml:
 *
 *   tsx scripts/e2e-screenreader.ts <chrome|firefox|webkit|safari>
 *
 * NVDA on Windows, VoiceOver on macOS (Guidepup). It takes over keyboard and
 * focus of the machine, so do not run it on one you work on; `DRY=1` runs the
 * same walk headless without a reader and without checks, to try the script.
 *
 * Safari itself has no automation that allows real key presses, so every
 * browser gets the same treatment: the host page reports its focus and the
 * widget's state to the server below, and fetches the script calls to run.
 *
 * It proves what is announced, not that it is pleasant to use: that takes
 * people who use a screen reader every day.
 *
 * Writes the transcript and a Markdown summary to screenreader-results/.
 */
import { execFile } from 'node:child_process';
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { release, version } from 'node:os';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  macOSActivate,
  macOSActivateId,
  macOSQuit,
  nvda,
  NVDAKeyCodeCommands,
  voiceOver,
} from '@guidepup/guidepup';
import { chromium, firefox, webkit, type Browser, type Page } from 'playwright';

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '..', 'dist');
const out = resolve(here, '..', 'screenreader-results');
const browserName = process.argv[2] ?? 'chrome';
const dry = process.env['DRY'] === '1';
const isMac = process.platform === 'darwin';
/** Ends a hanging run with its transcript, before the job's own timeout. */
const TIME_LIMIT = 24 * 60_000;

let page: Page | undefined;

/** What the check needs of a reader; the dry run stands in for one. */
const reader = dry
  ? {
      name: 'dry run',
      version: '',
      start: async () => undefined,
      stop: async () => undefined,
      clearSpokenPhraseLog: async () => undefined,
      spokenPhraseLog: async (): Promise<string[]> => [],
      press: async (key: string, _options?: object) => page?.keyboard.press(key),
      nextHeading: async () => undefined,
      previousHeading: async () => undefined,
      nextLink: async () => undefined,
      capture: async (act: () => Promise<void>) => ({ result: await act(), spokenPhrase: '' }),
    }
  : isMac
    ? voiceOver
    : nvda;

// ── Host page and its server ────────────────────────────────────────────────

interface Snapshot {
  /** The page has the keyboard focus (not the browser's toolbar). */
  hasFocus: boolean;
  id: string;
  tag: string;
  role: string | null;
  name: string;
  /** aria-* attributes of the focused element, without the prefix. */
  aria: Record<string, string>;
  /** The focused element is in the widget. */
  inWidget: boolean;
  open: boolean;
  /** The structure view is showing. */
  nav: boolean;
  fab: boolean;
  live: string;
}

/** Runs in the host page. */
function report(): void {
  let last = '';
  const text = (e: Element | null): string => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
  setInterval(() => {
    const ui = document.querySelector('accessibility-widget-root')?.shadowRoot;
    let e = document.activeElement;
    while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement;
    const root = e?.getRootNode() as Document | ShadowRoot | undefined;
    const by = e?.getAttribute('aria-labelledby')?.split(' ') ?? [];
    const aria: Record<string, string> = {};
    for (const a of e?.attributes ?? [])
      if (a.name.startsWith('aria-')) aria[a.name.slice(5)] = a.value;
    const now = JSON.stringify({
      hasFocus: document.hasFocus(),
      id: e?.id ?? '',
      tag: e?.tagName ?? '',
      role: e?.getAttribute('role') ?? null,
      name: by.map((id) => text(root!.getElementById(id))).join(' ') || aria['label'] || text(e),
      aria,
      inWidget: !!ui && root === ui,
      open: !!ui?.querySelector('[data-aw-panel]'),
      nav: !!ui?.querySelector('.aw-back')?.checkVisibility(),
      fab: !!ui?.querySelector('button'),
      live: text(ui?.querySelector('.aw-live') ?? null),
    });
    if (now === last) return;
    last = now;
    void fetch('/state', { method: 'POST', body: now });
  }, 60);
  setInterval(async () => {
    const code = await (await fetch('/script')).text();
    // The server is this script: it sends widget API calls to run.
    if (code) document.head.append(Object.assign(document.createElement('script'), { text: code }));
  }, 150);
}

const HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Widget check</title>
<script>window.AccessibilityWidgetConfig = ${JSON.stringify({
  locale: 'en',
  statementUrl: '/statement',
  feedbackUrl: '/feedback',
  easyLanguageUrl: '/easy',
  signLanguageUrl: '/sign',
})};</script>
<script src="/accessibility-widget-loader.min.js" defer></script>
<script>var __name = (f) => f; (${report.toString()})();</script></head>
<body><main><h1>Host page</h1><button id="start" autofocus>Host start</button>
<h2>Second heading</h2><p>Some text.</p></main></body></html>`;

const TYPES: Record<string, string> = {
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

let snap: Snapshot | undefined;
let script = '';
/** Run `code` in the host page, at its next poll. */
const runInPage = (code: string): void => void (script = code);
const FOCUS_START = "document.getElementById('start').focus()";
/** The links in the panel footer. */
const LINKS = [
  'Accessibility statement',
  'Report a barrier',
  'Easy read',
  'Sign language',
  'BAUER GROUP Accessibility-Widget',
];

const server: Server = createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0]!;
  const send = (type: string, body: string | Buffer): void =>
    void res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(body);
  if (path === '/') return send('text/html; charset=utf-8', HTML);
  if (path === '/state') {
    let body = '';
    for await (const chunk of req) body += String(chunk);
    snap = JSON.parse(body) as Snapshot;
    return send('text/plain', '');
  }
  if (path === '/script') {
    const code = script;
    script = '';
    return send('text/plain', code);
  }
  const type = TYPES[extname(path)];
  const file = type && !path.includes('..') && (await readFile(dist + path).catch(() => null));
  if (!type || !file) return void res.writeHead(404).end();
  send(type, file);
});

// ── Steps and checks ────────────────────────────────────────────────────────

const transcript: string[] = [];
const results: { what: string; want: string; said: string; ok: boolean }[] = [];

const sleep = (ms: number): Promise<void> =>
  new Promise((done) => setTimeout(done, dry ? Math.min(ms, 300) : ms));

function log(line: string): void {
  transcript.push(line);
  console.log(line);
}

/** What a command records: nothing on the Mac, where watchVoiceOver() listens. */
const options = isMac
  ? { capture: false }
  : // The panel loads on its first opening, so its speech may come late.
    { captureOptions: { initialTimeout: 4000 } };
const press = (key: string): Promise<unknown> => reader.press(key, options);

const LAST_PHRASE = 'tell application "VoiceOver" to get content of last phrase';
/** Empty while VoiceOver does not answer. */
const lastPhrase = (): Promise<string> =>
  run('osascript', ['-e', LAST_PHRASE], { timeout: 2000 }).then(
    ({ stdout }) => stdout.trim(),
    () => '',
  );

/**
 * Do `act` and collect VoiceOver's phrases until `wait` ms later. Guidepup asks
 * for the last phrase too rarely to see a short one, and then waits about ten
 * seconds for the usage hint.
 */
async function watchVoiceOver(act: () => Promise<unknown>, wait: number): Promise<string> {
  const phrases: string[] = [];
  let last = await lastPhrase();
  let acted = Infinity;
  const action = act().finally(() => (acted = Date.now()));
  while (Date.now() < acted + (phrases.length ? wait : Math.max(wait, 4000))) {
    const phrase = await lastPhrase();
    if (phrase && phrase !== last) phrases.push((last = phrase));
    await sleep(40);
  }
  await action;
  return phrases.join(' | ');
}

/** Do `act` and return everything the reader says until `wait` ms later. */
async function hear(label: string, act: () => Promise<unknown>, wait = 700): Promise<string> {
  let said: string;
  if (isMac && !dry) {
    said = await watchVoiceOver(act, wait);
  } else {
    await reader.clearSpokenPhraseLog();
    await act();
    await sleep(wait);
    said = (await reader.spokenPhraseLog()).filter(Boolean).join(' | ');
  }
  log(`${label}\n    said:  ${said}\n    focus: ${snap?.tag} "${snap?.name}" ${stateOf(snap)}`);
  if (snap?.live) log(`    live:  ${snap.live}`);
  // VoiceOver's usage hint is no state: "You are currently on a switch."
  return said.replace(/You are currently on [^|]*/g, '');
}

/**
 * Do `act` and return what NVDA says meanwhile, also without a key press of the
 * reader. `act` must not call the reader: its commands wait for each other.
 */
async function captureNvda(label: string, act: () => Promise<void>): Promise<string> {
  const { spokenPhrase } = await reader.capture(act);
  log(`${label}\n    said:  ${spokenPhrase}\n    focus: ${snap?.tag} "${snap?.name}"`);
  if (snap?.live) log(`    live:  ${snap.live}`);
  return spokenPhrase;
}

const stateOf = (s: Snapshot | undefined): string =>
  ['checked', 'pressed', 'expanded', 'disabled']
    .filter((key) => s?.aria[key])
    .map((key) => `${key}=${s!.aria[key]}`)
    .join(' ');

function check(what: string, said: string, ...want: RegExp[]): void {
  if (dry) return;
  for (const pattern of want) {
    const ok = pattern.test(said);
    results.push({ what, want: pattern.source, said, ok });
    if (!ok) log(`!! ${what}: expected /${pattern.source}/i`);
  }
}

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = (text: string): RegExp => new RegExp(text, 'i');

/** The words NVDA and VoiceOver use for the role and state of `s`. */
function expected(s: Snapshot): RegExp[] {
  const want = [word(escape(s.name))];
  const role =
    s.role === 'switch'
      ? 'switch'
      : s.role === 'radio'
        ? 'radio button'
        : s.aria['pressed']
          ? 'toggle button'
          : s.tag === 'SELECT'
            ? 'combo box|pop.?up button'
            : s.tag === 'A'
              ? 'link'
              : s.tag === 'SUMMARY'
                ? 'button|summary'
                : 'button';
  want.push(word(role));
  if (s.role === 'switch') want.push(word(s.aria['checked'] === 'true' ? '\\bon\\b' : '\\boff\\b'));
  if ((s.role === 'radio' && s.aria['checked'] === 'true') || s.aria['pressed'] === 'true')
    want.push(word('(?<!not )\\b(pressed|selected|checked)\\b'));
  if (s.aria['disabled'] === 'true') want.push(word('unavailable|dimmed'));
  return want;
}

/** Press `key`; the newly focused control must be spoken with name, role and state. */
async function stop(label: string, key: string): Promise<string> {
  const said = await hear(label, () => press(key));
  if (snap?.inWidget) check(`${snap.name} (${label})`, said, ...expected(snap));
  return said;
}

// ── The walk ────────────────────────────────────────────────────────────────

/** Bring the page to the front until the reader speaks its button. */
async function focusPage(): Promise<void> {
  for (let i = 0; i < 8; i++) {
    if (!dry && isMac) {
      if (browserName === 'safari') await macOSActivate('Safari');
      else await macOSActivateId('org.webkit.Playwright');
    }
    await page?.bringToFront();
    // The click activates the window (Firefox); the open panel may cover the button.
    await page
      ?.locator('#start')
      .click({ timeout: 1500 })
      .catch(() => undefined);
    runInPage(FOCUS_START);
    await sleep(900);
    if (!dry && !isMac) {
      // Firefox: NVDA can stay on the browser window (nvaccess/nvda 5758).
      const quiet = { capture: false };
      await nvda.perform(NVDAKeyCodeCommands.readNextFocusableItem, quiet);
      for (let k = 0; k < 2; k++) {
        await sleep(150);
        await nvda.perform(NVDAKeyCodeCommands.toggleBetweenBrowseAndFocusMode, quiet);
      }
      await sleep(150);
      await nvda.perform(NVDAKeyCodeCommands.exitFocusMode, quiet);
      runInPage(FOCUS_START);
      await sleep(500);
    }
    if (snap?.id !== 'start' || !snap.hasFocus) continue;
    const said = await hear('Reach the page: Tab, Shift+Tab', async () => {
      await press('Tab');
      await sleep(isMac ? 1200 : 300);
      await press('Shift+Tab');
    });
    if (dry || (/host start/i.test(said) && snap.id === 'start')) return;
  }
  throw new Error('the reader never reached the page');
}

/** Tooltips take the first Escape (WCAG 1.4.13), the panel the next one. */
async function escapeFrom(label: string, left: () => boolean): Promise<string> {
  let said = '';
  for (let i = 1; i <= 3 && !left(); i++)
    said = await hear(`${label}, Escape ${i}`, () => press('Escape'), 1200);
  return said;
}

async function walk(): Promise<void> {
  await focusPage();
  let said = await stop('Tab to the button', 'Tab');
  check('Button: opens a dialog', said, /dialog/i);
  // VoiceOver names the state of such a button in no browser.
  if (!isMac) check('Button: collapsed', said, /collapsed/i);

  // The button first says that it is busy while the panel loads. Guidepup stops
  // recording NVDA a second later, so the recording goes around a key press of
  // Playwright's here; "Open again" below uses the real key.
  said =
    isMac || dry
      ? await hear('Open the panel', () => press('Enter'), 3000)
      : await captureNvda('Open the panel', async () => {
          await page!.keyboard.press('Enter');
          await sleep(4000);
        });
  check('Panel: dialog with its name', said, /accessibility/i, /dialog/i);
  check('Panel: focus on Close', said, /close/i);

  // Every stop of the panel, and the controls that change something.
  const seen = new Set<string>();
  const toggles = ['Grayscale', 'Invert colors', 'Highlight links', 'Big cursor'];
  let structure = false;
  for (let i = 1; i <= 60; i++) {
    await stop(`Tab ${i}`, 'Tab');
    const at = snap!;
    if (!at.inWidget || !at.hasFocus || !at.open || at.aria['haspopup']) break;
    seen.add(at.name);
    if (toggles.includes(at.name)) {
      for (const state of ['on', 'off']) {
        said = await hear(`  Space: ${at.name} ${state}`, () => press('Space'), 1500);
        check(`${at.name} switched ${state}`, said, word(`${at.name}: ${state}\\b`));
      }
    } else if (at.name === 'Easier to read') {
      said = await hear('  Space: profile on', () => press('Space'), 1500);
      check('Profile switched on', said, /easier to read: on\b/i);
      // There and back: its state when the focus arrives.
      await stop('  Tab on', 'Tab');
      await stop('  Shift+Tab back to the pressed profile', 'Shift+Tab');
      said = await hear('  Space: profile off', () => press('Space'), 1500);
      check('Profile switched off', said, /easier to read: off\b/i);
    } else if (at.name === 'Increase' && !seen.has('stepped')) {
      seen.add('stepped');
      said = await hear('  Space: one step up', () => press('Space'), 1500);
      check('Stepper: new value', said, /font size: 1\.\d/i);
    } else if (at.role === 'radio') {
      for (let k = 1; k <= 3; k++) {
        said = await hear(`  Right arrow ${k}: next contrast`, () => press('ArrowRight'), 1500);
        // VoiceOver may speak the status only, which names group and value.
        if (!isMac) check('Contrast: radio button', said, ...expected(snap!));
        check(`Contrast: ${snap!.name}`, said, word(`contrast: ${snap!.name}`));
        seen.add(snap!.name);
      }
    } else if (at.name === 'Top left' || at.name === 'Bottom right') {
      // There and back: at the top left the panel covers the host button.
      said = await hear('  Space: move the button', () => press('Space'), 1500);
      check(`Position: ${at.name}`, said, word(`move panel: ${at.name}`));
    } else if (at.name === 'Structure navigation') {
      structure = true;
      said = await hear('  Enter: structure view', () => press('Enter'), 1500);
      check('Structure view: first entry of a list', said, /main content/i, /button/i, /list/i);
      said = await hear('  Tab: next entry', () => press('Tab'));
      check('Structure view: page heading', said, /host page/i, /button/i);
      await escapeFrom('  Back to the settings', () => !snap!.nav);
    } else if (isMac && at.name === 'Reset all settings') {
      // Safari's next Tab goes to its toolbar, with no way back for this script.
      break;
    }
  }
  // Safari's Tab skips links (one of its settings), so its users reach them
  // with the reader's own command, from this last button of the panel.
  if (isMac && !dry) {
    // More steps than links: VoiceOver now and then says one twice.
    for (let i = 1; i <= 8 && !LINKS.every((name) => seen.has(name)); i++) {
      const link = await hear(`Next link ${i}`, () => reader.nextLink(options));
      for (const name of LINKS) if (link.includes(`${name} link`)) seen.add(name);
    }
  }
  if (!dry) {
    const missing = [
      'Language',
      'Oversized widget',
      'Profiles',
      'Reset all settings',
      ...toggles,
      'Easier to read',
      'Increase',
      'High',
      'Dark',
      'Inverted',
      'Top left',
      'Bottom right',
      ...LINKS,
    ].filter((name) => !seen.has(name));
    check('Controls reached', missing.join(', ') || 'all', /^all$/);
    check('Structure view opened', String(structure), /true/);
  }

  await enterPanel();
  const change = async (): Promise<void> => {
    runInPage("AccessibilityWidget.set('hideImages', true)");
    await sleep(2500);
  };
  said =
    isMac || dry
      ? await hear('A script changes a setting', change)
      : await captureNvda('A script changes a setting', change);
  check('Script change: status', said, /hide images: on/i);

  // Structure of the panel in reading mode.
  const headings: string[] = [];
  for (let i = 1; i <= 4; i++)
    headings.push(await hear(`Next heading ${i}`, () => reader.nextHeading(options)));
  // Back again: a usage hint of VoiceOver can cover the first heading.
  for (let i = 1; i <= 4; i++)
    headings.push(await hear(`Previous heading ${i}`, () => reader.previousHeading(options)));
  check('Headings of the panel', headings.join(' | '), /heading/i, /individual settings/i);

  await enterPanel();
  said = await escapeFrom('Close the panel', () => !snap!.open);
  check('Closed: focus back on the button', said, /accessibility settings/i, /button/i);
  if (!isMac) {
    // In Firefox, NVDA speaks the state from before for any button that gets
    // focus and a new aria-expanded at once, and the right one from then on.
    if (browserName !== 'firefox') check('Closed: collapsed', said, /collapsed/i);
    await hear('  Leave the button', () => press('Shift+Tab'));
    said = await hear('  Back to the button', () => press('Tab'));
    check('Closed: collapsed on return', said, /accessibility settings/i, /collapsed/i);
  }

  said = await hear('Open again', () => press('Enter'), 3000);
  check('Open again: dialog, focus on Close', said, /accessibility/i, /dialog/i, /close/i);
  for (let i = 0; i < 60 && snap!.name !== 'Reset all settings'; i++) {
    await press('Tab');
    await sleep(150);
  }
  said = await hear('Reset', () => press('Enter'), 2500);
  check('Reset: status', said, /settings reset/i);
}

/** From the page into the panel, which focusPage() may have closed (NVDA's Escape). */
async function enterPanel(): Promise<void> {
  await focusPage();
  await press('Tab');
  await sleep(500);
  await hear('Into the panel', () => press(snap!.open ? 'Tab' : 'Enter'), 3000);
  if (!snap!.open || !snap!.inWidget) throw new Error('the panel did not open again');
}

// ── Run ─────────────────────────────────────────────────────────────────────

/** Versions for the conformance report (docs/acr.md). */
let system = `${version()} ${release()}`;

async function finish(error?: unknown): Promise<never> {
  if (error) log(`!! ${error instanceof Error ? error.stack : String(error)}`);
  const failed = results.filter((r) => !r.ok);
  const cell = (text: string): string => text.replaceAll('|', '/').slice(0, 200);
  const title = `${reader.name} ${reader.version}, ${browserName}`;
  const summary = [
    `### ${error || failed.length ? '❌' : '✅'} ${title}`,
    '',
    system,
    '',
    `${results.length - failed.length} of ${results.length} checks passed.`,
    ...(error ? ['', `Stopped early: ${cell(String(error))}`] : []),
    ...(failed.length ? ['', '| Check | Expected | Said |', '| --- | --- | --- |'] : []),
    ...failed.map((r) => `| ${cell(r.what)} | \`${cell(r.want)}\` | ${cell(r.said)} |`),
    '',
  ].join('\n');
  await mkdir(out, { recursive: true });
  await writeFile(resolve(out, `${browserName}.txt`), transcript.join('\n') + '\n');
  await writeFile(resolve(out, `${browserName}.md`), summary);
  const stepSummary = process.env['GITHUB_STEP_SUMMARY'];
  if (stepSummary) await appendFile(stepSummary, summary);
  console.log(`\n${summary}`);
  await Promise.race([reader.stop().catch(() => undefined), sleep(10_000)]);
  process.exit(error || failed.length ? 1 : 0);
}

async function main(): Promise<void> {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  let browser: Browser | undefined;
  if (isMac) system = `macOS ${(await run('sw_vers', ['-productVersion'])).stdout.trim()}`;
  if (browserName === 'safari') {
    const plist = '/Applications/Safari.app/Contents/Info';
    const { stdout } = await run('defaults', ['read', plist, 'CFBundleShortVersionString']);
    system += `, Safari ${stdout.trim()}`;
    await run('open', ['-a', 'Safari', url]);
  } else {
    const type = { firefox, webkit }[browserName] ?? chromium;
    browser = await type.launch({
      headless: dry,
      ...(browserName === 'chrome' && { channel: 'chrome' }),
    });
    system += `, ${browserName} ${browser.version()}`;
    page = await browser.newPage();
    await page.goto(url);
  }
  for (let i = 0; i < 60 && !snap?.fab; i++) await new Promise((r) => setTimeout(r, 500));
  if (!snap?.fab) throw new Error('the widget did not load');
  await reader.start({ capture: true });
  log(`${reader.name} ${reader.version}, ${browserName}\n${system}`);
  await sleep(1500);
  await walk();
  await browser?.close();
  if (browserName === 'safari') await macOSQuit('Safari');
}

setTimeout(() => void finish(new Error('time limit reached')), TIME_LIMIT);
main().then(() => finish(), finish);
