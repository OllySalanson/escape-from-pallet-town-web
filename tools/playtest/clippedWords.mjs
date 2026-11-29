// Words cut off mid-word: text a box clips at its left or right edge, so part
// of a word is drawn and the rest is not - "THE CLASSIC LO", "+22 AT BAS"
// (the cynic's menu teardown, 28 Nov 2026, row 6).
//
// `clippedWords(selector)` is an expression for `page.evaluate`: it walks
// every run of text inside the first element `selector` matches, measures it,
// and names each one that an ancestor clipping its overflow (overflow other
// than visible) cuts part-way across. A run wholly outside its box - scrolled
// away, or a list's next row - is not cut, it is elsewhere; only a run that is
// partly in view and partly out is a word cut in half. Up and down is left to
// the scroll cues (`MenuOverlay.markScrollCues`), which fold whole rows.
export const clippedWords = (selector) => `(() => {
  const root = document.querySelector(${JSON.stringify(selector)});
  if (!root) return [];
  const cut = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const words = node.textContent.trim();
    const holder = node.parentElement;
    if (!words || !holder || holder.closest('[hidden], .visually-hidden, input, textarea')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const text = range.getBoundingClientRect();
    if (text.width === 0 || text.height === 0) continue;
    for (let box = holder; box && box !== document.documentElement; box = box.parentElement) {
      const style = getComputedStyle(box);
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
      const edge = box.getBoundingClientRect();
      const inView = text.right > edge.left + 1 && text.left < edge.right - 1 && text.bottom > edge.top + 1 && text.top < edge.bottom - 1;
      if (inView && (text.left < edge.left - 1 || text.right > edge.right + 1)) {
        cut.push(words + ' (' + Math.round(Math.max(edge.left - text.left, text.right - edge.right)) + 'px past ' + (box.className || box.tagName).toString().split(' ')[0] + ')');
        break;
      }
    }
  }
  return cut;
})()`;
