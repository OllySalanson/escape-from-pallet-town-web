import { isPlayerId } from '../harbour/harbourProtocol';
import type { NamedFigure } from '../harbour/harbourLink';
import { ARRIVAL_FALL_HEIGHT } from '../world/raidArrival';
import type { RaidPlace } from './raidProtocol';

/**
 * How a friend goes from a raid, as the others see it.
 *
 * "JO LEFT THE RAID" was the same four words when JO got home safe, when JO
 * lost, and when JO's phone fell asleep in their pocket, and in all three JO
 * was simply not there any more: "Why did you leave?" "I didn't, my mum rang."
 * Getting home should be a cheer, and nobody ever got to cheer (two friends on
 * their first night, 23 Dec 2026). So each is seen for what it is:
 *
 * - **home**: a hand up where they stand, then gone, and this player's partner is glad of it;
 * - **lost**: lifted up into the sky, as whoever loses a raid is (`moments/theRise.ts`);
 * - **asleep**: they stay standing where they were, fast asleep, until they
 *   wake. It is where they will be: a phone that comes back comes back to the
 *   tile it left (`backInRoom.ts`).
 *
 * The first two are said by whoever goes, as it happens (`FriendRoom.over`).
 * The last nobody can say: it is a page that went quiet, so it is what the
 * others see once it has been quiet for a moment. Whoever goes from the lab,
 * before they ever jumped, has only **left**.
 *
 * Phaser-free; `FriendRoom` keeps it and `WorldScene` draws it.
 */
export type GoneHow = 'home' | 'lost' | 'asleep' | 'left';

/** The raid is over for whoever sends it, and how. */
export interface OverSignal {
  readonly from: string;
  readonly how: 'home' | 'lost';
}

export function encodeOver(signal: OverSignal): Record<string, unknown> {
  return { k: 'o', u: signal.from, h: signal.how };
}

/** An ending heard from another browser, or null if it is anything else. */
export function readOver(payload: unknown): OverSignal | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }
  const { k, u, h } = payload as Record<string, unknown>;
  return k === 'o' && isPlayerId(u) && (h === 'home' || h === 'lost') ? { from: u, how: h } : null;
}

/** "Where are you?", to one player who is on the map and has not said. */
export interface WhereSignal {
  readonly from: string;
  readonly to: string;
}

export function encodeWhere(signal: WhereSignal): Record<string, unknown> {
  return { k: 'q', u: signal.from, t: signal.to };
}

export function readWhere(payload: unknown): WhereSignal | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }
  const { k, u, t } = payload as Record<string, unknown>;
  return k === 'q' && isPlayerId(u) && isPlayerId(t) ? { from: u, to: t } : null;
}

/** What the friend chip says as they go. */
export function goneLine(name: string, how: GoneHow): string {
  switch (how) {
    case 'home':
      return `${name} GOT HOME!`;
    case 'lost':
      return `${name} BLACKED OUT`;
    case 'left':
      return `${name} LEFT THE RAID`;
    case 'asleep':
      return `${name} FELL ASLEEP`;
  }
}

/** How long a friend who got home stands with a hand up, and how long they then take to go. */
export const HOME_WAVE_MS = 1_100;
export const GOING_FADE_MS = 400;
/** How long a friend who lost takes to go up out of sight. */
export const LIFTED_MS = 1_500;

/** A page that has gone quiet, before it is certain it is asleep: they stand as they stood. */
export type GoingHow = GoneHow | 'quiet';

/** How somebody going is drawn, over what was last known of them. */
export interface GoingPose {
  readonly lift: number;
  readonly fade: number;
  readonly waving: boolean;
  readonly sleeping: boolean;
}

/** The pose `since` milliseconds after they went, or null once there is nothing left to draw. `still`: with less motion asked for. */
export function goingPose(how: GoingHow, since: number, still = false): GoingPose | null {
  const stood: GoingPose = { lift: 0, fade: 1, waving: false, sleeping: false };
  if (how === 'asleep' || how === 'quiet') {
    return { ...stood, sleeping: how === 'asleep' };
  }
  if (how === 'lost' && !still) {
    const up = since / LIFTED_MS;
    // Slowly off the ground and then away, as a thing being lifted goes.
    return up >= 1 ? null : { ...stood, lift: Math.round(ARRIVAL_FALL_HEIGHT * up * up) };
  }
  const waves = how === 'home' ? HOME_WAVE_MS : 0;
  const fade = 1 - Math.max(0, since - waves) / GOING_FADE_MS;
  return fade <= 0 ? null : { ...stood, fade, waving: how === 'home' && since < waves };
}

/** Somebody who has gone and is still to be seen. */
export interface GoingFigure {
  readonly figure: NamedFigure<RaidPlace>;
  readonly pose: GoingPose;
  readonly how: GoingHow;
}

/** Everybody who has gone from this raid and is still to be seen, from where they were last seen. */
export class FriendGoings {
  private readonly seen = new Map<string, NamedFigure<RaidPlace>>();
  private readonly gone = new Map<string, { readonly how: GoingHow; readonly at: number; readonly figure: NamedFigure<RaidPlace> }>();

  /** Everybody standing on the map this frame, wherever they have got to: whoever is seen again has not gone. */
  public see(figures: readonly NamedFigure<RaidPlace>[]): void {
    for (const figure of figures) {
      this.seen.set(figure.id, figure);
      this.gone.delete(figure.id);
    }
  }

  /** They have gone, like this. Somebody who was never seen here is not drawn going. */
  public went(id: string, how: GoingHow, nowMs: number): void {
    const last = this.seen.get(id) ?? this.gone.get(id)?.figure;
    this.seen.delete(id);
    if (last) {
      // Stood still on the tile they were stepping to, saying nothing: nobody is there to walk them on.
      const stood = last.toward ? { tile: last.toward, behind: last.tile } : { tile: last.tile, behind: last.behind };
      this.gone.set(id, { how, at: nowMs, figure: { ...last, ...stood, toward: null, progress: 0, waving: false, saying: undefined } });
    }
  }

  /** Whoever is still to be seen going, on this map. */
  public on(place: RaidPlace, nowMs: number, still = false): readonly GoingFigure[] {
    const going: GoingFigure[] = [];
    for (const [id, { how, at, figure }] of this.gone) {
      const pose = goingPose(how, nowMs - at, still);
      if (!pose) {
        this.gone.delete(id);
      } else if (figure.place === place) {
        going.push({ figure, pose, how });
      }
    }
    return going;
  }

  public clear(): void {
    this.seen.clear();
    this.gone.clear();
  }
}
