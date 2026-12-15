import { describe, it, expect, afterEach } from 'vitest';
import { safeUrl } from '../src/util/url.js';

describe('safeUrl', () => {
  it.each([
    '/accessibility-statement',
    'barrierefreiheit.html',
    '#a11y',
    '?page=a11y',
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
    // scheme-relative: looks relative, names another host
    '//evil.example/a11y.html',
    '\\\\evil.example\\share',
    '/\\evil.example/a11y',
    '\\/evil.example/a11y',
    '/\t/evil.example/a11y',
    ' //evil.example/a11y',
    // ... also when the named host equals a validation placeholder
    '//x/share',
    '//a.invalid/a11y',
    '//b.invalid/a11y',
  ])('rejects %j', (input) => {
    expect(safeUrl(input)).toBeNull();
  });

  it.each([undefined, null, '', '   '])('treats %j as not set', (input) => {
    expect(safeUrl(input)).toBeNull();
  });

  // ARCH-14: a non-string used to be stringified — {} became the relative
  // path "[object Object]" and rendered as a link.
  it.each([{}, ['/a11y'], 42, true])('rejects the non-string %j', (input) => {
    expect(safeUrl(input)).toBeNull();
  });

  it('rejects input the URL parser cannot resolve', () => {
    expect(safeUrl('http://[::1')).toBeNull();
  });

  describe('on pages whose base URL is not http(s)', () => {
    afterEach(() => document.querySelectorAll('base').forEach((b) => b.remove()));

    it.each(['file:///C:/site/index.html', 'app://bundle/index.html', 'capacitor://localhost/'])(
      'keeps relative links under base %s, still rejects javascript:',
      (href) => {
        const base = document.createElement('base');
        base.href = href;
        document.head.appendChild(base);
        expect(document.baseURI).toBe(href);
        expect(safeUrl('/barrierefreiheit')).toBe('/barrierefreiheit');
        expect(safeUrl('barrierefreiheit.html')).toBe('barrierefreiheit.html');
        expect(safeUrl('#a11y')).toBe('#a11y');
        expect(safeUrl('java\tscript:alert(1)')).toBeNull();
        expect(safeUrl('file:///etc/passwd')).toBeNull();
        // would become file://evil.example/share, a remote share on Windows
        expect(safeUrl('//evil.example/share')).toBeNull();
        expect(safeUrl('\\\\evil.example\\share')).toBeNull();
      },
    );
  });
});
