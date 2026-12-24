// For a film of a screen: evaluated in the page, it stops the page's clock, and
// `window.__step(ms)` moves it on. A picture taken after each step is then as far
// from the last as it says, however slow the machine taking them is.

/** The page's clock in our hands: what is drawn by it and what the browser moves by itself, both on by as much. */
export const HOLD_THE_CLOCK = `(() => {
  let at = performance.now();
  performance.now = () => at;
  const beats = [];
  window.setInterval = (run, every) => { beats.push({ run, every, next: at + every }); return -beats.length; };
  const clear = window.clearInterval.bind(window);
  window.clearInterval = (id) => { if (id < 0) beats[-id - 1].run = () => undefined; else clear(id); };
  window.__step = (ms) => {
    at += ms;
    for (const beat of beats) while (beat.next <= at) { beat.next += beat.every; beat.run(); }
    for (const each of document.getAnimations()) {
      if (each.playState !== 'paused') { each.pause(); each.currentTime ??= 0; }
      const ends = each.effect.getComputedTiming().endTime;
      const next = Number(each.currentTime) + ms;
      if (next >= ends) each.finish();
      else each.currentTime = next;
    }
    return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))));
  };
})()`;
