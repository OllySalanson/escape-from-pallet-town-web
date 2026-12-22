import { ink, into } from '../homeward/homewardInks';
import { GETS_THERE_MS, SETS_OFF_MS, STILL, jolt, nameUp, ragged, type Entrance, type EntranceKit } from './entrance';
import { lookMs } from './hunterEyes';
import { eased, type GroundShadow, type Spot } from './landPaint';

/**
 * LANCE's way in: the shadow of something with wings comes from behind the two of you,
 * over him and along the ground, and the whole of you is in it; and then what it is the
 * shadow of goes over, so low that everything on the ground leans away. It turns
 * and comes back over you as the map does, and on over the raid (`ui/WingsOver.ts`). Phaser-free.
 */

/** How far its wings are from tip to tip, and its nose from the end of its tail, in pixels of the map. */
export const SPAN = 216;
export const LENGTH = 180;
/** How long one beat of them is. */
export const BEAT_MS = 520;

/**
 * All of it but its wings, from over it: across it from one wing's tip to the other's, -1
 * to 1, and along it from its nose, -1, to its tail, 1.
 */
const BODY = 0.22;
function bodied(across: number, along: number): boolean {
  const side = Math.abs(across);
  return (
    // Its head, with a horn swept back either side of it, on a neck.
    (side * 1.17) ** 2 + (along + 0.74) ** 2 < 0.01 ||
    (along > -0.72 && along < -0.52 && Math.abs(side - 0.07 - (along + 0.72) * 0.3) < 0.02) ||
    (along > -0.72 && along < -0.4 && side < 0.055 + (along + 0.72) * 0.08) ||
    // Its body, and its tail, thinner and thinner, to a point.
    (side / 0.16) ** 2 + ((along + 0.12) / 0.4) ** 2 < 1 ||
    (along > 0.1 && along < 0.98 && Math.abs(across - Math.sin(along * 4.4 - 0.4) * 0.05) < 0.1 * (1 - along) + 0.012) ||
    // Its legs, held back.
    (along > 0.12 && along < 0.42 && Math.abs(side - 0.13) < 0.035)
  );
}

/**
 * Where a wing begins and ends, this far out along it: forward to its elbow and back to
 * its tip, and a scallop of skin between each finger of it. Its wings are out 0 at the end
 * of a beat and 1 at the top of one.
 */
export function wingAt(across: number, out: number): readonly [front: number, back: number] | null {
  const share = Math.abs(across) / (0.74 + out * 0.26);
  if (share > 1 || share < 0.1) {
    return null;
  }
  const past = share > 0.42 ? ((share - 0.42) / 0.58) ** 1.5 : 0;
  const scallop = Math.sin(((share * 3.4) % 1) * Math.PI) * 0.13 * (1 - share * 0.5);
  return [share < 0.42 ? -0.3 - share * 0.62 : -0.56 + past * (0.46 + (1 - out) * 0.3), 0.3 - share * 0.28 + past * 0.1 - scallop];
}

/** How far out its wings are, this far into it: down hard, and up slowly. */
export const wingsOut = (ms: number): number => {
  const beat = (((ms % BEAT_MS) + BEAT_MS) % BEAT_MS) / BEAT_MS;
  return beat < 0.35 ? 1 - eased(beat, 0, 0.35) : eased(beat, 0.35, 1);
};

/** The shape of it worked out once for each of so many places its wings can be. */
export const POSES = 6;
let shapes: readonly Uint8Array[] | null = null;
const shapesOf = (): readonly Uint8Array[] => (shapes ??= layShapes());
function layShapes(): readonly Uint8Array[] {
  const acrossOf = (x: number): number => (x + 0.5) / (SPAN / 2) - 1;
  const alongOf = (y: number): number => (y + 0.5) / (LENGTH / 2) - 1;
  const body = new Uint8Array(SPAN * LENGTH);
  for (let y = 0; y < LENGTH; y += 1) {
    for (let x = 0; x < SPAN; x += 1) {
      if (Math.abs(acrossOf(x)) < BODY && bodied(acrossOf(x), alongOf(y))) {
        body[y * SPAN + x] = 1;
      }
    }
  }
  return Array.from({ length: POSES }, (_, pose) => {
    const shape = body.slice();
    for (let x = 0; x < SPAN; x += 1) {
      const [front, back] = wingAt(acrossOf(x), pose / (POSES - 1)) ?? [1, -1];
      for (let y = Math.max(0, Math.floor((front + 1) * (LENGTH / 2)) - 1); y < LENGTH && alongOf(y) < back; y += 1) {
        if (alongOf(y) > front) {
          shape[y * SPAN + x] = 1;
        }
      }
    }
    return shape;
  });
}
export const poseAt = (ms: number): number => Math.round(wingsOut(ms) * (POSES - 1));

/** Its shadow on the ground of a look, this far into its beat. */
function shadowAt({ x, y }: Spot, yaw: number, ms: number): GroundShadow {
  const shape = shapesOf()[poseAt(ms)];
  return {
    x, y, yaw, wide: SPAN / 2, deep: LENGTH / 2,
    shape: (across, along) => shape[Math.floor((along + 1) * (LENGTH / 2)) * SPAN + Math.floor((across + 1) * (SPAN / 2))] === 1,
  };
}

/** Its shadow from over it, going up the map, with its wings in each of the places they go, side by side. */
const SHADOW = ink(24, 40, 48);
export function layPoses(inks: Uint32Array): void {
  shapesOf().forEach((shape, pose) => {
    for (let at = 0; at < shape.length; at += 1) {
      inks[Math.floor(at / SPAN) * SPAN * POSES + pose * SPAN + (at % SPAN)] = shape[at] === 1 ? SHADOW : 0;
    }
  });
}

/** When its shadow is over him, and over you, and when it has come round and is over you again. */
const OVER_HIM_MS = 620;
const OVER_YOU_MS = GETS_THERE_MS - 20;
const TURNS_MS = 1_440;
/** How fast it goes over the raid, in pixels a millisecond. */
export const FLIES = 0.3;

const [NIGHT, BACK, RIM, WEB] = [ink(24, 16, 40), ink(48, 32, 72), ink(112, 88, 144), ink(88, 24, 48)];
const [STREAK, LEAF, LEAF_DARK] = [ink(240, 248, 255), ink(120, 200, 96), ink(56, 136, 72)];

/** It from behind, going away: whether a point of it is it, and what of it. `up` is where its wings are, -1 down to 1 up. */
function fromBehind(across: number, high: number, up: number): number {
  const side = Math.abs(across);
  // Its head, over its back, and a horn either side.
  if (Math.hypot(side, (high - 0.2) * 1.1) < 0.052 || (high > 0.2 && high < 0.32 && Math.abs(side - 0.03 - (high - 0.2) * 0.35) < 0.012)) {
    return side < 0.03 && high > 0.2 ? RIM : BACK;
  }
  // Its body, its legs and its tail towards you.
  if (Math.hypot(side / 0.085, (high - 0.03) / 0.15) < 1) {
    return high > 0.1 - side ? RIM : BACK;
  }
  if ((high < -0.04 && high > -0.17 && Math.abs(side - 0.082) < 0.024 + high * 0.04) || (high < 0 && high > -0.36 && Math.abs(across - Math.sin(high * 8) * 0.04) < 0.045 + high * 0.1)) {
    return BACK;
  }
  if (side < 0.05 || side > 1) {
    return 0;
  }
  const [elbow, tip] = [0.13 + up * 0.26, 0.02 + up * 0.5];
  const top = side < 0.4 ? 0.1 + ((elbow - 0.1) * side) / 0.4 : elbow + (tip - elbow) * ((side - 0.4) / 0.6) ** 1.35;
  const deep = 0.3 * (1 - side) ** 0.75 + 0.03 - Math.sin(((side * 3.6) % 1) * Math.PI) * 0.075 * (1 - side * 0.6);
  if (high > top || high < top - deep) {
    return 0;
  }
  // Its arm and the fingers of its wing, and the skin between them.
  return high > top - 0.028 ? RIM : (side * 3.6) % 1 < 0.09 || high > top - 0.06 ? BACK : (side * 3.6) % 1 > 0.5 ? WEB : NIGHT;
}

export function lanceEntrance(kit: EntranceKit): Entrance {
  const { screen: { width, height }, hunter, you } = kit;
  shapesOf();
  const long = Math.max(1, Math.hypot(you.x - hunter.x, you.y - hunter.y));
  const [alongX, alongY] = [(you.x - hunter.x) / long, (you.y - hunter.y) / long];
  const yaw = Math.atan2(alongX, -alongY);
  const onTheLine = (along: number): Spot => ({ x: hunter.x + alongX * along, y: hunter.y + alongY * along });
  const ends = lookMs(true);
  const speed = long / (OVER_YOU_MS - OVER_HIM_MS);
  /** How dark it gets as it goes over whoever is looking, and then over you. */
  const dark = (ms: number): number => Math.round(7 * eased(ms, SETS_OFF_MS, OVER_HIM_MS) * (1 - eased(ms, OVER_HIM_MS + 60, OVER_YOU_MS + 80)));
  return {
    ground: () => null,
    shade: (ms) =>
      ms < SETS_OFF_MS - 120 ? null
      : ms < TURNS_MS ? shadowAt(onTheLine((ms - OVER_HIM_MS) * speed), yaw, ms)
      : shadowAt(onTheLine(long + (ends - ms) * FLIES), yaw + Math.PI, ms),
    standing: () => [],
    // Leaning into the wind of it.
    you: (ms) => (ms > OVER_YOU_MS - 60 && ms < 1_420 ? { aside: Math.floor(ms / 40) % 2, lift: 0 } : STILL),
    over: (inks, ms, seen) => {
      const share = dark(ms);
      if (share > 0) {
        for (let at = 0; at < inks.length; at += 1) {
          inks[at] = into(inks[at], NIGHT, share);
        }
      }
      if (seen) {
        wind(inks, width, height, seen, ms);
        fliesOff(inks, width, height, seen, ms);
      }
      nameUp(inks, kit, ms);
      jolt(inks, width, ms - OVER_YOU_MS);
    },
    unmarked: GETS_THERE_MS,
    sounds: [[SETS_OFF_MS - 120, 'lanceWings'], [GETS_THERE_MS, 'lanceNear']],
    left: { ...onTheLine(long), yaw: yaw + Math.PI, ms: ends },
  };
}

/** Everything loose going the way it went: streaks of it, and leaves. */
function wind(inks: Uint32Array, width: number, height: number, to: Spot, ms: number): void {
  const blows = eased(ms, OVER_HIM_MS, OVER_HIM_MS + 120) * (1 - eased(ms, 1_260, 1_480));
  if (blows <= 0) {
    return;
  }
  const count = Math.round(34 * blows);
  for (let each = 0; each < count; each += 1) {
    const life = ((ms * (0.9 + ragged(each * 3) * 0.6)) / 420 + ragged(each * 17 + 5)) % 1;
    const turn = ragged(each * 7 + 1) * Math.PI * 2;
    const far = (1 - life) ** 1.4;
    const [reachX, reachY] = [Math.cos(turn) * width * 0.75, Math.sin(turn) * height * 0.75];
    const [x, y] = [to.x + reachX * (0.14 + far), to.y - 20 + reachY * (0.14 + far)];
    const leaf = each % 3 === 0;
    const steps = leaf ? 3 : Math.ceil(3 + far * 16);
    const by = Math.max(1, Math.hypot(reachX, reachY));
    for (let step = 0; step < steps; step += 1) {
      const [dotX, dotY] = [Math.round(x + (reachX / by) * step), Math.round(y + (reachY / by) * step)];
      for (let thick = 0; thick < (leaf ? 2 : 1); thick += 1) {
        const at = (dotY + thick) * width + dotX;
        if (dotX >= 0 && dotX < width && dotY >= 0 && dotY + thick < height) {
          inks[at] = leaf ? (thick === 0 ? LEAF : LEAF_DARK) : into(inks[at], STREAK, 9);
        }
      }
    }
  }
}

/** It, over the top of the picture and away over you. */
function fliesOff(inks: Uint32Array, width: number, height: number, over: Spot, ms: number): void {
  const since = ms - 760;
  if (since <= 0 || ms >= TURNS_MS + 160) {
    return;
  }
  const size = (width * 0.42 + height * 0.7) / (0.34 + since / 220);
  const half = size / 2;
  // As high over the ground whoever is under it, so it comes down the picture as it goes.
  const [midX, midY] = [over.x + Math.sin(since / 260) * size * 0.05, over.y - 28 - size * 0.31];
  const up = wingsOut(ms) * 1.7 - 0.8;
  const [top, foot] = [Math.max(0, Math.floor(midY - half * 0.75)), Math.min(height - 1, Math.ceil(midY + half * 0.8))];
  const [left, right] = [Math.max(0, Math.floor(midX - half)), Math.min(width - 1, Math.ceil(midX + half))];
  for (let y = top; y <= foot; y += 1) {
    for (let x = left; x <= right; x += 1) {
      const colour = fromBehind((x + 0.5 - midX) / half, (midY - y - 0.5) / half, up);
      if (colour !== 0) {
        inks[y * width + x] = colour;
      }
    }
  }
}
