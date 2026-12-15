import { describe, it, expect } from 'vitest';
import { safeUrl } from '../src/util/url.js';

describe('safeUrl', () => {
  it.each([
    '/accessibility-statement',
    'barrierefreiheit.html',
    '#a11y',
    '?page=a11y',
    '//cdn.example.com/a11y.html',
    'https://example.com/a11y',
    'http://example.com/a11y',
    'HTTPS://EXAMPLE.COM/a11y',
    'mailto:a11y@example.com',
  ])('accepts %j', (input) => {
    expect(safeUrl(input)).toBe(input);
  });

  it('returns the trimmed value', () => {
    expect(safeUrl('  https://example.com/a11y \n')).toBe('https://example.com/a11y');
  });

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'java\tscript:alert(1)',
    'java\nscript:alert(1)',
    'java\rscript:alert(1)',
    ' javascript:alert(1)',
    '\njavascript:alert(1)',
    '\u0000javascript:alert(1)',
    '\u0001\u001fjavascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    'ftp://example.com/a11y',
    'blob:https://example.com/0000',
  ])('rejects %j', (input) => {
    expect(safeUrl(input)).toBeNull();
  });

  it.each([undefined, null, '', '   '])('treats %j as not set', (input) => {
    expect(safeUrl(input)).toBeNull();
  });

  it('rejects input the URL parser cannot resolve', () => {
    expect(safeUrl('http://[::1')).toBeNull();
  });
});
