// What a page needs told before a stepped film of it is the game as it is played:
// three things keep the wall clock whatever the loop is stepped by.
import { GAME } from '../deploy.mjs';

/** Phaser's tweens, handed the step instead. */
export const tweensKeepStep = (stepMs) =>
  `(() => { const scene = ${GAME}.scene.scenes.find((each) => each.tweens); const proto = Object.getPrototypeOf(scene.tweens); window.__feelStepMs = ${stepMs}; proto.getDelta = () => window.__feelStepMs; return true; })()`;

/**
 * One step at a time from here: `__step(count)` moves the game on by so many
 * frames, the page's own animations - a card dealt, a tile rising - with it, and
 * `__filmMs` is how much of the film has gone by.
 */
export const pageKeepsStep = (stepMs) => `(() => {
  window.__filmMs = 0;
  const held = new WeakSet();
  window.__step = (count) => {
    for (let at = 0; at < count; at += 1) {
      window.__filmMs += ${stepMs};
      ${GAME}.stepFrames(1, ${stepMs});
      for (const each of document.getAnimations()) {
        if (each.playState !== 'running' && !held.has(each)) continue;
        const end = each.effect?.getComputedTiming().endTime ?? Infinity;
        const next = Number(each.currentTime ?? 0) + (held.has(each) ? ${stepMs} : 0);
        held.add(each);
        if (next >= end) { held.delete(each); each.finish(); } else { each.pause(); each.currentTime = next; }
      }
    }
  };
  return true;
})()`;

/**
 * Everything the game asks of the sound, written down with the moment it was
 * asked instead of being sounded: `tools/music/soundtrack.mjs` plays it again,
 * through the game's own player, for the film to be heard.
 */
export const WRITE_DOWN_THE_SOUND = `(() => {
  const audio = window.__audio;
  const kept = (window.__soundtrack = []);
  const keep = (what) => void kept.push({ ms: Math.round(window.__filmMs ?? 0), ...what });
  // What the title asked for as it opened.
  if (audio.themeWanted) keep({ theme: audio.currentTheme, state: audio.themeState });
  audio.activate = async () => true;
  audio.play = (name, options = {}) => { keep({ play: name, options }); return true; };
  audio.playWaking = async (name, options) => audio.play(name, options);
  audio.loadCries = async (dexIds) => keep({ cries: [...dexIds] });
  audio.startTheme = async (theme, state = {}) => keep({ theme, state });
  audio.setThemeState = (state) => keep({ state });
  audio.stopTheme = (dead = false) => keep({ theme: null, ...(dead ? { dead } : {}) });
  audio.prepareTheme = async () => undefined;
  window.__pressed = () => keep({ pressed: true });
  return true;
})()`;
