// Tests for the quoted-size check (check-sizes.mjs). Run: pnpm test:scripts

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { deviations, quotedSizes } from './check-sizes.mjs';

const pick = (text) => quotedSizes(text).map(({ part, kb }) => `${part} ${kb}`);

describe('quoted size check', () => {
  test('finds keyword-first and number-first claims, badges and decimal commas', () => {
    assert.deepEqual(pick('Loader ~7 KB · Core ~34 KB · CSS ~3,5 KB (gzip)'), [
      'loader 7',
      'core 34',
      'css 3.5',
    ]);
    assert.deepEqual(pick('![x](https://img.shields.io/badge/loader-~7%20KB%20gzip-success)'), [
      'loader 7',
    ]);
    assert.deepEqual(pick('Der ~34 KB große Core'), ['core 34']);
    assert.deepEqual(pick('render-blocking script, prepaint ~2.4 KB gzip'), ['prepaint 2.4']);
  });

  test('gives a number to the keyword after it, not to the one before', () => {
    assert.deepEqual(pick('reading aids: ~7 KB loader, ~34 KB core, 29 languages').sort(), [
      'core 34',
      'loader 7',
    ]);
  });

  test('ignores numbers that are not sizes', () => {
    assert.deepEqual(pick('the core supports 29 locales; CSS custom properties'), []);
  });

  test('deviations reports claims more than 15 % off the gzip size', () => {
    const sizes = {
      files: {
        'accessibility-widget-loader.min.js': { gzip: 7 * 1024 },
        'accessibility-widget-core.min.js': { gzip: 34 * 1024 },
        'accessibility-widget.min.css': { gzip: 3.5 * 1024 },
      },
    };
    const claims = quotedSizes('Loader ~6.5 KB, Core ~28 KB, CSS ~3 KB');
    assert.deepEqual(deviations(claims, sizes), [
      'line 1: core ~28 KB, built 34.0 KB gzip (18 % off)',
    ]);
  });

  test('deviations reports a claim about a file the build no longer writes', () => {
    const sizes = { files: { 'accessibility-widget-core.min.js': { gzip: 24 * 1024 } } };
    assert.deepEqual(deviations(quotedSizes('Core ~24 KB, CSS ~3.5 KB'), sizes), [
      'line 1: css ~3.5 KB, but the build has no accessibility-widget.min.css',
    ]);
  });
});
