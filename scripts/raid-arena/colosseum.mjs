// THE RAID ARENA, outside: a colosseum, painted a pixel at a time.
//
// Drawn on import; `scripts/draw-raid-arena.mjs` lays it on the sheet.
//
// It is real geometry, not a drawing of one: a round building of stepped
// stands round a pit, seen the way FireRed sees a town (straight down the
// map's columns, rows squashed), ray-marched per pixel through its own height
// field so every curve, every tier and what hides what is true. Then it is
// painted in FireRed's conventions: one warm stone ramp (the great hall's own,
// lifted for daylight), an ordered dither in sixteenths, a hard one-pixel
// outline, the light from the top left.
//
// 23 tiles wide and 14 tall, centred on a tile, so it stands on the grid and
// is symmetric to the pixel; the tunnel mouth is the three middle tiles of its
// bottom row.
import { image, set, alpha, mix, ramp, dither, scatter, fbm, gba } from './px.mjs';

const TILE = 16;
const W = 23 * TILE; // 368
const H = 15 * TILE; // 240: a tile of sky for the far flags
const CX = W / 2; // 184: the line between pixels 183 and 184

// The building, in world pixels.
const R = 182; // outer face
const KR = 0.38; // how much the map squashes a circle's depth
const Z_WALK = 72; // the walk round the top
const Z_TOP = 77; // the parapet's top
const PARAPET_IN = R - 3;
const WALK_IN = R - 12;
const STAND_IN = 86; // the lowest tier's inner edge
const TIERS = 8;
const FLOOR_Z = 11;
const KERB_OUT = 70;
const PIT_R = 64;
const GROUND_Y = 167; // screen row of the ground's centre

// Ramps (15-bit colours, as the GBA draws them).
const SAND = [
  [56, 32, 40],
  [96, 56, 48],
  [136, 88, 64],
  [168, 120, 80],
  [200, 152, 104],
  [224, 180, 128],
  [236, 204, 152],
  [244, 224, 184],
  [248, 240, 208],
].map(gba);
const OUTLINE = gba([48, 32, 40]);
const SHADOW_IN = gba([32, 24, 40]); // inside an arch
const SHADOW_DEEP = gba([16, 16, 32]);
const RED = [gba([112, 24, 32]), gba([168, 32, 40]), gba([208, 64, 56]), gba([232, 104, 88])];
const GOLD = [gba([120, 72, 24]), gba([176, 120, 40]), gba([232, 176, 56]), gba([248, 224, 120]), gba([248, 248, 200])];
const IRON = [gba([24, 24, 40]), gba([56, 56, 72]), gba([96, 96, 112])];
const FLAME = [gba([200, 48, 24]), gba([240, 120, 32]), gba([248, 200, 64]), gba([248, 248, 200])];
const CROWD = [
  [216, 64, 56],
  [64, 112, 200],
  [232, 200, 72],
  [88, 168, 88],
  [232, 232, 232],
  [200, 112, 192],
  [240, 144, 64],
  [96, 72, 56],
].map(gba);

/** The height of the building at a world point (x right, y towards the viewer). */
function heightAt(wx, wy) {
  const r = Math.hypot(wx, wy);
  if (r > R) return 0;
  if (r >= PARAPET_IN) return Z_TOP;
  if (r >= WALK_IN) return Z_WALK;
  if (r >= STAND_IN) {
    const step = (WALK_IN - STAND_IN) / TIERS;
    const k = Math.min(TIERS - 1, Math.floor((r - STAND_IN) / step));
    return FLOOR_Z + 4 + (k + 1) * ((Z_WALK - 4 - FLOOR_Z - 4) / TIERS);
  }
  if (r >= KERB_OUT) return FLOOR_Z;
  if (r >= PIT_R) return FLOOR_Z + 2; // the rail round the pit
  return FLOOR_Z - 1; // the portal's face
}

function partAt(wx, wy) {
  const r = Math.hypot(wx, wy);
  if (r > R) return 'ground';
  if (r >= PARAPET_IN) return 'parapet';
  if (r >= WALK_IN) return 'walk';
  if (r >= STAND_IN) return 'stand';
  if (r >= KERB_OUT) return 'floor';
  if (r >= PIT_R) return 'rail';
  return 'pit';
}

/** What the eye meets through a screen pixel. */
function castRay(px, py) {
  const wx = px + 0.5 - CX;
  const sy = py + 0.5 - GROUND_Y;
  let prevH = 0;
  let prevY = R + 4;
  for (let wy = R + 4; wy >= -R - 4; wy -= 0.2) {
    const z = KR * wy - sy;
    if (z < -60) return null;
    const h = heightAt(wx, wy);
    if (h >= z) {
      const part = partAt(wx, wy);
      if (part === 'pit') {
        // The portal's face, flat across the hole.
        return { kind: 'pit', wx, wy, z };
      }
      const face = h > prevH + 0.01 && prevH < z + 0.2 && z < h - 0.05;
      if (part === 'ground') return null;
      return { kind: face ? 'face' : 'top', part, wx, wy, z, h, prevPart: partAt(wx, prevY) };
    }
    if (z < 0 && h === 0 && Math.hypot(wx, wy) > R) {
      // Hit the ground in front of the building.
      return null;
    }
    prevH = h;
    prevY = wy;
  }
  return null;
}

// The front's bays: the tunnel mouth in the middle, seven arches either side.
const DOOR_HALF = 0.17; // radians either side of the front's middle
const SIDE_BAYS = 7;
const SIDE_SPAN = (Math.PI / 2 - DOOR_HALF) / SIDE_BAYS;

function bayOf(phi) {
  // phi: 0 at the right end, PI/2 at the front's middle, PI at the left end.
  const off = phi - Math.PI / 2;
  if (Math.abs(off) <= DOOR_HALF) return { index: 0, u: (off + DOOR_HALF) / (2 * DOOR_HALF), span: 2 * DOOR_HALF };
  const along = Math.abs(off) - DOOR_HALF;
  const k = Math.min(SIDE_BAYS - 1, Math.floor(along / SIDE_SPAN));
  const u = (along - k * SIDE_SPAN) / SIDE_SPAN;
  return { index: (k + 1) * Math.sign(off), u: off > 0 ? 1 - u : u, span: SIDE_SPAN };
}

// Heights on the outer face.
const PLINTH = 5;
const ARCADE_SPRING = 24; // where the ground arches start to curve
const CORNICE_1 = 38;
const ARCADE2_SPRING = 50;
const CORNICE_2 = 62;
const ATTIC = 66;
const DOOR_SPRING = 30;

/** Paints the outer face at angle phi, height z, with the screen x of the pixel. */
function paintFace(phi, z, x, y) {
  const lean = -Math.cos(phi); // +1 facing the light at the left end, -1 the right
  const facing = Math.sin(phi); // 1 straight at the viewer, 0 edge on
  let level = 4.4 + lean * 1.1 - (1 - facing) * 0.9;
  const bay = bayOf(phi);
  const bayPx = R * bay.span * Math.max(0.05, facing); // how wide the bay looks
  const s = (bay.u - 0.5) * bayPx; // across the bay, in screen pixels
  const worldHalf = (R * bay.span) / 2; // its true half-width
  const edgeLight = bay.u < 0.12 ? 0.6 : bay.u > 0.88 ? -0.5 : 0; // pilasters stand proud
  // Weathering: streaks down from the cornices and a few stains.
  const grime = fbm(x / 9, y / 3, 7, 3);

  if (z >= Z_TOP - 1) return ramp(SAND, level + 1.6, x, y); // parapet's lip
  if (z >= Z_WALK) {
    // The parapet: a low wall with merlons cut along the top.
    return ramp(SAND, level + 0.4 - (z < Z_WALK + 1 ? 0.8 : 0), x, y);
  }

  // The tunnel mouth.
  if (bay.index === 0) {
    const half = 24; // screen pixels: three tiles across
    const sx = x + 0.5 - CX;
    const inArch = Math.abs(sx) < half && (z < DOOR_SPRING || (sx / half) ** 2 + ((z - DOOR_SPRING) / half) ** 2 < 1);
    const inFrame = Math.abs(sx) < half + 4 && (z < DOOR_SPRING || (sx / (half + 4)) ** 2 + ((z - DOOR_SPRING) / (half + 4)) ** 2 < 1);
    if (inArch) return { tunnel: true, sx, z };
    if (inFrame) {
      // Voussoirs round the arch: blocks with dark joints, the keystone gold.
      const ang = Math.atan2(z - DOOR_SPRING, sx);
      if (z > DOOR_SPRING + half - 3 && Math.abs(sx) < 5) {
        // The keystone: a small gold ball, the one emblem every Gym in Kanto wears.
        const kz = z - (DOOR_SPRING + half + 1);
        const d = Math.hypot(sx, kz);
        if (d < 3.6) return kz > 0.4 ? ramp(RED, 2.4 - sx * 0.2, x, y) : Math.abs(kz) <= 0.4 ? OUTLINE : gba([240, 240, 240]);
        return ramp(GOLD, 2.6 - (z % 3 === 0 ? 0.8 : 0), x, y);
      }
      const block = Math.floor(((ang + Math.PI) / Math.PI) * 16);
      const joint = Math.abs(((ang + Math.PI) / Math.PI) * 16 - block - 0.5) > 0.42;
      return ramp(SAND, level + 1.3 - (joint ? 1.8 : 0) + (sx < 0 ? 0.3 : -0.3), x, y);
    }
  }

  if (z < PLINTH) return ramp(SAND, level - 1.2 + (z >= PLINTH - 1 ? 1.2 : 0), x, y);

  // Cornices: a lit top edge, a shadow beneath.
  for (const c of [CORNICE_1, CORNICE_2]) {
    if (z >= c && z < c + 4) {
      const t = z - c;
      const shade = t === 3 ? 1.7 : t === 2 ? 0.9 : t === 1 ? 0.2 : -1.5;
      return ramp(SAND, level + shade, x, y);
    }
  }

  if (z >= ATTIC) {
    // The attic: pilasters and small square windows.
    const win = Math.abs(s) < bayPx * 0.18 && z > ATTIC + 1 && z < Z_WALK - 1;
    if (win && bay.index !== 0) return z < ATTIC + 3 ? SHADOW_DEEP : SHADOW_IN;
    return ramp(SAND, level + edgeLight * 0.6 - grime * 0.5, x, y);
  }

  // The two arcades.
  const lower = z < CORNICE_1;
  const spring = lower ? ARCADE_SPRING : ARCADE2_SPRING;
  const bottom = lower ? PLINTH : CORNICE_1 + 4;
  const ratio = lower ? 0.34 : 0.3;
  const a = bayPx * ratio;
  const aw = worldHalf * ratio * 2;
  const opening = Math.abs(s) < a && z >= bottom && (z < spring || (s / a) ** 2 + ((z - spring) / aw) ** 2 < 1);
  if (opening) {
    return { arch: true, lower, s: s / a, depth: (z - bottom) / (spring + aw - bottom), index: bay.index };
  }
  // The arch's own rim of lit stone.
  const rimA = a + 1.2;
  const rim = Math.abs(s) < rimA && z >= bottom && (z < spring || (s / rimA) ** 2 + ((z - spring) / (aw + 1.5)) ** 2 < 1);
  if (rim) return ramp(SAND, level + (s < 0 ? 1.2 : -0.9), x, y);
  // Half-columns between the arches.
  const col = Math.abs(bay.u - 0.5) > 0.44;
  return ramp(SAND, level + edgeLight + (col ? 0.3 : 0) - grime * 0.7, x, y);
}

function crowdAt(x, y, tierRow) {
  // People in the far stands: two pixels tall, a head and a body.
  const seat = scatter(Math.floor(x / 2), tierRow, 11);
  return seat;
}

const sheet = image(W, H);
const kinds = new Array(W * H).fill(null);

for (let py = 0; py < H; py += 1) {
  for (let px = 0; px < W; px += 1) {
    const hit = castRay(px, py);
    kinds[py * W + px] = hit;
  }
}

// Which tier a top or face belongs to, for the seats' rows.
function tierOf(wx, wy) {
  const r = Math.hypot(wx, wy);
  const step = (WALK_IN - STAND_IN) / TIERS;
  return Math.min(TIERS - 1, Math.floor((r - STAND_IN) / step));
}

for (let py = 0; py < H; py += 1) {
  for (let px = 0; px < W; px += 1) {
    const hit = kinds[py * W + px];
    if (!hit) continue;
    const r = Math.hypot(hit.wx, hit.wy);
    const phi = Math.atan2(hit.wy, hit.wx);
    let colour;
    if (hit.kind === 'pit') {
      colour = [0, 0, 0];
      set(sheet, px, py, colour);
      continue;
    }
    if (hit.kind === 'face' && hit.part === 'parapet' && r > R - 1.5) {
      const painted = paintFace(phi, hit.z, px, py);
      if (painted.tunnel || painted.arch) {
        kinds[py * W + px] = { ...hit, paint: painted };
        set(sheet, px, py, SHADOW_IN);
        continue;
      }
      colour = painted;
    } else if (hit.part === 'parapet') {
      // The top of the outer parapet and its inner face.
      colour = hit.kind === 'top' ? ramp(SAND, 6.6 - (phi > 0 ? 0.6 : 0), px, py) : ramp(SAND, 3.4, px, py);
      // Merlons: notches along the far parapet's top.
      if (hit.kind === 'top' && phi < 0) {
        const notch = Math.floor(((phi + Math.PI) / Math.PI) * 64) % 2 === 0;
        if (notch) colour = ramp(SAND, 5.2, px, py);
      }
    } else if (hit.part === 'walk') {
      colour = hit.kind === 'top' ? ramp(SAND, 5.6 + 0.4 * Math.cos(phi + 2.4), px, py) : ramp(SAND, 2.6, px, py);
    } else if (hit.part === 'stand') {
      const t = tierOf(hit.wx, hit.wy);
      if (hit.kind === 'face') {
        // A riser, facing in: dark, with the seats' own edge.
        colour = ramp(SAND, 2.2 + t * 0.12, px, py);
      } else {
        colour = ramp(SAND, 4.6 + t * 0.12 + (phi < 0 ? 0.2 : -0.5), px, py);
      }
      // Aisles: lighter steps running down the stands every so often.
      const aisle = Math.abs(((((phi + Math.PI) / (Math.PI * 2)) * 24) % 1) - 0.5) < 0.04;
      if (aisle) colour = ramp(SAND, hit.kind === 'face' ? 4.4 : 6.2, px, py);
    } else if (hit.part === 'floor') {
      colour = ramp(SAND, 5.2 + 0.6 * fbm(px / 6, py / 3, 3, 2), px, py);
    } else if (hit.part === 'rail') {
      colour = hit.kind === 'top' ? ramp(SAND, 6.8, px, py) : ramp(SAND, 2.4, px, py);
    } else {
      colour = ramp(SAND, 4, px, py);
    }
    set(sheet, px, py, colour);
  }
}

// --- The portal, through the hole ------------------------------------------
// What the hall's pit shows: the vale under the portal's cloud, darkening to
// its edge, with the glow coming off it in dithered rings.
for (let py = 0; py < H; py += 1) {
  for (let px = 0; px < W; px += 1) {
    const hit = kinds[py * W + px];
    if (!hit || hit.kind !== 'pit') continue;
    const r = Math.hypot(hit.wx, hit.wy) / PIT_R;
    const cloud = fbm(hit.wx / 22 + 3, hit.wy / 22 + 1, 41, 4);
    const land = fbm(hit.wx / 14, hit.wy / 14, 5, 3);
    let c;
    if (cloud > 0.56) c = cloud > 0.66 ? [232, 240, 248] : dither((cloud - 0.56) * 10, px, py) ? [200, 216, 240] : [152, 176, 216];
    else if (land > 0.5) c = dither(land - 0.5 + 0.4, px, py) ? [72, 120, 72] : [56, 96, 64];
    else c = [40, 72, 136];
    // Darker to the rim: the hole is deep.
    const edge = Math.max(0, (r - 0.72) / 0.28);
    if (dither(edge * 0.9, px, py)) c = [24, 32, 72];
    if (r > 0.97) c = [16, 16, 40];
    set(sheet, px, py, gba(c));
  }
}

// The glow off the portal onto the floor and the far stands, in sixteenths.
for (let py = 0; py < H; py += 1) {
  for (let px = 0; px < W; px += 1) {
    const hit = kinds[py * W + px];
    if (!hit || hit.kind === 'pit' || hit.paint) continue;
    if (hit.part === 'parapet' && hit.kind === 'face' && Math.hypot(hit.wx, hit.wy) > R - 1.5) continue;
    const d = Math.hypot(hit.wx, hit.wy);
    if (d > 130) continue;
    const g = Math.max(0, 1 - (d - PIT_R) / 66);
    if (dither(g * 0.55, px, py)) mix(sheet, px, py, [200, 224, 248], 0.35);
  }
}

// --- The crowd, in the far stands -------------------------------------------
// Drawn as its own layers, so the board can fill the stands as a save grows:
// a few faithful on a first visit, a full house by the hundredth.
const CROWD_LEVELS = [0.16, 0.4, 0.72];
const crowdLayers = CROWD_LEVELS.map(() => image(W, H));
for (let py = 0; py < H; py += 1) {
  for (let px = 0; px < W; px += 2) {
    const hit = kinds[py * W + px];
    if (!hit || hit.part !== 'stand' || hit.kind !== 'top') continue;
    if (hit.wy > -14) continue; // only the far half faces us
    const t = tierOf(hit.wx, hit.wy);
    if (t > 9) continue;
    const below = kinds[(py + 1) * W + px];
    if (!below || below.kind !== 'face' || below.part !== 'stand') continue;
    // Favour the middle of the far stands: the best seats fill first.
    const middle = 1 - Math.min(1, Math.abs(hit.wx) / 150);
    const seat = scatter(Math.floor(px / 2), py, 5) * (1.15 - middle * 0.3);
    const shirt = CROWD[Math.floor(scatter(px, py, 9) * CROWD.length)];
    const skin = scatter(px, py, 13) > 0.45 ? gba([248, 200, 160]) : gba([176, 120, 80]);
    CROWD_LEVELS.forEach((level, i) => {
      if (seat > level) return;
      const layer = crowdLayers[i];
      set(layer, px, py, shirt);
      set(layer, px + 1, py, scatter(px, py, 17) > 0.5 ? shirt : gba([shirt[0] * 0.75, shirt[1] * 0.75, shirt[2] * 0.75]));
      set(layer, px, py - 1, skin);
      if (scatter(px, py, 21) > 0.6) set(layer, px + 1, py - 1, gba([96, 64, 48]));
    });
  }
}

// --- The tunnel mouth and the arches ---------------------------------------
for (let py = 0; py < H; py += 1) {
  for (let px = 0; px < W; px += 1) {
    const hit = kinds[py * W + px];
    if (!hit || !hit.paint) continue;
    const p = hit.paint;
    if (p.tunnel) {
      // A long tunnel under the south stands: dark, the runner going in, and
      // at its far end the great doors standing open on the portal's light.
      const depth = 1 - p.z / 54; // 1 at the floor, 0 at the crown
      const sx = p.sx;
      let c = SHADOW_DEEP;
      // The tunnel's walls catch a little torchlight near the mouth.
      if (Math.abs(sx) > 18 && p.z < 30) c = dither((Math.abs(sx) - 18) / 8, px, py) ? gba([72, 48, 48]) : SHADOW_IN;
      // The far end: a small arch of light, the doors' gap.
      const farHalf = 9;
      const farTop = 22;
      if (Math.abs(sx) < farHalf && p.z < farTop + 6 && (p.z < farTop || (sx / farHalf) ** 2 + ((p.z - farTop) / 6) ** 2 < 1)) {
        const inner = Math.abs(sx) < 3;
        c = inner ? gba([248, 248, 216]) : dither(1 - Math.abs(sx) / farHalf, px, py) ? gba([216, 232, 248]) : gba([120, 152, 200]);
        // The two great doors, ajar: dark leaves either side of the gap.
        if (Math.abs(sx) >= 3 && Math.abs(sx) < farHalf - 1 && p.z < farTop + 2) c = Math.abs(sx) < 4 ? gba([248, 216, 120]) : gba([88, 48, 32]);
      }
      // The portcullis, raised: iron bars down from the crown, spiked.
      if (p.z > 43 && Math.abs(sx) < 23) {
        const bar = ((Math.round(sx + 24) % 6) + 6) % 6 === 0;
        const rail = Math.abs(p.z - 49) < 0.6;
        if (bar || rail) c = p.z < 44.5 ? IRON[2] : IRON[1];
        if (bar && p.z < 44.5) c = IRON[2];
      }
      // The red runner, narrowing into the dark.
      const runnerHalf = 7 - (p.z / 12) * 4;
      if (p.z < 12 && Math.abs(sx) < runnerHalf) {
        c = Math.abs(sx) > runnerHalf - 1.2 ? GOLD[1] : ramp(RED, 1.6 - p.z * 0.12, px, py);
      }
      set(sheet, px, py, c);
    } else if (p.arch) {
      // An arch: dark inside, a lit inner edge on the side the light comes from.
      let c = p.depth > 0.9 ? SHADOW_DEEP : SHADOW_IN;
      if (p.s < -0.72) c = gba([88, 64, 56]);
      if (p.lower) {
        // The ground arches are the beasts' gates: torchlight low down behind
        // iron bars, a cross-rail near the top, the bars' tips catching the light.
        if (p.depth < 0.55 && dither(0.5 - p.depth * 0.8, px, py)) c = gba([120, 64, 48]);
        const across = (p.s + 1) * 0.5; // 0..1 across the opening
        const barCount = 4;
        const onBar = Math.abs(((across * barCount) % 1) - 0.5) > 0.36 && across > 0.08 && across < 0.92;
        const rail = Math.abs(p.depth - 0.62) < 0.035;
        if (onBar || rail) c = p.s < 0 ? IRON[2] : IRON[1];
        if (rail && onBar) c = IRON[2];
      }
      set(sheet, px, py, c);
    }
  }
}

// --- Outline ---------------------------------------------------------------
// The one-pixel ink round the building's silhouette, inside its edge.
const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && alpha(sheet, x, y) > 0;
const edge = [];
for (let py = 0; py < H; py += 1) {
  for (let px = 0; px < W; px += 1) {
    if (!solid(px, py)) continue;
    if (!solid(px - 1, py) || !solid(px + 1, py) || !solid(px, py - 1) || !solid(px, py + 1)) edge.push([px, py]);
  }
}
for (const [x, y] of edge) set(sheet, x, y, OUTLINE);

// A dark line where the outer face meets the top, and under the parapet.
for (let py = 1; py < H; py += 1) {
  for (let px = 0; px < W; px += 1) {
    const hit = kinds[py * W + px];
    const up = kinds[(py - 1) * W + px];
    if (!hit || !up) continue;
    const faceHere = hit.kind === 'face' && hit.part === 'parapet' && Math.hypot(hit.wx, hit.wy) > R - 1.5;
    const faceUp = up.kind === 'face' && up.part === 'parapet' && Math.hypot(up.wx, up.wy) > R - 1.5;
    if (faceHere && !faceUp) set(sheet, px, py - 1, OUTLINE);
  }
}

// --- Torches, banners, the crest -------------------------------------------
const frontY = (x) => {
  // Screen row of the facade's foot at screen column x.
  const wx = x + 0.5 - CX;
  if (Math.abs(wx) > R) return null;
  const wy = Math.sqrt(R * R - wx * wx);
  return Math.round(GROUND_Y + KR * wy);
};

function torch(x, zBase) {
  // A wall torch: an iron bracket and a burning head - the kind pulled off the wall.
  const foot = frontY(x);
  const y = foot - zBase;
  set(sheet, x, y + 3, IRON[0]);
  set(sheet, x, y + 2, IRON[1]);
  set(sheet, x, y + 1, IRON[2]);
  set(sheet, x - 1, y + 4, IRON[0]);
  set(sheet, x + 1, y + 4, IRON[0]);
  set(sheet, x, y + 4, IRON[1]);
  set(sheet, x - 1, y, gba([96, 56, 32]));
  set(sheet, x, y, gba([136, 88, 48]));
  set(sheet, x + 1, y, gba([96, 56, 32]));
  // The flame (one frame of it; the board flickers it).
  set(sheet, x - 1, y - 1, FLAME[0]);
  set(sheet, x, y - 1, FLAME[2]);
  set(sheet, x + 1, y - 1, FLAME[1]);
  set(sheet, x, y - 2, FLAME[3]);
  set(sheet, x - 1, y - 2, FLAME[1]);
  set(sheet, x, y - 3, FLAME[2]);
  set(sheet, x + 1, y - 3, FLAME[0]);
  set(sheet, x, y - 4, FLAME[1]);
}

function banner(x, top, length, width) {
  // Red cloth from the cornice, a gold ring on it, a fringed foot.
  for (let dy = 0; dy < length; dy += 1) {
    for (let dx = 0; dx < width; dx += 1) {
      const left = dx === 0;
      const right = dx === width - 1;
      let c = left ? RED[2] : right ? RED[0] : RED[1];
      if (dy === 0) c = GOLD[1];
      if (dy === length - 1 && (dx % 2 === 1)) continue;
      set(sheet, x + dx, top + dy, c);
    }
  }
  // The emblem: a ring with a dot, as the hall's banners have.
  const cxB = x + Math.floor(width / 2);
  const cyB = top + Math.floor(length * 0.45);
  for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    if (width >= 5) set(sheet, cxB + ox - (width % 2 === 0 ? 1 : 0), cyB + oy, GOLD[2]);
  }
  set(sheet, cxB - (width % 2 === 0 ? 1 : 0), cyB, GOLD[3]);
}

// Banners hang in the upper arches nearest the tunnel, three each side.
for (const side of [-1, 1]) {
  for (let k = 1; k <= 3; k += 1) {
    const phi = Math.PI / 2 - side * (DOOR_HALF + (k - 0.5) * SIDE_SPAN);
    const wx = R * Math.cos(phi);
    const x = Math.round(CX + wx);
    const foot = frontY(x);
    const top = foot - CORNICE_2 + 1;
    const width = k === 1 ? 7 : k === 2 ? 6 : 5;
    banner(x - Math.floor(width / 2), top, 18 - k, width);
  }
}

// Torches either side of the tunnel and on the first piers out.
for (const side of [-1, 1]) {
  torch(Math.round(CX + side * 33) - (side > 0 ? 1 : 0), 26);
  const phi = Math.PI / 2 - side * (DOOR_HALF + SIDE_SPAN);
  torch(Math.round(CX + R * Math.cos(phi)) - (side > 0 ? 1 : 0), 22);
  const phi2 = Math.PI / 2 - side * (DOOR_HALF + 2 * SIDE_SPAN);
  torch(Math.round(CX + R * Math.cos(phi2)) - (side > 0 ? 1 : 0), 22);
}

// (The great crest stood on the parapet and hid the portal: the tablet and the keystone say it now.)
if (false) {
  const cxC = CX - 0.5;
  const foot = frontY(Math.floor(CX));
  const cyC = foot - 86; // standing on the parapet, over the tunnel
  const rad = 9.5;
  for (let y = Math.floor(cyC - rad - 2); y <= cyC + rad + 2; y += 1) {
    for (let x = Math.floor(cxC - rad - 2); x <= cxC + rad + 2; x += 1) {
      const d = Math.hypot(x + 0.5 - (cxC + 0.5), y + 0.5 - cyC);
      if (d > rad + 1.5) continue;
      let c;
      if (d > rad + 0.5) c = OUTLINE;
      else if (d > rad - 1.5) c = ramp(GOLD, 2.6 - (x - cxC) * 0.08 - (y - cyC) * 0.08, x, y);
      else {
        // A ball: red over white, the band and the button gold.
        const top = y + 0.5 < cyC - 0.5;
        const band = Math.abs(y + 0.5 - cyC) < 1.2;
        c = top ? ramp(RED, 2 - (x - cxC) * 0.06 - (y - cyC + 6) * 0.08, x, y) : ramp([gba([176, 176, 184]), gba([216, 216, 224]), gba([248, 248, 248])], 1.6 - (x - cxC) * 0.06, x, y);
        if (band) c = OUTLINE;
        if (d < 3.2) c = d < 2 ? GOLD[3] : OUTLINE;
      }
      set(sheet, x, y, c);
    }
  }
  // Wings of laurel either side of the crest, in gold.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i += 1) {
      const x = Math.round(cxC + side * (rad + 3 + i * 1.6));
      const y = Math.round(cyC + 1 - i * 0.9 + (i % 2));
      set(sheet, x, y, GOLD[2]);
      set(sheet, x, y + 1, GOLD[1]);
      set(sheet, x + side, y - 1, GOLD[3]);
    }
  }
}

// Flagpoles round the top: a mast and a pennant every few bays.
for (const phiDeg of [200, 225, 250, 270, 290, 315, 340, 160, 135, 45, 20]) {
  const phi = (phiDeg * Math.PI) / 180;
  const wx = (R - 1.5) * Math.cos(phi);
  const wy = (R - 1.5) * Math.sin(phi);
  const x = Math.round(CX + wx - 0.5);
  const yTop = Math.round(GROUND_Y + KR * wy - Z_TOP);
  const front = wy > 0;
  const mast = front ? 12 : 14;
  for (let i = 1; i <= mast; i += 1) set(sheet, x, yTop - i, i === mast ? GOLD[3] : IRON[1]);
  set(sheet, x + 1, yTop - 1, IRON[0]);
  // The pennant, streaming east.
  const pen = phiDeg % 50 === 0 ? GOLD : RED;
  for (let i = 0; i < 6; i += 1) {
    for (let j = 0; j <= (5 - i) >> 1; j += 1) {
      set(sheet, x + 1 + i, yTop - mast + 1 + j, j === 0 ? pen[3 > pen.length - 1 ? 2 : 3] : pen[1]);
    }
  }
}

// --- Weathering --------------------------------------------------------------
// Ivy and moss up from the foot, thicker towards the ends where nobody sweeps,
// and the odd crack in a pier: it is old.
const MOSS = [gba([32, 72, 40]), gba([56, 112, 56]), gba([96, 152, 72]), gba([144, 192, 96])];
const isFace = (x, y) => {
  const hit = kinds[y * W + x];
  return hit && hit.kind === 'face' && hit.part === 'parapet' && !hit.paint && Math.hypot(hit.wx, hit.wy) > R - 1.5;
};
for (let i = 0; i < 26; i += 1) {
  const along = scatter(i, 7, 77);
  // Thicker towards the ends, never round the tunnel.
  const x0 = Math.round(along < 0.5 ? 6 + along * 2 * 120 : W - 7 - (along - 0.5) * 2 * 120);
  if (Math.abs(x0 - CX) < 46) continue;
  const foot = (() => { for (let y = H - 1; y > 0; y -= 1) if (isFace(x0, y)) return y; return null; })();
  if (foot === null) continue;
  const ends = Math.abs(x0 - CX) / CX;
  const tall = Math.round(6 + ends * 26 * scatter(i, 8, 77) + 4 * scatter(i, 9, 77));
  const wide = 2 + Math.round(scatter(i, 10, 77) * 3);
  for (let dy = 0; dy < tall; dy += 1) {
    const sway = Math.round(Math.sin((dy + i * 3) / 3.2) * 1.2);
    const w = Math.max(1, Math.round(wide * (1 - dy / (tall * 1.3))));
    for (let dx = -w; dx <= w; dx += 1) {
      const x = x0 + dx + sway;
      const y = foot - dy;
      if (!isFace(x, y)) continue;
      const n = fbm(x / 2.5, y / 2.5, 51, 2);
      if (n < 0.38 + Math.abs(dx) / (w * 3.5)) continue;
      const lit = dx < 0 ? 1 : 0;
      set(sheet, x, y, MOSS[Math.min(3, (n > 0.62 ? 2 : 1) + lit - (Math.abs(dx) === w ? 1 : 0))]);
    }
  }
}
// Cracks: short dark runs down a few piers.
for (let i = 0; i < 9; i += 1) {
  let x = Math.floor(20 + scatter(i, 1, 3) * (W - 40));
  if (Math.abs(x - CX) < 40) continue;
  let y = Math.floor(H - 70 + scatter(i, 2, 3) * 30);
  for (let s = 0; s < 6 + Math.floor(scatter(i, 3, 3) * 6); s += 1) {
    const hit = kinds[y * W + x];
    if (hit && hit.kind === 'face' && !hit.paint) set(sheet, x, y, SAND[1]);
    y += 1;
    x += scatter(i, s, 4) > 0.6 ? 1 : scatter(i, s, 4) < 0.25 ? -1 : 0;
  }
}

// --- Round the top ----------------------------------------------------------
// Fire bowls on the walk, so the rim burns at night; a striped canopy over the
// far stands' best seats; the colours hung down the far wall into the stands.
const toScreen = (wx, wy, z) => [Math.round(CX + wx - 0.5), Math.round(GROUND_Y + KR * wy - z)];
for (const deg of [215, 245, 295, 325, 180, 0, 150, 30, 120, 60]) {
  const phi = (deg * Math.PI) / 180;
  const [x, y] = toScreen((R - 7) * Math.cos(phi), (R - 7) * Math.sin(phi), Z_WALK);
  // The bowl on its three legs, and the fire in it.
  set(sheet, x - 1, y, IRON[0]); set(sheet, x + 1, y, IRON[0]); set(sheet, x, y, IRON[1]);
  set(sheet, x - 2, y - 1, IRON[1]); set(sheet, x - 1, y - 1, IRON[2]); set(sheet, x, y - 1, IRON[2]); set(sheet, x + 1, y - 1, IRON[2]); set(sheet, x + 2, y - 1, IRON[1]);
  set(sheet, x - 1, y - 2, FLAME[1]); set(sheet, x, y - 2, FLAME[2]); set(sheet, x + 1, y - 2, FLAME[0]);
  set(sheet, x, y - 3, FLAME[3]); set(sheet, x - 1, y - 3, FLAME[2]);
  set(sheet, x, y - 4, FLAME[1]);
}
{
  // The canopy: over the top six tiers at the far side's middle.
  const half = 15;
  for (let wx = -half; wx <= half; wx += 1) {
    const wy = -Math.sqrt((WALK_IN - 2) ** 2 - wx * wx);
    const [x, yTop] = toScreen(wx, wy, Z_WALK + 9);
    for (let d = 0; d < 9; d += 1) {
      const stripe = Math.floor((wx + half) / 4) % 2 === 0;
      let c = stripe ? RED[1] : gba([240, 232, 216]);
      if (d === 0) c = OUTLINE;
      if (d === 8) c = stripe ? RED[0] : gba([200, 184, 168]);
      if (d > 5 && Math.abs(wx) > half - 1) c = IRON[1];
      set(sheet, x, yTop + d, c);
    }
    // Its scalloped front edge.
    if ((wx + half) % 4 < 2) set(sheet, x, yTop + 9, stripe(wx, half) ? RED[0] : gba([200, 184, 168]));
  }
  // Two poles under it.
  for (const wx of [-half, half]) {
    const wy = -Math.sqrt((WALK_IN - 2) ** 2 - wx * wx);
    const [x, y] = toScreen(wx, wy, Z_WALK + 9);
    for (let d = 9; d < 16; d += 1) set(sheet, x, y + d, IRON[1]);
  }
}
function stripe(wx, half) { return Math.floor((wx + half) / 4) % 2 === 0; }
for (const deg of [228, 252, 288, 312]) {
  const phi = (deg * Math.PI) / 180;
  const [x, y] = toScreen((PARAPET_IN - 1) * Math.cos(phi), (PARAPET_IN - 1) * Math.sin(phi), Z_TOP);
  for (let d = 0; d < 16; d += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      if (d === 15 && dx % 2 !== 0) continue;
      const c = d === 0 ? GOLD[1] : dx === -2 ? RED[2] : dx === 2 ? RED[0] : RED[1];
      set(sheet, x + dx, y + d, c);
    }
  }
  set(sheet, x, y + 6, GOLD[3]); set(sheet, x - 1, y + 7, GOLD[2]); set(sheet, x + 1, y + 7, GOLD[2]); set(sheet, x, y + 8, GOLD[2]);
}

// --- The inscription over the tunnel -----------------------------------------
// RAID ARENA cut into a tablet between the arch's keystone and the crest.
const LETTERS = {
  R: ['1110', '1001', '1110', '1010', '1001'],
  A: ['0110', '1001', '1111', '1001', '1001'],
  I: ['111', '010', '010', '010', '111'],
  D: ['1110', '1001', '1001', '1001', '1110'],
  E: ['1111', '1000', '1110', '1000', '1111'],
  N: ['1001', '1101', '1011', '1001', '1001'],
  ' ': ['00', '00', '00', '00', '00'],
};
{
  const text = 'RAID ARENA';
  const widths = [...text].map((ch) => LETTERS[ch][0].length);
  const total = widths.reduce((a, b) => a + b, 0) + text.length - 1;
  const foot = Math.round(GROUND_Y + KR * R);
  const top = foot - 67; // over the arch's keystone
  const left = Math.round(CX - total / 2);
  // The tablet.
  for (let y = top - 3; y <= top + 7; y += 1) {
    for (let x = left - 4; x <= left + total + 3; x += 1) {
      const rim = y === top - 3 || y === top + 7 || x === left - 4 || x === left + total + 3;
      set(sheet, x, y, rim ? OUTLINE : ramp(SAND, y < top ? 6.4 : 5.6, x, y));
    }
  }
  let cursor = left;
  for (const ch of text) {
    const g = LETTERS[ch];
    g.forEach((row, gy) => {
      [...row].forEach((bit, gx) => {
        if (bit !== '1') return;
        set(sheet, cursor + gx, top + gy + 1, SAND[1]);
        set(sheet, cursor + gx, top + gy, gba([96, 64, 48]));
      });
    });
    cursor += g[0].length + 1;
  }
}

// The pit's own pixels: where the portal's face shows through the hole.
const pitMask = image(W, H);
for (let py = 0; py < H; py += 1) for (let px = 0; px < W; px += 1) {
  const hit = kinds[py * W + px];
  if (hit && hit.kind === 'pit') set(pitMask, px, py, [255, 255, 255]);
}

/**
 * The colosseum, drawn: the building (`sheet`), its crowd in three layers, a
 * scattering to a full house (`crowdLayers`, by `CROWD_LEVELS`), and the pit's
 * own pixels (`pitMask`), all 23x15 tiles.
 */
export const COLOSSEUM = { sheet, crowdLayers, pitMask, width: W, height: H };
