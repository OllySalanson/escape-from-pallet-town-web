// dice.mjs <value|off>: rigs Math.random in the AI player's current page to one value, or puts the real one back.
import { readFileSync } from 'node:fs';
const repo = new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { reattachPage } = await import(`${repo}/tools/playtest/browser.mjs`);
const runs = `${repo}/tools/playtest/ai-player/runs`;
const run = readFileSync(`${runs}/current`, 'utf8').trim();
const session = JSON.parse(readFileSync(`${runs}/${run}/session.json`, 'utf8'));
const page = await reattachPage(session.cdpPort, session.targetId);
const value = process.argv[2];
const expression = value === 'off'
  ? '(window.__realRandom && (Math.random = window.__realRandom), "real")'
  // Only the game's own scenes are rigged (their chunk is gameScenes-*.js): Phaser names its textures with Math.random.
  : `(window.__realRandom = window.__realRandom || Math.random, Math.random = () => (/gameScenes-/.test((new Error().stack || '').split('\\n')[2] || '') ? ${Number(value)} : window.__realRandom()), "rigged ${Number(value)}")`;
console.log(await page.evaluate(expression));
await page.close();
process.exit(0);
