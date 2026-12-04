// Draws Oak's red ribbon's pixel pictures: the forked tails, the number's gold
// coin and the cork board's wax seal, as the stylesheet's custom properties.
//
//   node scripts/draw-mission-ribbon.mjs
//
// prints the four `--ribbon-*` lines that `src/style.css` holds under
// "Oak's red ribbon"; paste them over the ones there. Each picture is rows of
// characters, one per game pixel, in the ribbon's own inks, and is drawn at a
// whole number of screen pixels per game pixel (`--u`), so it stays crisp.
// The tails' shape is the one `src/game/ui/missionRibbonArt.ts` paints on Oak's
// wireless. Drawn here; see ASSET_PROVENANCE.md.
const INK = '#3a0c10';
const pal = { k: INK, d: '#8c1c2c', s: '#6c1020', l: '#b0283e', g: '#f0c048', G: '#b8862c', w: '#fff4d8', r: '#c8283c', R: '#e8506a', x: '#9c1c30' };
function svg(rows) {
  const h = rows.length, w = rows[0].length;
  const by = {};
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') (by[c] ??= []).push(`M${x} ${y}h1v1h-1z`); }));
  const paths = Object.entries(by).map(([c, d]) => `%3Cpath fill='${pal[c].replace('#', '%23')}' d='${d.join('')}'/%3E`).join('');
  return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' shape-rendering='crispEdges'%3E${paths}%3C/svg%3E")`;
}
function tail(w, h, depths) {
  const rows = [];
  for (let y = 0; y < h; y += 1) {
    let row = '';
    for (let x = 0; x < w; x += 1) {
      if (y === 0 || y === h - 1) { row += 'k'; continue; }
      const d = depths[y - 1];
      if (x < d) row += '.';
      else if (x === d) row += 'k';
      else if (y === 1 && x > d) row += 'l';
      else if (x >= w - 3) row += 's';
      else row += 'd';
    }
    rows.push(row);
  }
  return rows;
}
const compact = tail(9, 14, [0, 1, 1, 2, 2, 3, 3, 2, 2, 1, 1, 0]);
const full = tail(10, 20, [0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 4, 3, 3, 2, 2, 1, 1, 0]);
const coin = [
  '...kkkkk...',
  '..kgggggk..',
  '.kgwwgggGk.',
  'kgwgggggGGk',
  'kgwgggggGGk',
  'kggggggggGk',
  'kgggggggGGk',
  'kgggggggGGk',
  '.kgggggGGk.',
  '..kGGGGGk..',
  '...kkkkk...',
];
const seal = [
  '..kkkk..',
  '.krRRrk.',
  'krRrrrxk',
  'krrrrrxk',
  'krrxrrxk',
  'krrrrxxk',
  '.kxxxxk.',
  '..kkkk..',
];
console.log(`  --ribbon-tail: ${svg(compact)};`);
console.log(`  --ribbon-tail-full: ${svg(full)};`);
console.log(`  --ribbon-coin: ${svg(coin)};`);
console.log(`  --ribbon-seal: ${svg(seal)};`);
