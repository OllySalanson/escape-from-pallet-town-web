import { audioManager, type AudioTheme } from '../audio/AudioManager';
import type { TuneState } from '../audio/music/score';
import { RAID_CLOCK_CAUTION_MS, RAID_CLOCK_URGENT_MS } from '../scenes/raidHud';
import { HUNTER_WARNING_DISTANCE } from './hunterWarning';
import { isPlanetStandoff } from './planetStandoff';
import type { RunTrainerEncounter } from './trainers';

/**
 * What the music of a raid hears of it (`audio/music/tunes/raid.ts` is the tune):
 * one tune from a breath after the landing to the way out, that gets busier as the
 * clock runs and is nothing but its drums once there is no clock left,
 * has somebody else's footsteps in it while a hunter is after you, stops dead as
 * you pick up what you came for and comes back with its head down, and has TEAM
 * PLANET's first few notes a long way off in it for as long as they are about,
 * which is before anybody has seen them.
 */
export interface RaidHeard {
  readonly remainingMs: number;
  readonly durationMs: number;
  readonly enraged: boolean;
  /** Steps to the hunter who is after the player, or null with nobody after them. */
  readonly hunterSteps: number | null;
  readonly planetAbout: boolean;
  /** Whether what the raid is for is in the bag. */
  readonly carrying: boolean;
  /** Whether it is held up over the player's head this moment. */
  readonly heldUp: boolean;
  /** Whether it was heard, and whoever heard it has yet to be seen. */
  readonly heardIt: boolean;
  /** Whether this is a moment that is stronger with nothing playing: AGATHA's eyes in the dark round the screen. */
  readonly hushed: boolean;
}

/** How near TEAM PLANET are heard from, in steps: a good while before they can be seen. */
export const PLANET_HEARD_FROM = 22;
/** How often it is asked. The layers take two seconds to come in. */
const TENDED_EVERY_MS = 250;
/** The least there is nothing at all for as they pick up what they came for: as long as it is over their head, if that is longer. */
export const LIFT_QUIET_MS = 1000;
/** And once their feet are on the ground: a look round comes before anything is asked of them. */
export const LANDING_QUIET_MS = 1500;

/** The tune's last drums start to come in with the clock's first warning, and are all there as it goes red. */
const CAUTION_DIAL = 0.8;
const URGENT_DIAL = 0.95;
/** As far as it goes with any clock left: all the way round is the one thing left to be heard, the drums. */
const LAST_DIAL = 0.975;

/** How hard the clock presses, 0 with all of it left to 1 with none. */
export function clockDial({ remainingMs, durationMs, enraged }: Pick<RaidHeard, 'remainingMs' | 'durationMs' | 'enraged'>): number {
  if (enraged || remainingMs <= 0) {
    return 1;
  }
  if (remainingMs <= RAID_CLOCK_URGENT_MS) {
    return 1 - (1 - URGENT_DIAL) * (remainingMs / RAID_CLOCK_URGENT_MS);
  }
  if (remainingMs <= RAID_CLOCK_CAUTION_MS) {
    return URGENT_DIAL - (URGENT_DIAL - CAUTION_DIAL) * ((remainingMs - RAID_CLOCK_URGENT_MS) / (RAID_CLOCK_CAUTION_MS - RAID_CLOCK_URGENT_MS));
  }
  const quiet = Math.max(1, durationMs - RAID_CLOCK_CAUTION_MS);
  return CAUTION_DIAL * Math.max(0, 1 - (remainingMs - RAID_CLOCK_CAUTION_MS) / quiet);
}

/** Nobody is 0; somebody after you, or `coming`, is their footsteps, all of them there from the moment they are; at your heels is 1. */
export function hunterDial(steps: number | null, coming = false): number {
  if (steps === null) {
    return coming ? 0.5 : 0;
  }
  const closeness = Math.max(0, 1 - (Math.max(1, steps) - 1) / (HUNTER_WARNING_DISTANCE - 1));
  return 0.5 + closeness * 0.5;
}

const toTheNearest = (step: number, value: number): number => Number((Math.round(value / step) * step).toFixed(3));

/** The dials of the raid's tune, in steps no finer than an ear: every one of them is a change to the sound. */
export function raidDials(heard: RaidHeard): TuneState {
  return { clock: heard.enraged ? 1 : Math.min(LAST_DIAL, toTheNearest(0.025, clockDial(heard))), hunter: toTheNearest(0.125, hunterDial(heard.hunterSteps, heard.heardIt)), planet: heard.planetAbout ? 1 : 0, carry: heard.carrying ? 1 : 0 };
}

/** Whose tune a fight has: a hunter's is the footsteps from the raid come up off the ground, and TEAM PLANET bring their own. */
export function fightTheme(fight: { readonly hunterBattle?: boolean; readonly trainer?: RunTrainerEncounter['trainer'] }): AudioTheme {
  if (fight.hunterBattle) {
    return 'hunterFight';
  }
  return fight.trainer && isPlanetStandoff({ trainer: fight.trainer }) ? 'teamPlanet' : 'fight';
}

/** The raid's music, from one raid to the next: there is one raid at a time, and a fight in it takes the world down and puts it up again. */
class RaidMusic {
  private dials: TuneState = {};
  private playing = false;
  private over = true;
  private untendedMs = Number.POSITIVE_INFINITY;
  /** How much longer there is nothing to be heard. */
  private quietMs = 0;

  /** A raid is on the screen, new or come back to from a fight. One `falling` into it has the wind to itself until it lands. */
  public begin(falling: boolean): void {
    this.over = false;
    this.playing = false;
    this.quietMs = 0;
    this.untendedMs = Number.POSITIVE_INFINITY;
    if (falling) {
      this.dials = {};
      return;
    }
    this.play();
  }

  /** Their feet are on the ground, and it lets them look round first. */
  public landed(): void {
    this.begin(true);
    this.untendedMs = 0;
    this.quietMs = LANDING_QUIET_MS;
  }

  /** As the raid goes on: what is to be heard of it now, asked for a few times a second. */
  public tend(deltaMs: number, listen: () => RaidHeard): void {
    this.untendedMs += deltaMs;
    if (this.over || this.untendedMs < TENDED_EVERY_MS) {
      return;
    }
    const heard = listen();
    // Held up, the last of the quiet waits for it to be put away.
    this.quietMs = Math.max(heard.heldUp && this.quietMs > 0 ? 1 : 0, this.quietMs - this.untendedMs);
    this.untendedMs = 0;
    const before = this.dials;
    this.dials = raidDials(heard);
    if (heard.hushed || this.quietMs > 0) {
      this.hush();
    } else if (!this.playing) {
      this.play();
    } else if (Object.entries(this.dials).some(([dial, value]) => before[dial] !== value)) {
      audioManager.setThemeState(this.dials);
    }
  }

  /** What they came for is in their hands: it stops dead, till they have put it away. */
  public lifted(): void {
    this.quietMs = LIFT_QUIET_MS;
    this.untendedMs = 0;
    this.playing = false;
    audioManager.stopTheme(true);
  }

  /** Quiet, until it is next tended: let go, or for a moment that has the raid stood still, `dead`. */
  public hush(dead = false): void {
    if (this.playing) {
      this.playing = false;
      audioManager.stopTheme(dead);
    }
  }

  /** Something else has the music now: a fight, the way home, or nothing at all. */
  public leave(): void {
    this.over = true;
    this.playing = false;
  }

  private play(): void {
    this.playing = true;
    void audioManager.startTheme('raid', this.dials);
  }
}

export const raidMusic = new RaidMusic();
