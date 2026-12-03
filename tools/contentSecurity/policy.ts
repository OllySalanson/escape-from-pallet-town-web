// The page's content safety rule: a Content-Security-Policy written into
// index.html as a meta tag, by the dev server and the build alike.
//
// The security review of 3 Dec 2026 (F6) found the page had none, and GitHub
// Pages can send no headers. With one, a stored value that did slip into a
// screen as markup (F2) could not run: the browser runs only the game's own
// scripts, Cloudflare's bot check, and the one inline script whose exact text
// is hashed here (the boot guard in index.html). The rule names every other
// place the game talks to - the game's Supabase project, Cloudflare's check -
// so nothing a stranger's markup asks for can be fetched from anywhere else.
//
// It is worked out from the page as built, never typed by hand: every inline
// script is hashed as it stands, so an edit to the boot guard is always in the
// rule. `policy.test.ts` holds it to that, and `tools/playtest/botCheck.mjs`
// (`--port`, `--phone`) plays the game, the map sender and the bot check under
// it and fails on any violation.
//
// What a meta tag cannot do: `frame-ancestors` (who may put the game in a
// frame) and the other safety headers need a host that sends headers, which
// comes with the game's own web address (the review's F1).
import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';
import { SUBMISSIONS_URL, TURNSTILE_SCRIPT_URL } from '../../src/game/maker/submitConfig.ts';

/** The game's Supabase project, for its API and for the harbour's live channel. */
const PROJECT = new URL(SUBMISSIONS_URL);
/** Cloudflare's bot check: its script, and the frame it draws the check in. */
const BOT_CHECK = new URL(TURNSTILE_SCRIPT_URL).origin;

/** Every inline script's text - a `<script>` with no `src` - exactly as the browser will hash it. */
export function inlineScripts(html: string): string[] {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, attributes]) => !/\bsrc\s*=/i.test(attributes))
    .map(([, , text]) => text);
}

/** A script's hash as a policy names it. */
export function scriptHash(text: string): string {
  return `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;
}

/** The rule, given the hashes of the page's inline scripts. */
export function contentSecurityPolicy(inlineScriptHashes: readonly string[]): string {
  const directives: Record<string, readonly string[]> = {
    'default-src': ["'self'"],
    // No 'unsafe-inline' and no 'unsafe-eval': an injected <script> or
    // onerror= is refused.
    'script-src': ["'self'", ...inlineScriptHashes, BOT_CHECK],
    // Screens set style attributes in their markup, and the dev server adds
    // the stylesheet as <style>: style may be inline. It cannot run anything.
    'style-src': ["'self'", "'unsafe-inline'"],
    // Phaser's own textures are data: images; the boot's packed pictures are
    // handed out as blob: addresses (`assets/unpackedFiles.ts`), and Phaser's
    // loader fetches them.
    'img-src': ["'self'", 'data:', 'blob:'],
    'connect-src': ["'self'", 'data:', 'blob:', PROJECT.origin, `wss://${PROJECT.host}`],
    // The console's game carries its face as a data: font.
    'font-src': ["'self'", 'data:'],
    // The FEEDBACK tab plays back the clips it recorded.
    'media-src': ["'self'", 'blob:', 'data:'],
    'worker-src': ["'self'", 'blob:'],
    'frame-src': [BOT_CHECK],
    'manifest-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
  };
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ');
}

/**
 * The page with its rule in place: a meta tag straight after the charset, so
 * it is in force before the first script and stylesheet the page holds.
 */
export function withContentSecurityPolicy(html: string): string {
  const charset = /<meta charset="[^"]*"\s*\/?>/i.exec(html);
  if (!charset) {
    throw new Error('index.html has no <meta charset> for the content safety rule to follow.');
  }
  const policy = contentSecurityPolicy(inlineScripts(html).map(scriptHash));
  const at = charset.index + charset[0].length;
  return `${html.slice(0, at)}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />${html.slice(at)}`;
}

/** Writes the rule into index.html, in the dev server and the build alike, after every other change to the page. */
export function contentSecurity(): Plugin {
  return {
    name: 'eptw-content-security',
    transformIndexHtml: {
      order: 'post',
      handler: withContentSecurityPolicy,
    },
  };
}
