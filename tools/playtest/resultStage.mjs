// What is wrong with where a raid's result stands, asked in the page by
// `lossFrames.mjs` and `resultMoment.mjs`: its stage goes between the screen's
// title and its keys line, and every row of it inside that. For two days in
// December 2026 the stage was laid over the whole screen, so each row was
// "inside" it and YOU WENT DOWN. was half under the title; asking the stage
// about itself alone could never have said so.
export const STAGE_FAULTS = `(() => {
  const stage = document.querySelector('[data-moment-stage]');
  if (!stage) return ['there is no stage'];
  const screen = stage.closest('.px-screen');
  const of = (node) => node.getBoundingClientRect();
  const box = of(stage), title = of(screen.querySelector('.px-title')), keys = of(screen.querySelector('.px-help'));
  const faults = [];
  if (box.top < title.bottom - 0.5) faults.push('the stage starts ' + Math.round(title.bottom - box.top) + ' pixels up under the title');
  if (box.bottom > keys.top + 0.5) faults.push('the stage ends ' + Math.round(box.bottom - keys.top) + ' pixels down over the keys line');
  for (const row of stage.children) {
    const at = of(row);
    if (at.top < Math.max(box.top, title.bottom) - 0.5 || at.bottom > Math.min(box.bottom, keys.top) + 0.5) faults.push(row.className + ' is cut off: it stands from ' + Math.round(at.top) + ' to ' + Math.round(at.bottom) + ', and there is room from ' + Math.round(Math.max(box.top, title.bottom)) + ' to ' + Math.round(Math.min(box.bottom, keys.top)));
  }
  return faults;
})()`;
