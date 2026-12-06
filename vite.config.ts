import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import { assetPacks } from './tools/assetPacks/vitePlugin.ts';
import { contentSecurity } from './tools/contentSecurity/policy.ts';
import { laterScript } from './tools/laterScript/vitePlugin.ts';
import { lowerOwnPriority } from './tools/lowPriority.mjs';

/** The dev server, preview and build run at low CPU priority: `tools/lowPriority.mjs`. */
lowerOwnPriority();

/** GitHub Pages project site: https://ollysalanson.github.io/escape-from-pallet-town-web/ */
export const GITHUB_PAGES_BASE = '/escape-from-pallet-town-web/';

/**
 * The commit a build was made from, so a player's feedback says which code it
 * is about (`src/game/feedback/buildInfo.ts`). CI names it; a local build asks
 * git; a dev server is `dev`.
 */
function buildVersion(): string {
  if (process.env.GITHUB_SHA) {
    return process.env.GITHUB_SHA.slice(0, 7);
  }
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'unknown';
  }
}

export default defineConfig(({ command }) => ({
  base: command === 'build' ? GITHUB_PAGES_BASE : '/',
  // The boot's small pictures, a folder to a file (`src/game/assets/assetPacks.ts`),
  // the page told which files are the game's later script part
  // (`src/game/assets/laterScript.ts`), and the page's content safety rule
  // (`tools/contentSecurity/policy.ts`), last, so it sees the finished page.
  plugins: [assetPacks(), laterScript(), contentSecurity()],
  resolve: {
    // Phaser as built without Matter physics: the game uses no physics engine
    // at all, and the full build carries Matter's 110 KB (33 KB gzipped) in
    // the script the title waits for (6 Dec 2026). Only the bare `phaser`
    // import is bent; a path into the package is left as it is.
    alias: [{ find: /^phaser$/, replacement: 'phaser/dist/phaser-arcade-physics.js' }],
  },
  define:
    command === 'build'
      ? {
          'import.meta.env.VITE_BUILD_VERSION': JSON.stringify(buildVersion()),
          'import.meta.env.VITE_BUILD_DATE': JSON.stringify(`${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`),
        }
      : {},
}));
