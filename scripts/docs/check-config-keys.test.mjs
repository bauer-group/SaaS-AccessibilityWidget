// Tests for the config-reference check (check-config-keys.mjs). Run: pnpm test:scripts

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { configKeys, missingKeys } from './check-config-keys.mjs';

describe('config docs check', () => {
  test('configKeys reads only the top-level fields of WidgetConfig', () => {
    const source = `
      export interface Other { nope?: string }
      export interface WidgetConfig {
        /** doc */
        locale?: string;
        offset?: { x?: number; y?: number };
        keyboardShortcut?: string | false;
      }`;
    assert.deepEqual(configKeys(source), ['locale', 'offset', 'keyboardShortcut']);
  });

  test('configKeys fails loudly without the interface', () => {
    assert.throws(() => configKeys('export interface Foo {}'), /WidgetConfig not found/);
  });

  test('missingKeys checks the English and the German half separately', () => {
    const md = '| `locale` | `offset` |\n<a id="-deutsch"></a>\n| `locale` |';
    assert.deepEqual(missingKeys(['locale', 'offset'], md), ['offset (DE)']);
  });

  test('missingKeys wants the key as code, not as a word', () => {
    assert.deepEqual(missingKeys(['debug'], 'set debug to true'), ['debug']);
  });
});
