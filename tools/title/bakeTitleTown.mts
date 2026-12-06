// Cuts the band of Viridian City the title drifts over out of the map and
// writes it to `src/game/ui/generated/titleTown.json`, which the title reads
// instead of building the whole map at boot (`src/game/ui/titleTown.ts`).
//
//   npx vite-node tools/title/bakeTitleTown.mts
//
// Run it after Viridian City or `TITLE_TOWN` changes; `titleTown.test.ts`
// fails until it is. The file is generated: never edit or hand-merge it.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WORLD_MAPS } from '../../src/game/worldMap';
import { TITLE_TOWN } from '../../src/game/ui/titleScenery';
import { cutTitleTown } from '../../src/game/ui/titleTown';

const out = fileURLToPath(new URL('../../src/game/ui/generated/titleTown.json', import.meta.url));
const band = cutTitleTown(WORLD_MAPS[TITLE_TOWN.map]);
// One row of a layer a line, so a change to the town reads as a change to its rows.
const rows = (grid: number[][]) => `[\n${grid.map((row) => `        ${JSON.stringify(row)}`).join(',\n')}\n      ]`;
const text = `{
  "map": ${JSON.stringify(band.map)},
  "top": ${band.top},
  "rows": ${band.rows},
  "width": ${band.width},
  "sources": ${JSON.stringify(band.sources)},
  "layers": [
${band.layers.map((layer) => `    {\n      "name": ${JSON.stringify(layer.name)},\n      "tiles": ${rows(layer.tiles)},\n      "tints": ${rows(layer.tints)}\n    }`).join(',\n')}
  ]
}
`;
writeFileSync(out, text);
console.log(`wrote ${out}: ${band.width} x ${band.rows} tiles, ${band.layers.length} layers`);
