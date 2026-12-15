import { describe, expect, it } from 'vitest';
import { mountWidget, runAxe, stubSpeech } from './helpers.js';

/** Rule ids only, so a failure lists exactly which rules broke. */
const ids = (r: { violations: { id: string }[] }): string[] => r.violations.map((v) => v.id);

describe('axe-core on the widget UI (FEAT-11)', () => {
  it('runAxe reports violations (sanity check of the helper)', async () => {
    const host = await mountWidget({ body: '<main><button id="bad"></button></main>' });
    const result = await runAxe(host, host.doc.getElementById('bad')!);
    expect(ids(result)).toContain('button-name');
  });

  it('the FAB has no WCAG 2.2 AA / EN 301 549 violations', async () => {
    const host = await mountWidget();
    expect(ids(await runAxe(host, host.fab))).toEqual([]);
  });

  it('the open panel has no WCAG 2.2 AA / EN 301 549 violations', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    expect(ids(await runAxe(host, panel))).toEqual([]);
  });

  it('the read-aloud controls have no violations (PLAT-09)', async () => {
    const host = await mountWidget();
    // The controls show only while reading.
    stubSpeech(host);
    const panel = await host.openPanel();
    panel.querySelector<HTMLElement>('[data-feature="tts"]')!.click();
    expect(panel.querySelector<HTMLElement>('.aw-tts')!.hidden).toBe(false);
    expect(ids(await runAxe(host, panel))).toEqual([]);
  });

  it('the structure navigation view has no violations (PLAT-10)', async () => {
    const host = await mountWidget({
      body: '<header>Logo</header><main><h1>Title</h1><h2>Part</h2></main>',
    });
    const panel = await host.openPanel();
    panel.querySelector<HTMLElement>('[data-feature="structureNav"]')!.click();
    expect(panel.querySelectorAll('.aw-nav button')).toHaveLength(4);
    expect(ids(await runAxe(host, panel))).toEqual([]);
  });
});
