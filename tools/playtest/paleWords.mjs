// Words and marks too near the colour they stand on to be read: a price in
// white on its gold tag, the tick that says a thing was kept in the green of
// its own tile (24 Dec 2026). A colour is named once and means another thing
// on the wood floor than on paper, so a pair that read well can stop reading
// with nobody touching it.
//
// `paleWords(selector)` is an expression for `page.evaluate`: it takes every
// run of text, and every mark cut out of a flat colour (a `::before` or
// `::after` with a mask), inside the first element `selector` matches, finds
// the flat colour behind it, and names each pair under 3 to 1 - the least the
// accessibility guidelines ask of large letters and of a mark that means
// something. The colour behind may be a sheet a `::before` or `::after` lays
// under them. What it cannot know it leaves out rather than guess: words with an
// outline or a shadow, words over a picture or a canvas, and a control that is
// switched off.
export const LEAST_CONTRAST = 3;
export const paleWords = (selector) => `(() => {
  const root = document.querySelector(${JSON.stringify(selector)});
  if (!root) return [];
  const rgba = (colour) => {
    const [r, g, b, a = 1] = (/rgba?\\(([^)]*)\\)/.exec(colour)?.[1] ?? '0 0 0 0').split(/[\\s,/]+/).filter(Boolean).map(Number);
    return { r, g, b, a };
  };
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const light = ({ r, g, b }) => {
    const [x, y, z] = [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * x + 0.7152 * y + 0.0722 * z;
  };
  const apart = (one, two) => {
    const [high, low] = [light(one), light(two)].sort((a, b) => b - a);
    return (high + 0.05) / (low + 0.05);
  };
  // The flat colour behind what an element holds, or nothing when there is a picture there or no colour at all.
  const behind = (element) => {
    const veils = [];
    const words = element.getBoundingClientRect();
    const under = (box) => words.left >= box.left - 1 && words.right <= box.right + 1 && words.top >= box.top - 1 && words.bottom <= box.bottom + 1;
    for (let box = element; box; box = box.parentElement) {
      const style = getComputedStyle(box);
      // A canvas or a picture laid under the words: a key's face, a card's art, the disc of a thumb's OK.
      if ([...box.children].some((child) => child !== element && !child.contains(element) && /^(CANVAS|IMG|SVG)$/i.test(child.tagName) && under(child.getBoundingClientRect()))) return undefined;
      // A sheet of the box's own, as large as most of it: a note's paper.
      const size = box.getBoundingClientRect();
      for (const part of ['::before', '::after']) {
        const sheet = getComputedStyle(box, part);
        if (sheet.content === 'none' || sheet.position !== 'absolute' || (sheet.maskImage ?? 'none') !== 'none') continue;
        if (parseFloat(sheet.width) < size.width * 0.8 || parseFloat(sheet.height) < size.height * 0.6) continue;
        if (sheet.backgroundImage !== 'none') return undefined;
        const laid = rgba(sheet.backgroundColor);
        if (laid.a >= 1) return veils.reduceRight((below, veil) => over(veil, below), laid);
      }
      if (style.backgroundImage !== 'none') return undefined;
      const colour = rgba(style.backgroundColor);
      if (colour.a >= 1) return veils.reduceRight((below, veil) => over(veil, below), colour);
      if (colour.a > 0) veils.push(colour);
    }
    return undefined;
  };
  const seen = (element) => {
    if (element.closest('[hidden], .visually-hidden, input, textarea, :disabled, [aria-disabled="true"], .is-inert')) return false;
    for (let box = element; box; box = box.parentElement) {
      const style = getComputedStyle(box);
      if (style.visibility === 'hidden' || Number(style.opacity) < 0.95) return false;
    }
    return true;
  };
  const named = (element) => '.' + (element.getAttribute('class') || element.tagName).trim().split(/\\s+/).join('.');
  const pale = new Set();
  const judge = (what, ink, ground, element) => {
    if (!ground || ink.a === 0) return;
    const ratio = apart(over(ink, ground), ground);
    if (ratio < ${LEAST_CONTRAST}) pale.add(what + ' ' + ratio.toFixed(1) + ' to 1 (' + named(element) + ')');
  };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const words = node.textContent.trim();
    const holder = node.parentElement;
    if (!words || !holder || !seen(holder)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    if (range.getBoundingClientRect().width === 0) continue;
    const style = getComputedStyle(holder);
    if (style.textShadow !== 'none' || parseFloat(style.webkitTextStrokeWidth) > 0) continue;
    judge('"' + words.replace(/\\s+/g, ' ').slice(0, 40) + '"', rgba(style.color), behind(holder), holder);
  }
  for (const element of root.querySelectorAll('*')) {
    for (const part of ['::before', '::after']) {
      const style = getComputedStyle(element, part);
      if (style.content === 'none' || (style.maskImage ?? 'none') === 'none' || parseFloat(style.width) === 0 || Number(style.opacity) < 0.95 || !seen(element)) continue;
      // A mark's own plate, when it has one, is the other half of the pair.
      const plate = part === '::after' ? getComputedStyle(element, '::before') : undefined;
      const plated = plate && plate.content !== 'none' && (plate.maskImage ?? 'none') === 'none' && plate.position === 'absolute' && rgba(plate.backgroundColor).a >= 1;
      // One hung outside its element stands on whatever is there: the tick over a paid pip is on the POKéDEX's casing, not on the pip.
      const [middle, centre] = [parseFloat(style.left) + parseFloat(style.width) / 2, parseFloat(style.top) + parseFloat(style.height) / 2];
      const outside = style.position === 'absolute' && (middle < 0 || centre < 0 || middle > element.offsetWidth || centre > element.offsetHeight);
      judge('a mark', rgba(style.backgroundColor), plated ? rgba(plate.backgroundColor) : behind(outside && element.parentElement ? element.parentElement : element), element);
    }
  }
  return [...pale];
})()`;
