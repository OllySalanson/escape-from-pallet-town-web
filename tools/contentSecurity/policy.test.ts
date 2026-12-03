import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SUBMISSIONS_URL, TURNSTILE_SCRIPT_URL } from '../../src/game/maker/submitConfig';
import { contentSecurity, contentSecurityPolicy, inlineScripts, scriptHash, withContentSecurityPolicy } from './policy';

/**
 * The page's content safety rule (security review of 3 Dec 2026, F6), worked
 * out from index.html as it stands. The review's reproduction (F2) was an
 * image whose onerror ran script; under this rule the browser refuses that
 * whether or not the markup ever reaches a screen.
 */
const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const page = withContentSecurityPolicy(html);
const policy = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(page)?.[1] ?? '';
const directive = (name: string): string[] =>
  policy
    .split(';')
    .map((part) => part.trim().split(/\s+/))
    .find(([each]) => each === name)
    ?.slice(1) ?? [];

describe('the content safety rule', () => {
  it('is in force before anything the page runs or styles', () => {
    expect(policy).not.toBe('');
    const meta = page.indexOf('http-equiv="Content-Security-Policy"');
    expect(meta).toBeGreaterThan(page.indexOf('<meta charset'));
    expect(meta).toBeLessThan(page.indexOf('<script'));
    expect(meta).toBeLessThan(page.indexOf('<style'));
    expect(meta).toBeLessThan(page.indexOf('<link'));
  });

  it('runs no script it was not told about: no inline script but the hashed ones, no eval, no plugin objects', () => {
    const scripts = directive('script-src');
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
    expect(scripts).not.toContain('*');
    expect(directive('default-src')).toEqual(["'self'"]);
    expect(directive('object-src')).toEqual(["'none'"]);
    expect(directive('base-uri')).toEqual(["'self'"]);
    // An inline script the rule names is the boot guard, byte for byte.
    const inline = inlineScripts(html);
    expect(inline.length).toBeGreaterThan(0);
    for (const text of inline) {
      const hash = `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
      expect(scripts).toContain(hash);
      expect(scriptHash(text)).toBe(hash);
    }
  });

  it('follows an edit to the boot guard, so the rule is never a step behind the page', () => {
    const edited = html.replace('var RETRY_WINDOW_MS = 60000;', 'var RETRY_WINDOW_MS = 61000;');
    expect(edited).not.toBe(html);
    expect(withContentSecurityPolicy(edited)).not.toBe(page);
    expect(contentSecurityPolicy(inlineScripts(edited).map(scriptHash))).toContain(scriptHash(inlineScripts(edited)[0]));
  });

  it("names the game's own project and Cloudflare's check, and nowhere else outside the page", () => {
    const project = new URL(SUBMISSIONS_URL);
    const check = new URL(TURNSTILE_SCRIPT_URL).origin;
    expect(directive('connect-src')).toEqual(["'self'", 'data:', 'blob:', project.origin, `wss://${project.host}`]);
    expect(directive('script-src')).toContain(check);
    expect(directive('frame-src')).toEqual([check]);
    const elsewhere = policy.match(/https?:\/\/[^\s;]+|wss:\/\/[^\s;]+/g) ?? [];
    expect([...new Set(elsewhere)].sort()).toEqual([check, project.origin, `wss://${project.host}`].sort());
  });

  it('only ever finds inline scripts, never one with a src', () => {
    expect(inlineScripts('<script type="module" src="/src/main.ts"></script><script>a()</script><script async src=x></script>')).toEqual(['a()']);
  });

  it('is written by the plugin the dev server and the build both load', () => {
    const plugin = contentSecurity();
    const transform = plugin.transformIndexHtml as { order: string; handler: (html: string) => string };
    expect(transform.order).toBe('post');
    expect(transform.handler(html)).toBe(page);
    const config = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8');
    expect(config).toMatch(/plugins: \[[^\]]*contentSecurity\(\)/);
  });
});
