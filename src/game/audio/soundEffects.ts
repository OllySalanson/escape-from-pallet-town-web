/**
 * The game's whole sound-effect vocabulary, as data.
 *
 * Every effect but one is a handful of square, triangle, sawtooth and noise
 * voices - the four things a Game Boy could say - so there are no audio files
 * to ship, licence or wait on. The one is a Pokemon's cry, which is FireRed's
 * own recording of that species (`cries.ts`) played the way FireRed plays it. It lives here rather than inside `AudioManager` for the
 * reason battle wording lives in `battlePresentation.ts`: a sound cannot be
 * reviewed from a diff, but its length, its loudness, the channel it takes and
 * whether it can be told apart from its neighbours can all be held by a test
 * that never opens an AudioContext.
 */

/**
 * Which voice an effect takes. A channel sounds one effect at a time - starting
 * one cuts whatever that channel was still saying - which is how the hardware
 * this is modelled on kept a busy moment from stacking into noise, and it is
 * the only mixing rule the game has. See `AudioManager.play()`.
 *
 * `hall` is THE RAID ARENA's own big noises, the crowd and the wind of a fall: on
 * `world` a partner's chirp cut a raid's groan off a tenth of a second in. A
 * film's long ones are on it for the same reason.
 *
 * `heart` is the player's own while a hunter is close: under everything else,
 * cutting nothing and cut by nothing, or a chase would drop a beat at every step.
 *
 * `feet` are the player's own on the way through a raid, the same way: there under
 * whatever else there is, and not even the cursor's blip stops for one.
 *
 * `hunter` is the one sound that is only one hunter's, so that who it is is heard
 * out under the sting that says somebody has seen you.
 */
export type SoundChannel = 'ui' | 'world' | 'hall' | 'heart' | 'feet' | 'hunter' | 'battle' | 'alert' | 'fanfare' | 'cry';

export type SoundWave = 'square' | 'triangle' | 'sawtooth' | 'noise';

export interface SoundTone {
  /** Pitch in Hz. For `noise` it is the low-pass cutoff, so it reads as brightness. */
  readonly frequency: number;
  /** Seconds. */
  readonly duration: number;
  readonly wave: SoundWave;
  /** Peak gain before the master volume. */
  readonly volume: number;
  /** Seconds after the effect starts. */
  readonly delay?: number;
  /** Glide to this pitch over the tone's length - the hardware's sweep. A `noise` opens, or closes, to this brightness. */
  readonly slideTo?: number;
  /**
   * Comes up, stays up and goes, where a tone is otherwise struck and dying away
   * from its first instant: an engine, a crowd, a thing going off into the
   * distance. A struck tone is heard for about a third of its length.
   */
  readonly holds?: true;
}

/** An effect made of tones: everything but a cry. */
export interface ToneEffect {
  readonly channel: Exclude<SoundChannel, 'cry'>;
  /** The player-facing moment this belongs to, as shown on the sound board. */
  readonly moment: string;
  readonly tones: readonly SoundTone[];
  /**
   * Gives way, unheard, to anything that replaces it in the same frame. Every
   * `ui` effect does; this is for the rare game sound that is only a default.
   */
  readonly yields?: boolean;
  /**
   * Whether the music gives way while this sounds. A fanfare does by default -
   * it is the last word on something - and the alerts that are one-off stings,
   * the crowd, a hunter's own way in and OAK's ring opt in; the rhythmic ones (the hunter's footfall, the clock's
   * beeps, low HP) must not, or the music would be ducked for the whole of a
   * chase. See `ducksMusic()` and `AudioManager.play()`.
   */
  readonly ducksMusic?: boolean;
}

/**
 * A Pokemon's own cry: the one thing the game says with a recording rather
 * than with tones, because no four voices can say "Pidgey". The sample is the
 * species' own (`cries.ts`), handed to `AudioManager.play()` with the effect
 * as `{ species }`; what the effect decides is how FireRed plays it.
 */
export interface CryEffect {
  readonly channel: 'cry';
  readonly moment: string;
  /**
   * FireRed's pitch for this kind of cry, in its own units - a key times 256 -
   * where 15360 (key 60) is the sample as it was recorded. pret/pokefirered,
   * `PlayCryInternal`: an ordinary cry is 15360 and a faint is 14440.
   */
  readonly cryPitch: number;
  /**
   * The tone effect sounded instead when the cry cannot be - its sample has not
   * arrived yet, or never will - so the moment is never silent for want of a
   * file. A name in `SOUND_EFFECTS` (held by `cries.test.ts`).
   */
  readonly standIn?: string;
}

export type SoundEffect = ToneEffect | CryEffect;

export function isCryEffect(effect: SoundEffect): effect is CryEffect {
  return effect.channel === 'cry';
}

/** Whether the music is ducked for the length of this effect. A cry always has the room: it is somebody speaking. */
export function ducksMusic(effect: SoundEffect): boolean {
  if (isCryEffect(effect)) {
    return true;
  }
  return effect.ducksMusic ?? effect.channel === 'fanfare';
}

const sq = (frequency: number, duration: number, volume: number, delay = 0): SoundTone => ({
  frequency,
  duration,
  wave: 'square',
  volume,
  delay,
});

const tri = (frequency: number, duration: number, volume: number, delay = 0): SoundTone => ({
  frequency,
  duration,
  wave: 'triangle',
  volume,
  delay,
});

const saw = (frequency: number, duration: number, volume: number, delay = 0): SoundTone => ({
  frequency,
  duration,
  wave: 'sawtooth',
  volume,
  delay,
});

const noise = (cutoff: number, duration: number, volume: number, delay = 0): SoundTone => ({
  frequency: cutoff,
  duration,
  wave: 'noise',
  volume,
  delay,
});

const sweep = (tone: SoundTone, slideTo: number): SoundTone => ({ ...tone, slideTo });

const held = (tone: SoundTone): SoundTone => ({ ...tone, holds: true });

/** Evenly spaced notes of one voice: the shape most of these effects have. */
const run = (
  frequencies: readonly number[],
  duration: number,
  volume: number,
  spacing: number,
  wave: Exclude<SoundWave, 'noise'> = 'square',
): SoundTone[] =>
  frequencies.map((frequency, index) => ({
    frequency,
    duration,
    wave,
    volume,
    delay: index * spacing,
  }));

export const SOUND_EFFECTS = {
  // --- ui: the cursor and its answers ------------------------------------
  select: {
    channel: 'ui',
    moment: 'Cursor moves / a menu button is chosen',
    tones: [sq(659, 0.05, 0.06)],
  },
  confirm: {
    channel: 'ui',
    moment: 'A choice is committed; dialogue advances in battle',
    tones: [sq(523, 0.07, 0.07), sq(784, 0.12, 0.06, 0.06)],
  },
  cancel: {
    channel: 'ui',
    moment: 'Back, close, walk away',
    tones: [sq(392, 0.06, 0.055), sq(294, 0.1, 0.05, 0.05)],
  },
  denied: {
    channel: 'ui',
    moment: 'The game says no: bag full, exit locked, loadout refused, no PP',
    tones: [sq(156, 0.07, 0.055), sq(156, 0.09, 0.055, 0.1)],
  },
  placeRefused: {
    channel: 'ui',
    moment: 'The map maker will not put something there: the ghost is red and the foot of the screen says why',
    // Softer than `denied`: a maker meets it mid-stroke, many times an hour.
    tones: [tri(196, 0.05, 0.04), tri(147, 0.07, 0.035, 0.045)],
  },
  textAdvance: {
    channel: 'ui',
    moment: 'Overworld dialogue moves to its next line',
    tones: [sq(740, 0.035, 0.04)],
  },
  menuOpen: {
    channel: 'ui',
    moment: "Bag, party or Oak's wireless opens over the raid",
    tones: [tri(440, 0.05, 0.06), tri(659, 0.07, 0.06, 0.04)],
  },
  menuClose: {
    channel: 'ui',
    moment: "Bag, party or Oak's wireless closes",
    tones: [tri(659, 0.05, 0.06), tri(440, 0.07, 0.06, 0.04)],
  },
  floorKey: {
    channel: 'ui',
    moment: 'A key as big as a floorboard is jumped on in HELP: each has a note of its own (`noteOf`)',
    // The lowest of them; the highest is ten times it, and still under the ceiling.
    tones: [tri(131, 0.25, 0.09), sq(262, 0.12, 0.02)],
  },
  pageTurn: {
    channel: 'ui',
    moment: 'A page of a book in THE GREAT LIBRARY turns over',
    // The paper lifting, then laid down: a brightening hiss and a soft settle.
    tones: [held(sweep(noise(900, 0.14, 0.008), 2400)), noise(700, 0.07, 0.035, 0.16)],
  },

  // --- world: what the raid map says back --------------------------------
  bump: {
    channel: 'world',
    moment: 'Walking into something solid',
    tones: [tri(110, 0.08, 0.05)],
  },
  lastSteps: {
    channel: 'world',
    moment: "The player's own feet in the last ten seconds of a raid, louder as it runs out",
    // A boot on hard ground: a thump, and the scuff a phone's speaker can say.
    tones: [tri(130, 0.05, 0.09), noise(900, 0.03, 0.06), noise(420, 0.05, 0.05, 0.03)],
  },
  // Three grounds (`feel/ownFeet.ts`), each a weight coming down and what the ground does about it.
  footSoft: {
    channel: 'feet',
    moment: "The player's own foot on grass, earth or sand",
    // Pressed and brushed, with no knock in it.
    tones: [held(noise(620, 0.07, 0.016)), held(noise(1500, 0.08, 0.008, 0.02))],
  },
  footHard: {
    channel: 'feet',
    moment: "The player's own foot on stone, paving or gravel",
    // A heel, and the sole after it.
    tones: [sweep(tri(190, 0.05, 0.019), 120), noise(2600, 0.03, 0.025), noise(1200, 0.045, 0.016, 0.03)],
  },
  footBoards: {
    channel: 'feet',
    moment: "The player's own foot on boards",
    // A knock on something with nothing under it.
    tones: [sweep(tri(233, 0.09, 0.023), 165), sweep(tri(466, 0.05, 0.007), 330), noise(1300, 0.03, 0.014)],
  },
  freewheel: {
    channel: 'feet',
    moment: "The Bicycle going along under the player, where their feet would have been heard",
    // The wheel ticking round: three of them, and the tyre under it.
    tones: [noise(4200, 0.012, 0.022), noise(3600, 0.012, 0.018, 0.045), noise(4200, 0.012, 0.02, 0.09), held(noise(900, 0.11, 0.006))],
  },
  grassRustle: {
    channel: 'world',
    moment: 'A step enters tall grass, the only ground with a risk on it: said over the feet, once',
    tones: [noise(2600, 0.05, 0.045), noise(1800, 0.06, 0.035, 0.045)],
    // The step that enters the grass is often the step that finds something in it.
    yields: true,
  },
  flockUp: {
    channel: 'world',
    moment: 'A few small birds going up off the ground at once, as somebody runs at them',
    // Wings: soft beats, close together and thinning out as they go.
    tones: [noise(1500, 0.03, 0.04), noise(1900, 0.03, 0.052, 0.055), noise(1700, 0.03, 0.04, 0.11), noise(2100, 0.028, 0.034, 0.17), noise(1900, 0.026, 0.026, 0.235), noise(2300, 0.024, 0.018, 0.305)],
    yields: true,
  },
  waveLap: {
    channel: 'world',
    moment: 'The sea lapping at the quay, heard now and then while the harbour is near',
    // A low wash coming in and drawing back: two dull swells of noise, the
    // second darker, so it reads as water rather than as a step or a hit.
    tones: [held(sweep(noise(520, 0.28, 0.018), 900)), held(sweep(noise(760, 0.26, 0.017, 0.24), 420))],
  },
  distantHorn: {
    channel: 'world',
    moment: "Now and then, out in the harbour, the S.S. Anne sounds her horn; heard in the Raid Arena, it comes up out of the pit; and a raid's boat sounds it coming in to its exit where the player can see it",
    // One low blast, far off: quieter and shorter than the Seagallop's, and
    // lower, so it reads as a bigger ship further away.
    tones: [saw(82, 0.5, 0.05), saw(123, 0.5, 0.03)],
  },
  coinToss: {
    channel: 'world',
    moment: 'A coin flicked over the rail of the Raid Arena',
    tones: [sq(1046, 0.04, 0.05), sq(1318, 0.05, 0.04, 0.03)],
    yields: true,
  },
  coinPlink: {
    channel: 'world',
    moment: 'A very long way down, the coin lands. It is a small sound and not a question',
    tones: [tri(1480, 0.07, 0.05), tri(1175, 0.1, 0.05, 0.13)],
  },
  pitGives: {
    channel: 'world',
    moment: 'Something comes up out of the pit of the Raid Arena, and it is not a thing that gets explained',
    // The ground first, then air going past whatever it is.
    tones: [sweep(tri(82, 0.3, 0.1), 110), held(sweep(noise(500, 0.45, 0.014, 0.08), 2600))],
  },
  torchCrackle: {
    channel: 'hall',
    moment: 'Once in a while, a torch beside the player in the Raid Arena',
    // A few dry ticks with nothing under them, because tall grass has the rustle.
    tones: [noise(3800, 0.018, 0.03), noise(2600, 0.024, 0.024, 0.06), noise(4200, 0.014, 0.018, 0.13)],
    yields: true,
  },
  pitDraught: {
    channel: 'hall',
    moment: 'Leaning over the fence of the Raid Arena to look down: the air coming up out of the pit',
    // A long breath of the dullest noise opening a little as it rises, and far
    // under it one low note going lower, the bottom a long way down.
    tones: [held(sweep(noise(180, 0.7, 0.0075), 460)), sweep(tri(98, 0.5, 0.016, 0.14), 82)],
    yields: true,
  },
  pitBreath: {
    channel: 'hall',
    moment: "Up at the Raid Arena's rail, the pit breathes: once a slow breath, louder the nearer the rail",
    // Air coming up out of a great hole and going back down it: soft puffs of
    // the dullest noise, each a little brighter and louder to the top of the
    // breath and then falling away, over one low hum. It is heard every few
    // seconds for as long as somebody stands there, so it stays the quietest
    // thing in the hall, under the torch's crackle.
    tones: [
      noise(240, 0.36, 0.006),
      noise(300, 0.42, 0.009, 0.16),
      noise(360, 0.48, 0.012, 0.34),
      held(sweep(noise(330, 0.58, 0.007, 0.56), 240)),
      held(sweep(noise(260, 0.66, 0.004, 0.82), 160)),
      sweep(tri(98, 1.3, 0.009, 0.12), 87),
    ],
    yields: true,
  },
  crowdRoar: {
    channel: 'hall',
    ducksMusic: true,
    moment: 'The Raid Arena on its feet for a big haul, or a lap of honour: sounded a few times over, it swells',
    // Two bands of filtered noise rising together, with no pitch to them at all:
    // a lot of people, a long way up, rather than one thing happening.
    tones: [held(sweep(noise(700, 0.52, 0.023), 1100)), held(sweep(noise(1500, 0.5, 0.019, 0.03), 2200))],
    yields: true,
  },
  crowdCheer: {
    channel: 'hall',
    ducksMusic: true,
    moment: "The Raid Arena's crowd pleased: a good raid home, a wave back, a runner coming past",
    // The roar's top band alone, falling away: fewer people, less sure of it.
    tones: [held(sweep(noise(1900, 0.42, 0.021), 1300))],
    yields: true,
  },
  crowdClap: {
    channel: 'hall',
    ducksMusic: true,
    moment: "The Raid Arena's crowd being polite about a thin raid, and the end of any cheer",
    // Hands, unevenly: short ticks of high noise that are nearly but not quite in time.
    tones: [
      noise(3400, 0.03, 0.05),
      noise(2900, 0.03, 0.05, 0.08),
      noise(3700, 0.03, 0.05, 0.13),
      noise(3100, 0.03, 0.05, 0.22),
      noise(3500, 0.03, 0.05, 0.29),
      noise(2800, 0.03, 0.05, 0.38),
      noise(3300, 0.03, 0.05, 0.43),
    ],
    yields: true,
  },
  crowdGroan: {
    channel: 'hall',
    ducksMusic: true,
    moment: 'A raid lost: the whole of the Raid Arena lets its breath out',
    // Low and falling and the dullest noise there is, with a reed of sawtooth
    // under it so that it is a voice rather than the wind.
    tones: [held(sweep(noise(520, 0.54, 0.031), 260)), sweep(saw(130, 0.5, 0.022), 90)],
    yields: true,
  },
  standsOoh: {
    channel: 'hall',
    ducksMusic: true,
    moment: "The Raid Arena's stands heard on the radio as a raid lifts what it went down for: one long, rising ooh",
    // The crowd's noise, as narrow as a radio carries it, sliding up under a
    // soft vowel of two triangles a fifth apart: a lot of people impressed at once.
    tones: [held(sweep(noise(900, 0.9, 0.0185), 1300)), sweep(tri(196, 0.9, 0.012), 262), sweep(tri(294, 0.9, 0.008), 392)],
    yields: true,
  },
  standsGasp: {
    channel: 'hall',
    ducksMusic: true,
    moment: "The Raid Arena's stands heard on the radio drawing breath together: a hunter has the player in its sights",
    // A breath in through the whole house: high noise rising fast and cut short.
    tones: [held(sweep(noise(1200, 0.22, 0.012), 3200)), held(sweep(noise(700, 0.16, 0.006, 0.02), 1800))],
    yields: true,
  },
  arenaDoors: {
    channel: 'world',
    moment: "The Raid Arena's great doors pushed open at the head of the tunnel in",
    // Oak on iron hinges: a low groan sliding down under a creak, the rush of the
    // hall's air through the gap, and the leaves coming to rest against the walls.
    tones: [
      sweep(saw(110, 0.4, 0.03), 82),
      sweep(sq(260, 0.16, 0.018, 0.04), 190),
      noise(320, 0.46, 0.05),
      tri(88, 0.08, 0.06, 0.44),
    ],
  },
  firework: {
    channel: 'world',
    moment: 'A firework bursting over the yard, when every gym in the vale is beaten',
    // A crack, then the crackle of sparks falling away in short ticks of high noise.
    tones: [
      noise(2400, 0.08, 0.07),
      sweep(noise(1600, 0.3, 0.04, 0.05), 700),
      noise(4200, 0.02, 0.03, 0.18),
      noise(3900, 0.02, 0.03, 0.27),
      noise(4400, 0.02, 0.025, 0.37),
    ],
  },
  ledgeHop: {
    channel: 'world',
    moment: 'Going over a ledge - the one route on a map the hunter cannot follow',
    // Up and away, then down onto the ground: the shape of the jump, so the
    // ear hears the drop the figure is taking rather than another footstep.
    tones: [sweep(sq(392, 0.1, 0.05), 588), sweep(tri(294, 0.14, 0.055, 0.1), 165)],
  },
  warp: {
    channel: 'world',
    moment: 'Passing through a door or a map edge',
    tones: [sweep(tri(330, 0.16, 0.06), 660)],
  },
  doorOpens: {
    channel: 'world',
    moment: 'A door opening as somebody comes up to it',
    // A latch, then wood running up in its frame: quiet, because a street has many.
    tones: [noise(1500, 0.025, 0.05), sweep(noise(500, 0.11, 0.035, 0.02), 1100)],
  },
  doorShuts: {
    channel: 'world',
    moment: 'A door going to behind whoever came through it',
    // The same wood coming down, and a small thud as it meets its sill.
    tones: [sweep(noise(900, 0.08, 0.03), 450), tri(110, 0.06, 0.055, 0.08)],
  },
  interiorEnter: {
    channel: 'world',
    moment: 'Stepping in under a roof - a cave mouth, and the hill closing over',
    // Down, and hollow: a triangle falling an octave is the one shape that
    // reads as going under something rather than through it.
    tones: [sweep(tri(392, 0.2, 0.055), 196)],
  },
  interiorLeave: {
    channel: 'world',
    moment: 'Stepping back out from under a roof, into the light',
    tones: [sweep(tri(196, 0.18, 0.05), 392)],
  },
  partnerAppear: {
    channel: 'world',
    moment: 'The partner pops out at the harbour, beside the player',
    // A soft rising blip: something small arriving, not a door or a warp.
    tones: [sweep(tri(523, 0.07, 0.05), 784), tri(1047, 0.05, 0.05, 0.06)],
  },
  partnerHappy: {
    channel: 'world',
    moment: 'The partner hops and chirps - spoken to, greeting the player home, or just pleased',
    // Two quick bright notes and a lift, the shape of a little cry, and quiet
    // enough to sound now and then in the yard without becoming a noise.
    tones: [sq(988, 0.05, 0.05), sq(1319, 0.05, 0.045, 0.06), sweep(sq(1175, 0.08, 0.04, 0.12), 1480)],
  },
  zoomies: {
    channel: 'world',
    moment: 'The partner tearing round the rug, the first time it is let into the house (`feel/zoomies.ts`): claws on a wooden floor',
    tones: [0, 0.06, 0.12, 0.18, 0.24, 0.3].map((at, foot) => noise(foot % 2 === 0 ? 2100 : 1500, 0.022, 0.055, at)),
  },
  harbourWave: {
    channel: 'world',
    moment: 'A wave in the shared harbour - this player waving, or somebody waving at them',
    // A friendly two-note "hi!": down then up, softer than the partner's chirp.
    tones: [tri(659, 0.07, 0.05), tri(880, 0.09, 0.05, 0.08)],
  },
  lootPickup: {
    channel: 'world',
    moment: 'Loose loot picked up',
    tones: run([523, 659, 784], 0.06, 0.06, 0.045),
  },
  cacheOpen: {
    channel: 'world',
    moment: 'A marked cache is opened for its reward',
    tones: [noise(900, 0.06, 0.05), ...run([392, 523, 659, 784], 0.07, 0.06, 0.05).map(later(0.06))],
  },
  bagDropped: {
    channel: 'world',
    moment: "A beaten trainer's bag hits the ground where they stood",
    // A soft cloth thump and a small rattle of what is inside it: lighter and
    // shorter than a landing's thud, because it is a bag and not a body.
    tones: [noise(600, 0.05, 0.07), tri(196, 0.06, 0.05), ...run([1175, 1319], 0.025, 0.03, 0.03).map(later(0.05))],
  },
  rareLeak: {
    channel: 'world',
    moment: 'Light leaking out of a bag with something rare in it, before the lid is up',
    // A held breath in: one soft note leaning upwards, and a shimmer over it.
    tones: [sweep(tri(330, 0.42, 0.05), 494), sweep(tri(660, 0.3, 0.018, 0.1), 988)],
  },
  prizeSighted: {
    channel: 'alert',
    ducksMusic: true,
    moment: 'A rare find comes into view for the first time - the one sound that is an offer rather than a warning',
    // Up rather than down, and the only bright rising figure on the alert
    // channel, which is otherwise all of the things coming for you. It sounds
    // once per find per raid, because the chip is what keeps asking afterwards.
    tones: [sq(784, 0.06, 0.055), sq(1047, 0.06, 0.055, 0.07), sq(1568, 0.22, 0.06, 0.14)],
  },
  shinySparkle: {
    // On the alert channel beside `prizeSighted`, the other rare offer, rather
    // than on `battle`: it lands a second after the Pokemon does, which is when
    // the player may already be reading a hit, and must not cut it off.
    channel: 'alert',
    ducksMusic: true,
    moment: 'A shiny Pokemon lands on the field and sparkles',
    // FireRed's SE_SHINY (pret/pokefirered `sound/songs/midi/se_shiny.mid`): a
    // fifth struck twice, then a semitone up and dying away. FireRed plays it
    // at C7 and G7; it is two octaves down here, where a laptop speaker and
    // this vocabulary's ceiling can both say it.
    tones: [
      sq(523, 0.035, 0.06),
      sq(784, 0.06, 0.06, 0.012),
      sq(523, 0.035, 0.05, 0.08),
      sq(784, 0.06, 0.05, 0.092),
      sq(554, 0.035, 0.04, 0.16),
      sq(831, 0.06, 0.04, 0.172),
      sq(554, 0.035, 0.025, 0.24),
      sq(831, 0.06, 0.025, 0.252),
      sq(554, 0.035, 0.018, 0.32),
      sq(831, 0.08, 0.018, 0.332),
    ],
  },
  landmarkWorked: {
    channel: 'world',
    moment: 'A landmark is worked or a new drop-in point is reached - the sluice wheel turns, a station answers',
    tones: [tri(196, 0.09, 0.07), tri(262, 0.09, 0.07, 0.09), sq(392, 0.16, 0.05, 0.18)],
  },
  farPlace: {
    channel: 'fanfare',
    moment: "The first time a save ever comes to one of the vale's far places: a gust, and its name made out of the snow, the sparks or the petals on it",
    // The wind getting up, and three soft notes going up inside it.
    tones: [held(sweep(noise(600, 0.9, 0.03), 2200)), tri(523, 0.35, 0.04, 0.25), tri(784, 0.35, 0.04, 0.42), tri(1047, 0.4, 0.045, 0.6)],
  },
  thunder: {
    channel: 'hall',
    moment: 'A sheet of lightning over Stormcrown, a moment after the sky goes white',
    // A crack a long way off, and the hills handing it round.
    tones: [noise(420, 0.3, 0.05), noise(260, 0.8, 0.055, 0.2), noise(180, 0.8, 0.04, 0.8), sweep(tri(110, 1.2, 0.05, 0.05), 82)],
  },
  barrierLifts: {
    channel: 'world',
    moment: 'A boulder falls onto a floor switch or a lever is thrown, and a rock barrier somewhere lifts',
    // FireRed plays SE_ICE_BREAK as Victory Road's barrier goes: a crack, and
    // the rubble settling. Noise for the crack, a low fall under it.
    tones: [noise(3200, 0.05, 0.06), noise(1400, 0.12, 0.05, 0.04), sweep(tri(220, 0.18, 0.05, 0.03), 110)],
  },
  cloudBreath: {
    // THE RAID ARENA's own big noise, heard out in the harbour.
    channel: 'hall',
    moment: "Out in the harbour after a raid come home from: the pit breathes a bank of the town's cloud back in",
    // The pit's own breath (`pitBreath`), heard from outside and drawing a whole
    // bank of cloud up the avenue: a long rush of air rising and falling away
    // over a low rumble under the ground.
    tones: [
      noise(500, 0.5, 0.03),
      noise(800, 0.55, 0.04, 0.35),
      noise(1100, 0.6, 0.045, 0.75),
      held(sweep(noise(1400, 0.65, 0.026, 1.1), 600)),
      sweep(tri(98, 1.75, 0.05), 82),
    ],
  },
  cloudFlash: {
    channel: 'world',
    moment: 'A place the cloud has left wakes up: the colour comes back and everybody in it looks round',
    // A bright climb with a shimmer over it: FireRed's flash of light, and the
    // morning it lets back in.
    tones: [
      sq(784, 0.05, 0.05),
      sq(1047, 0.05, 0.05, 0.05),
      sq(1319, 0.05, 0.05, 0.1),
      sq(1568, 0.14, 0.045, 0.15),
      noise(6000, 0.3, 0.015, 0.15),
    ],
  },
  spin: {
    channel: 'world',
    moment: "An arrow of the Rocket Hideout's floor takes hold and spins the player on",
    // FireRed's PlaySpinSound is a whoosh (SE_M_RAZOR_WIND2): a quick rush of
    // noise rising, and a second turn of it behind.
    tones: [noise(1600, 0.06, 0.05), noise(2600, 0.07, 0.055, 0.05)],
  },
  lift: {
    channel: 'world',
    moment: 'The lift goes to the floor chosen: the doors shut, the car hums and shudders',
    // FireRed's SE_ELEVATOR: a low motor that holds while the car shakes, and
    // the bell as it stops.
    tones: [sweep(sq(98, 0.4, 0.035), 110), tri(82, 0.4, 0.04), sq(1047, 0.12, 0.05, 0.42)],
  },
  contractStop: {
    channel: 'world',
    moment: 'A contract stop is made',
    tones: [sq(784, 0.07, 0.06), sq(1047, 0.07, 0.06, 0.07), sq(784, 0.07, 0.05, 0.14), sq(1319, 0.18, 0.06, 0.21)],
  },
  heal: {
    channel: 'world',
    moment: 'Medicine used, or the Pokemon Center restores a Pokemon',
    tones: [sweep(tri(523, 0.22, 0.06), 1047), sq(1319, 0.06, 0.04, 0.2), sq(1568, 0.1, 0.04, 0.26)],
  },
  deploy: {
    channel: 'world',
    moment: 'The final check is confirmed and the raid drops in',
    tones: [saw(131, 0.1, 0.06), saw(196, 0.1, 0.06, 0.09), sq(262, 0.1, 0.06, 0.18), sq(392, 0.22, 0.065, 0.27)],
  },
  diveRush: {
    channel: 'world',
    moment: 'Coming down out of the cloud on to a raid, from the Raid Arena',
    // The wind going past: noise, opening as the fall gathers.
    tones: [held(sweep(noise(500, 0.5, 0.008), 2600))],
  },
  diveWind: {
    channel: 'hall',
    moment: 'Going down through the air, over the fence of the Raid Arena: the whole of the drop to the cloud - and the telescope swinging across the vale (`base/firstGym.ts`)',
    // A wind that is there for as long as the drop lasts: low to begin with, and the
    // higher air coming in over it as the fall gathers.
    tones: [held(noise(420, 1.6, 0.05)), held(noise(1200, 1.35, 0.035, 0.25)), held(noise(2800, 0.95, 0.024, 0.65))],
  },
  liftedAway: {
    channel: 'hall',
    moment: 'A raid lost: up off the ground and away from the valley, with what was dropped left shining in it (`moments/theRise.ts`)',
    // The dive's own wind the other way: wide open as they go by, and closing as the valley gets small.
    tones: [held(sweep(noise(2200, 1.1, 0.042), 380))],
  },
  leftShining: {
    channel: 'world',
    moment: 'A raid lost: the bag they dropped is a spark in the valley, and the next raid can go back for it (`moments/theRise.ts`)',
    // The ride home's bell, higher and further off, and not come to rest: there is something still to do.
    tones: [tri(988, 0.05, 0.05), tri(1480, 0.4, 0.046, 0.06)],
  },
  planetLooms: {
    channel: 'hall',
    moment: "TEAM PLANET's ship comes down over the town in a film, or goes over a raid (`moments/shipOver.ts`)",
    // Two low notes a hair apart, so they beat against each other: something very big, very near.
    tones: [held(sweep(saw(82, 1.5, 0.04), 92)), held(sweep(saw(86, 1.5, 0.036), 97)), held(noise(240, 1.5, 0.05))],
  },
  planetHums: {
    channel: 'hall',
    moment: "In a film: TEAM PLANET's ship hanging where it is, its engine turning over",
    tones: [held(saw(82, 1.7, 0.019)), held(saw(85, 1.7, 0.017)), held(noise(200, 1.7, 0.03))],
  },
  planetLights: {
    channel: 'world',
    moment: "In a film: the gold P on TEAM PLANET's ship catches and burns",
    // The thump of the whole of it coming on, and the hum it leaves.
    tones: [sweep(tri(180, 0.5, 0.09), 80), noise(420, 0.25, 0.05), saw(98, 0.5, 0.035, 0.02), sq(196, 0.35, 0.025, 0.02)],
  },
  planetName: {
    channel: 'hall',
    moment: "In a film: TEAM PLANET's name lands",
    // A villain's three chords: down, down, and up a half step to stay.
    tones: [saw(131, 0.12, 0.055), saw(185, 0.12, 0.045), saw(123, 0.12, 0.055, 0.16), saw(175, 0.12, 0.045, 0.16), saw(139, 0.75, 0.06, 0.34), saw(196, 0.75, 0.05, 0.34), sweep(tri(160, 0.5, 0.08, 0.34), 80)],
  },
  planetBeam: {
    channel: 'world',
    moment: "In a film: TEAM PLANET's light takes hold of something, and up it goes",
    // A wobbling climb, two voices not quite together: it is lifted, and it does not want to be.
    tones: [sweep(tri(262, 0.42, 0.07), 784), sweep(sq(266, 0.42, 0.03), 800), sq(1047, 0.05, 0.03, 0.36), sq(1319, 0.08, 0.03, 0.42)],
  },
  ringSnap: {
    channel: 'world',
    moment: "In a film: a chunk of the gold ring round TEAM PLANET's ship snaps off",
    // Metal struck hard, and then the bits of it, ringing as they go.
    tones: [noise(900, 0.09, 0.07), sweep(tri(220, 0.3, 0.09), 82), sq(1245, 0.06, 0.03, 0.02), sq(1480, 0.05, 0.026, 0.14), sq(1109, 0.05, 0.022, 0.22), sq(1397, 0.07, 0.018, 0.31), sq(988, 0.1, 0.014, 0.4)],
  },
  fingerSnap: {
    channel: 'world',
    moment: 'In a film: THE BOSS snaps his fingers',
    // Dry and very short: skin, and the room it is in.
    tones: [noise(2600, 0.02, 0.1), noise(1100, 0.06, 0.04, 0.02)],
  },
  paperSlap: {
    channel: 'world',
    moment: 'A WANTED poster slaps flat: down in front of the film, or on to a wall of the town',
    // Paper on something flat, and nothing after it.
    tones: [noise(1500, 0.05, 0.08), sweep(tri(240, 0.06, 0.05), 130)],
  },
  ticketsRun: {
    channel: 'world',
    moment: 'A strip of tickets running out from under what a harbour game came to (`feel/ticketsPour.ts`)',
    // The wheel that lets them out: three teeth of it, quick and dry.
    tones: [noise(2900, 0.014, 0.05), noise(3300, 0.014, 0.046, 0.035), noise(2900, 0.014, 0.048, 0.07)],
    yields: true,
  },
  chartPin: {
    channel: 'world',
    moment: "A drawing pin goes into THE CHART ROOM's board, through a piece of the chart",
    // A thumb on it, and the cork behind.
    tones: [noise(1500, 0.015, 0.07), sweep(tri(300, 0.06, 0.08), 150), tri(120, 0.07, 0.05, 0.015)],
  },
  lineRuns: {
    channel: 'hall',
    moment: 'The chart is whole: the red line on it runs from the landing to the X',
    // Quick feet on paper, closer together and higher all the way.
    tones: [0, 0.17, 0.32, 0.45, 0.57, 0.67, 0.76, 0.84, 0.91, 0.97].flatMap((at, step) => [
      noise(1400, 0.02, 0.02, at),
      tri([392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319][step], 0.07, 0.03 + step * 0.002, at),
    ]),
  },
  leavingOrbit: {
    channel: 'hall',
    moment: "In a film: TEAM PLANET's ship is knocked clean out of the sky and goes, over and over, until it is a star",
    // A whistle going away, a turn of the ship heard at a time and each further off, and then the star.
    tones: [
      held(sweep(tri(1397, 0.96, 0.026), 294)),
      held(sweep(sq(1405, 0.96, 0.005), 296)),
      ...[0, 0.17, 0.32, 0.46, 0.58, 0.69, 0.79].map((at, turn) => noise(1500 - turn * 120, 0.11, 0.07 - turn * 0.008, at)),
      tri(1568, 0.34, 0.05, 1),
      sq(1568, 0.05, 0.022, 1),
    ],
  },
  applause: {
    channel: 'hall',
    ducksMusic: true,
    moment: 'In a film: the whole town clapping, as everybody in it takes a bow',
    // A great many hands and none of them in time, over the people they belong to.
    tones: [held(noise(1100, 1.7, 0.032)), ...Array.from({ length: 34 }, (_clap, index) => noise(2300 + ((index * 7) % 11) * 140, 0.034, 0.05 + ((index * 5) % 4) * 0.009, 0.01 + index * 0.047 + ((index * 3) % 5) * 0.007))],
  },
  roundTheWorld: {
    channel: 'hall',
    moment: "In a film: TEAM PLANET's ship going round the whole world, near and then far",
    tones: [held(sweep(saw(98, 0.75, 0.026), 147)), held(sweep(saw(147, 0.7, 0.026, 0.65), 87)), held(noise(900, 0.8, 0.04, 0.3))],
  },
  adrift: {
    channel: 'hall',
    moment: "In a film: inside TEAM PLANET's ship, with nothing left to do but go round",
    tones: [held(saw(87, 1.7, 0.014)), held(tri(262, 1.7, 0.012)), held(noise(420, 1.7, 0.03))],
  },
  irisShuts: {
    channel: 'hall',
    moment: 'In a film: the picture closes to a round and is gone, all but the eyes of a cat',
    tones: [held(sweep(tri(988, 0.4, 0.034), 131)), noise(420, 0.07, 0.07, 0.38), sweep(tri(165, 0.12, 0.07, 0.38), 98)],
  },
  catBlinks: {
    channel: 'world',
    moment: 'In a film: a pair of eyes in the dark, shut and open again',
    tones: [tri(1175, 0.035, 0.06), tri(1568, 0.035, 0.055, 0.11)],
  },
  catMews: {
    channel: 'hall',
    moment: 'In a film: the cat has the last word',
    tones: [held(sweep(sq(784, 0.1, 0.012), 1109)), held(sweep(sq(1109, 0.14, 0.012, 0.085), 740)), held(sweep(tri(1109, 0.14, 0.03, 0.085), 740))],
  },
  lightsHome: {
    channel: 'world',
    moment: 'In a film: the lights of a place brought home come on, one after another',
    // Up a pentatonic, a window at a time: it is the town's own tune and nobody else's.
    tones: [523, 587, 659, 784, 880, 1047].map((note, index) => tri(note, 0.13, 0.062, index * 0.075)),
  },
  snore: {
    channel: 'world',
    moment: 'SNORLAX asleep in the bee wood, heard from near by; louder if it is prodded',
    // In through the nose, like a saw as the woodsman says, and out in a puff.
    tones: [sweep(saw(82, 0.24, 0.026), 112), noise(420, 0.22, 0.048, 0.02), sweep(noise(700, 0.2, 0.05, 0.32), 300)],
  },
  landThud: {
    channel: 'world',
    moment: 'Landing in a raid out of the cloud',
    tones: [noise(320, 0.1, 0.09), sweep(tri(130, 0.14, 0.08), 82)],
  },
  landClean: {
    channel: 'world',
    moment: 'A landing stuck in a raid: the ring shut with the key pressed',
    // The thud without its slump, and a short bright note on top of it.
    tones: [noise(420, 0.07, 0.08), sq(523, 0.07, 0.04, 0.04), sq(784, 0.12, 0.04, 0.1)],
  },
  bikeBell: {
    channel: 'world',
    moment: "Getting on the Bicycle - its bell, as FireRed rings it; and a raid's bike ringing it as it comes in to its exit where the player can see it",
    // FireRed's SE_BIKE_BELL is two bright strikes of a small bell; a bell is a
    // square with a quick fall, and the second strike a little quieter.
    tones: [sweep(sq(1568, 0.07, 0.05), 1480), sweep(sq(1568, 0.12, 0.04, 0.1), 1397)],
  },
  raceBeep: {
    channel: 'world',
    moment: 'A race’s countdown: 3, 2, 1 (`world/races.ts`)',
    // A starter's beep: one flat square, the same pitch each count.
    tones: [sq(784, 0.12, 0.06)],
  },
  raceGo: {
    channel: 'world',
    moment: 'GO! - the race is on',
    // The same beep an octave up and held: every starting light ends on it.
    tones: [sq(1568, 0.3, 0.065), tri(392, 0.3, 0.04)],
  },
  tapeBreaks: {
    channel: 'world',
    moment: "Whoever is first over a race's line takes the tape off its posts (`feel/finishTape.ts`)",
    // It goes with a snap, and a ribbon flutters after it.
    tones: [noise(4200, 0.03, 0.08), sweep(tri(440, 0.07, 0.055), 1175), noise(1800, 0.03, 0.022, 0.09), noise(1400, 0.03, 0.018, 0.14), noise(1100, 0.03, 0.014, 0.19)],
  },
  raceWon: {
    channel: 'fanfare',
    moment: 'Over the line first in a race',
    tones: run([523, 659, 784, 1047, 784, 1047], 0.08, 0.07, 0.065),
  },
  placeFilledIn: {
    channel: 'fanfare',
    moment:
      "A place comes up out of the fog on THE MAP, its local's tale heard (`ui/MapScreen.ts`), or the telescope comes to rest on the first gym (`base/firstGym.ts`)",
    // Climbing, then a held top note under a triangle: the race's run, slower and
    // warmer, because this is something kept rather than something won.
    tones: [...run([392, 523, 659, 784], 0.09, 0.06, 0.09), tri(1047, 0.42, 0.06, 0.36), tri(523, 0.42, 0.04, 0.36)],
  },
  raceGold: {
    channel: 'fanfare',
    moment: 'Over the line in GOLD time',
    // The winner's run, then held high and sounded twice: a record.
    tones: [...run([523, 659, 784, 1047], 0.07, 0.07, 0.065), sq(1319, 0.14, 0.07, 0.3), sq(1568, 0.34, 0.075, 0.46), tri(392, 0.5, 0.05, 0.3)],
  },
  joyHeals: {
    channel: 'fanfare',
    moment: "Nurse Joy's machine heals the team, home from the first raid with her bag (`base/joysCounter.ts`), or at the cloud's edge",
    // Four soft chimes, one for each time the balls on her machine flash white,
    // and a warm chord under the last.
    tones: [...run([659, 784, 988, 1319], 0.1, 0.05, 0.22, 'triangle'), tri(659, 0.3, 0.04, 0.66), tri(988, 0.3, 0.04, 0.66)],
  },
  machineBall: {
    channel: 'world',
    moment: 'Nurse Joy sets a Poké Ball down on her machine, one for each Pokémon (`base/joysCounter.ts`)',
    // FireRed's little click as each ball goes in: one short high E and the A
    // under it, quiet - just over a footstep - because it says itself up to
    // six times in a row.
    tones: [sq(1319, 0.03, 0.05), tri(880, 0.025, 0.035, 0.02)],
  },
  raceLost: {
    channel: 'world',
    moment: 'Over the line behind the racer',
    tones: [tri(523, 0.1, 0.05), tri(440, 0.1, 0.05, 0.11), tri(349, 0.22, 0.05, 0.22)],
  },
  rodCast: {
    channel: 'world',
    moment: 'A rod is cast into the water - a swish of line, and the float landing',
    // The line through the air as a falling noise, then one low plop: the
    // float going in, which is the sound the dots that follow are waiting on.
    tones: [noise(4200, 0.09, 0.05), sweep(tri(523, 0.08, 0.06, 0.09), 262)],
  },
  castOut: {
    channel: 'world',
    moment: 'The line goes out over the water as the rod comes forward (`feel/theCast.ts`)',
    // The line through the air, falling as it goes away from you.
    tones: [sweep(noise(5200, 0.16, 0.05), 1800)],
  },
  floatLands: {
    channel: 'world',
    moment: 'The float comes down on the water at the end of its line (`feel/theCast.ts`)',
    // One low plop, and the drop that goes up after it.
    tones: [sweep(tri(494, 0.08, 0.06), 247), sweep(tri(659, 0.05, 0.05, 0.12), 784)],
  },
  fishLeaps: {
    channel: 'world',
    moment: 'What is on the line leaps out of the water (`feel/theCast.ts`)',
    // Water thrown up as it comes out.
    tones: [sweep(noise(2600, 0.14, 0.05), 5200)],
  },
  fishDives: {
    channel: 'world',
    moment: 'What leapt out of the water goes back in, still on the line (`feel/theCast.ts`)',
    // The slap of it going under.
    tones: [sweep(noise(3400, 0.2, 0.06), 900), sweep(tri(330, 0.1, 0.055), 131)],
  },
  fishBite: {
    channel: 'world',
    moment: 'Something takes the float under - a Pokemon is on the hook',
    // Two sharp jerks on the line, the second higher: a tug, not a fanfare,
    // because the fight it starts brings its own sound with it.
    tones: [sweep(sq(330, 0.05, 0.06), 494), sweep(sq(392, 0.07, 0.06, 0.08), 659)],
  },
  encounter: {
    channel: 'world',
    moment: 'The tall grass produces a wild Pokemon',
    tones: run([262, 330, 392, 523], 0.07, 0.07, 0.06),
  },

  // --- alert: things that are coming for you -----------------------------
  trainerSpotted: {
    channel: 'alert',
    ducksMusic: true,
    moment: 'A trainer sees you, or you accept their challenge',
    tones: [sq(988, 0.06, 0.07), sq(1319, 0.18, 0.07, 0.06)],
  },
  hunterArrival: {
    channel: 'alert',
    ducksMusic: true,
    moment: 'The rival hunter enters the raid',
    tones: [saw(147, 0.16, 0.07), saw(139, 0.16, 0.07, 0.16), sq(110, 0.3, 0.065, 0.32)],
  },
  hardHunterNear: {
    channel: 'alert',
    ducksMusic: true,
    moment: 'GIOVANNI, the one hard hunter, comes within warning distance, seen or not',
    // Lower and slower than the arrival's sting, falling, so it reads as a different and worse thing.
    tones: [saw(98, 0.18, 0.08), saw(92, 0.18, 0.08, 0.2), saw(82, 0.3, 0.075, 0.4)],
  },
  hunterNear: {
    channel: 'alert',
    moment: 'The hunter closes to within a few tiles',
    tones: [tri(82, 0.09, 0.09), tri(82, 0.12, 0.075, 0.14)],
  },
  loreleiNear: {
    channel: 'hunter',
    ducksMusic: true,
    moment: 'LORELEI is near, seen or not: ice creaking as it takes a weight, and a note that falls',
    // The sting that somebody has seen you goes up, B to E. This has the same E, in glass, and falls from it to B flat.
    tones: [
      ...[0, 0.03, 0.065, 0.105, 0.155, 0.215, 0.29].map((at, tick) => noise(3400 - tick * 220, 0.026, 0.07, at)),
      tri(1319, 0.5, 0.042, 0.2),
      // Two of them a shade apart, which is what makes it shiver.
      tri(932, 0.8, 0.034, 0.5), tri(939, 0.8, 0.026, 0.5),
    ],
  },
  loreleiIce: {
    channel: 'hall',
    ducksMusic: true,
    moment: "LORELEI's ice runs along the ground to you, and bursts up round you",
    tones: [
      held(sweep(noise(500, 0.52, 0.032), 2600)),
      ...[0, 0.1, 0.185, 0.26, 0.32, 0.37, 0.415, 0.455, 0.49].map((at, tick) => noise(3000 + tick * 200, 0.028, 0.035 + tick * 0.004, at)),
      noise(5200, 0.14, 0.04, 0.52), noise(1500, 0.24, 0.05, 0.52), tri(98, 0.2, 0.06, 0.52),
      ...run([932, 1109, 1319, 1568], 0.09, 0.022, 0.035, 'triangle').map((tone) => ({ ...tone, delay: (tone.delay ?? 0) + 0.54 })),
    ],
  },
  brunoNear: {
    channel: 'hunter',
    ducksMusic: true,
    moment: 'BRUNO is near, seen or not: two knuckles cracking, and two thuds of the ground',
    tones: [
      // A knuckle is three small snaps so close they are one, the last the sharpest, with a knock of bone in it. The second hand's is lower.
      ...[0, 0.16].flatMap((at, hand) => [
        noise(3400 - hand * 600, 0.014, 0.08, at), noise(2600 - hand * 400, 0.014, 0.08, at + 0.018), noise(4200 - hand * 800, 0.024, 0.1, at + 0.034),
        tri(1480 - hand * 300, 0.03, 0.09, at + 0.034),
      ]),
      ...[0.32, 0.52].flatMap((at, thud) => [tri(110 - thud * 12, 0.2, 0.09, at), sq(110 - thud * 12, 0.09, 0.05, at), noise(620 - thud * 90, 0.12, 0.07, at)]),
      noise(900, 0.3, 0.02, 0.6),
    ],
  },
  brunoStamp: {
    channel: 'hall',
    ducksMusic: true,
    moment: 'BRUNO jumps, lands, and the ground splits all the way to you and throws you off it',
    tones: [
      sweep(noise(700, 0.17, 0.025), 1900),
      tri(98, 0.22, 0.08, 0.22), noise(480, 0.16, 0.08, 0.22),
      ...[0.25, 0.3, 0.342, 0.378, 0.41, 0.438, 0.463, 0.486].map((at, tick) => noise(900 + tick * 160, 0.035, 0.035 + tick * 0.004, at)),
      noise(2200, 0.12, 0.05, 0.52), noise(640, 0.34, 0.075, 0.52), tri(82, 0.32, 0.08, 0.52),
      // And what went up comes down again.
      ...[0.82, 0.88, 0.93, 1].map((at, tick) => noise(1500 - tick * 180, 0.03, 0.03 - tick * 0.004, at)),
    ],
  },
  agathaNear: {
    channel: 'hunter',
    ducksMusic: true,
    moment: 'AGATHA is near, seen or not: a stick on stone, three times, and something under it that is not in tune',
    tones: [
      // Wood on stone: a snap, the knock of the stick, and the ground under it. All three the same, and none of them hurried.
      ...[0, 0.26, 0.52].flatMap((at) => [noise(2400, 0.016, 0.055, at), tri(740, 0.045, 0.09, at), sq(370, 0.03, 0.03, at), tri(165, 0.09, 0.04, at)]),
      // Two notes too close together, let ring.
      tri(622, 0.75, 0.03, 0.6), tri(659, 0.75, 0.026, 0.6), tri(311, 0.75, 0.03, 0.6),
    ],
  },
  agathaShadow: {
    channel: 'hall',
    ducksMusic: true,
    moment: "AGATHA goes down into her shadow, and it comes for you a tap of her stick at a time",
    tones: [
      ...[0, 0.26].flatMap((at) => [noise(2400, 0.016, 0.045, at), tri(740, 0.045, 0.085, at), sq(370, 0.03, 0.025, at), tri(165, 0.09, 0.035, at)]),
      // A breath drawn in, cut off as the light goes out; nothing; and then the third, with two notes in it that hate each other.
      held(sweep(noise(300, 0.4, 0.03, 0.02), 2200)),
      noise(3000, 0.05, 0.05, 0.52), sq(466, 0.1, 0.038, 0.52), sq(494, 0.1, 0.038, 0.52), sweep(tri(233, 0.45, 0.045, 0.52), 104), noise(500, 0.4, 0.045, 0.52),
    ],
  },
  blueNear: {
    channel: 'hunter',
    ducksMusic: true,
    moment: 'BLUE is near, seen or not: three notes whistled by somebody who has already won, and what he is holding going off',
    tones: [
      // A whistle is one pure note with breath round it, and he leans on the last of them.
      tri(988, 0.08, 0.07), noise(3200, 0.05, 0.02), tri(1175, 0.08, 0.07, 0.1), noise(3400, 0.05, 0.02, 0.1),
      sweep(tri(1480, 0.2, 0.075, 0.2), 1319), noise(3600, 0.1, 0.025, 0.2), sweep(tri(1319, 0.16, 0.06, 0.4), 988),
      sq(1568, 0.04, 0.035, 0.62), sq(1568, 0.04, 0.035, 0.72),
    ],
  },
  blueScan: {
    channel: 'hall',
    ducksMusic: true,
    moment: "BLUE's POKéDEX reads its way along the ground to you",
    tones: [
      sq(784, 0.03, 0.04), sq(1047, 0.03, 0.04, 0.05),
      // Up and up, in the small steps of a thing that counts.
      ...Array.from({ length: 8 }, (_, step) => sq(440 + step * 90, 0.03, 0.03, 0.12 + step * 0.05)),
      sweep(tri(330, 0.28, 0.05, 0.12), 990),
    ],
  },
  blueLooksUp: {
    channel: 'hunter',
    moment: 'BLUE looks up from his POKéDEX, for the first time in the fight',
    // The whistle he comes with, broken off: two of its notes, and the third goes up like a question.
    tones: [tri(988, 0.06, 0.06, 0.08), noise(3200, 0.04, 0.015, 0.08), sweep(tri(1175, 0.16, 0.07, 0.16), 1568), noise(3400, 0.06, 0.02, 0.16)],
  },
  blueFumbles: {
    channel: 'hunter',
    moment: 'BLUE fumbles his POKéDEX: hand, hand, hand, hand, and it says what it thinks of each of them',
    tones: [
      ...[0.15, 0.3, 0.45, 0.6].flatMap((at, toss) => [noise(1500, 0.025, 0.06, at), sweep(sq(toss % 2 === 0 ? 1319 : 988, 0.07, 0.035, at), toss % 2 === 0 ? 988 : 1319)]),
      // It has found somebody, and it is his.
      sq(1568, 0.04, 0.035, 0.76), sq(1568, 0.04, 0.035, 0.86),
    ],
  },
  blueDrops: {
    channel: 'hunter',
    moment: 'BLUE drops his POKéDEX: it hits the ground, and hits it again, and runs down',
    tones: [
      noise(2400, 0.04, 0.09, 0.33), tri(330, 0.06, 0.08, 0.33), noise(1800, 0.04, 0.06, 0.52), tri(262, 0.05, 0.06, 0.52),
      held(sweep(sq(988, 0.42, 0.03, 0.58), 110)),
    ],
  },
  agathaCaughtOut: {
    channel: 'hunter',
    moment: "AGATHA's shadow does not like how this is going: a squeak, and all the wind out of it",
    tones: [sweep(sq(880, 0.07, 0.03, 0.05), 1175), sweep(tri(740, 0.3, 0.08, 0.16), 262), sweep(sq(740, 0.22, 0.018, 0.16), 262)],
  },
  agathaHides: {
    channel: 'hunter',
    moment: "AGATHA's shadow is behind her before you can look: small quick feet, and then its teeth",
    tones: [
      ...[0.04, 0.1, 0.16, 0.22, 0.28].map((at, step) => noise(1500 + step * 260, 0.025, 0.05, at)),
      ...[0.46, 0.52, 0.58, 0.64, 0.7, 0.76].map((at, tooth) => sq(tooth % 2 === 0 ? 831 : 740, 0.022, 0.03, at)),
    ],
  },
  agathaStartled: {
    channel: 'hunter',
    ducksMusic: true,
    moment: "The last blow has AGATHA's shadow on its own two feet with both hands in the air, and it says so",
    tones: [
      noise(2600, 0.05, 0.04, 0.03), sweep(sq(587, 0.2, 0.04, 0.03), 1397), sweep(tri(587, 0.2, 0.08, 0.03), 1397),
      ...[0, 1, 2, 3, 4].flatMap((shake) => [tri(shake % 2 === 0 ? 1397 : 1245, 0.05, 0.07 - shake * 0.01, 0.24 + shake * 0.055), sq(shake % 2 === 0 ? 1397 : 1245, 0.05, 0.02 - shake * 0.003, 0.24 + shake * 0.055)]),
    ],
  },
  brunoLooks: {
    channel: 'hunter',
    moment: 'BRUNO opens one eye: a low note, and one that goes up from it, like a hm?',
    tones: [tri(147, 0.16, 0.09, 0.06), sq(147, 0.08, 0.025, 0.06), sweep(tri(147, 0.24, 0.09, 0.26), 220), sweep(sq(147, 0.18, 0.025, 0.26), 220)],
  },
  brunoThumps: {
    channel: 'hunter',
    moment: 'BRUNO is delighted: up go his fists, and down, and the ground comes up all round the field',
    tones: [
      sweep(noise(600, 0.2, 0.03, 0.22), 2000),
      tri(92, 0.3, 0.1, 0.46), noise(520, 0.2, 0.065, 0.46),
      ...[0.5, 0.55, 0.6, 0.66].map((at, tick) => noise(1100 + tick * 220, 0.035, 0.05 - tick * 0.006, at)),
      ...[0.78, 0.86, 0.92].map((at, tick) => noise(1500 - tick * 200, 0.03, 0.03 - tick * 0.006, at)),
    ],
  },
  brunoMoved: {
    channel: 'hunter',
    ducksMusic: true,
    moment: 'The last blow has BRUNO himself off the ground, and down he comes like a mountain would',
    tones: [
      sweep(tri(196, 0.3, 0.05, 0.04), 392), sweep(noise(500, 0.26, 0.03, 0.04), 1700),
      tri(82, 0.42, 0.1, 0.46), noise(420, 0.3, 0.07, 0.46),
      ...[0.54, 0.6, 0.67, 0.76, 0.88].map((at, tick) => noise(1300 - tick * 130, 0.035, 0.045 - tick * 0.006, at)),
    ],
  },
  loreleiShivers: {
    channel: 'hunter',
    moment: 'LORELEI is cold, on her own ice: her teeth chatter, and a glass note shakes',
    tones: [
      ...[0, 0.055, 0.11, 0.165, 0.22, 0.275, 0.33, 0.385].map((at, tick) => noise(tick % 2 === 0 ? 2900 : 2300, 0.02, 0.06, 0.12 + at)),
      ...[0, 0.11, 0.22, 0.33].map((at, tick) => tri(tick % 2 === 0 ? 1319 : 1245, 0.09, 0.035, 0.12 + at)),
    ],
  },
  loreleiAbout: {
    channel: 'hunter',
    moment: 'LORELEI is about to sneeze: ah, and higher, ah',
    tones: [
      sweep(tri(440, 0.18, 0.06, 0.08), 587), sweep(noise(900, 0.18, 0.02, 0.08), 1800),
      sweep(tri(554, 0.26, 0.07, 0.46), 831), sweep(noise(1100, 0.26, 0.025, 0.46), 2600),
    ],
  },
  loreleiSneezes: {
    channel: 'hunter',
    ducksMusic: true,
    moment: "LORELEI sneezes, and every bit of her ice goes up with it and comes down again as glass",
    tones: [
      noise(2600, 0.1, 0.08), sweep(sq(1175, 0.12, 0.05), 330),
      // It goes, from under her Pokemon outwards.
      noise(1500, 0.16, 0.06, 0.12), tri(98, 0.2, 0.06, 0.12), noise(5200, 0.2, 0.04, 0.16),
      ...[0.3, 0.36, 0.44, 0.5, 0.59, 0.68, 0.76, 0.87, 0.98, 1.1].map((at, bit) => tri([1568, 1245, 1397, 1047, 1480, 1175, 1319, 988, 1397, 1109][bit], 0.13, 0.04 - bit * 0.0025, at)),
      ...[0.34, 0.47, 0.63, 0.82, 1.04].map((at, bit) => noise(4600 + bit * 200, 0.03, 0.035 - bit * 0.004, at)),
    ],
  },
  lanceLower: {
    channel: 'hunter',
    moment: "LANCE's dragon has seen that blow, and comes lower: one slow beat of its wings, a long way up",
    tones: [held(sweep(noise(1300, 0.26, 0.06, 0.05), 380)), tri(147, 0.18, 0.05, 0.1), held(sweep(noise(700, 0.4, 0.035, 0.34), 260))],
  },
  lanceOver: {
    channel: 'hunter',
    moment: "LANCE's dragon is right over the field, and stays: two beats, and the second is nearer",
    tones: [0, 0.4].flatMap((at, nearer) => [
      held(sweep(noise(1500 + nearer * 400, 0.24, 0.07 + nearer * 0.02, at + 0.04), 420)), tri(130 - nearer * 20, 0.2, 0.05 + nearer * 0.02, at + 0.08),
    ]),
  },
  lanceTurns: {
    channel: 'hunter',
    ducksMusic: true,
    moment: 'The last blow: the dragon comes down over everything, the wind takes his cape, and LANCE turns round',
    tones: [
      held(sweep(noise(400, 0.3, 0.06), 2600)), held(sweep(noise(2600, 0.7, 0.07, 0.3), 320)), tri(98, 0.4, 0.06, 0.3),
      // The cape, cracking in it.
      ...[0.34, 0.46, 0.6].map((at, crack) => noise(3400 - crack * 400, 0.022, 0.04 - crack * 0.01, at)),
      sweep(tri(392, 0.34, 0.05, 0.62), 587), sweep(sq(392, 0.3, 0.014, 0.62), 587),
    ],
  },
  lanceNear: {
    channel: 'hunter',
    ducksMusic: true,
    moment: 'LANCE is near, seen or not: two slow beats of something with wings, the second right over you',
    tones: [
      // A beat is all the air there is pushed down at once, with a crack of the wing in it and a weight under it.
      ...[0, 0.52].flatMap((at, nearer) => [
        held(sweep(noise(1700 + nearer * 500, 0.24, 0.1, at), 480)), sweep(noise(900, 0.2, 0.03 + nearer * 0.03, at + 0.03), 400), noise(2800, 0.03, 0.03, at + 0.03),
        tri(130, 0.2, 0.03, at + 0.04),
      ]),
      held(sweep(noise(900, 0.5, 0.06, 0.82), 300)),
    ],
  },
  lanceWings: {
    channel: 'hall',
    ducksMusic: true,
    moment: 'The shadow of something with wings comes over LANCE and over you, and so does what it is the shadow of',
    tones: [
      held(sweep(noise(300, 0.3, 0.05), 1500)),
      // Right over whoever is looking: the two after it are `lanceNear`, over you.
      held(sweep(noise(2000, 0.26, 0.1, 0.31), 420)), sweep(noise(900, 0.2, 0.05, 0.34), 400), noise(2800, 0.03, 0.03, 0.34), tri(130, 0.22, 0.035, 0.35),
    ],
  },
  heartbeat: {
    channel: 'heart',
    moment: "The player's heart while a hunter is close: faster and louder the nearer it is",
    // Two soft knocks, the second lower. The noise is what a phone's speaker has to say it with.
    tones: [tri(110, 0.07, 0.1), noise(260, 0.05, 0.07), tri(87, 0.1, 0.09, 0.15), noise(200, 0.07, 0.05, 0.15)],
  },
  hunterSnag: {
    channel: 'world',
    moment: 'A hunter running flat out snags on a corner and loses a step',
    tones: [noise(700, 0.05, 0.06), tri(98, 0.07, 0.05, 0.02)],
  },
  hunterContact: {
    channel: 'alert',
    ducksMusic: true,
    moment: 'The hunter catches you',
    tones: [saw(220, 0.07, 0.08), saw(220, 0.07, 0.08, 0.09), sq(165, 0.24, 0.07, 0.18)],
  },
  hunterResume: {
    channel: 'alert',
    moment: 'The hunter stops searching and is back on your trail',
    tones: [sq(294, 0.07, 0.06), sq(277, 0.07, 0.06, 0.1), sq(294, 0.12, 0.06, 0.2)],
  },
  oakRings: {
    // An alert, never the cursor's channel: two trills are longer than a
    // cursor may be, and a footstep cuts whatever the cursor's channel is
    // saying, which would end the ring on its first note. Nothing else on
    // this channel sounds with it: it waits for the hunters and their sting
    // (`WorldScene.hunterHasTheStage`) and the clock's own alert is half a
    // minute after the ring about the clock.
    channel: 'alert',
    ducksMusic: true,
    moment: "Oak has news: the OAK key beside the game lights, and rings once (`objectives/oakRings.ts`)",
    // A telephone's two trills, high and thin so it sits over the hunters' low sting and is never mistaken for it.
    tones: [...run([1319, 1568, 1319, 1568], 0.045, 0.045, 0.05), ...run([1319, 1568, 1319, 1568], 0.045, 0.045, 0.05).map((tone) => ({ ...tone, delay: (tone.delay ?? 0) + 0.32 }))],
  },
  clockUrgent: {
    channel: 'alert',
    moment: 'The raid clock crosses into its urgent tier',
    tones: run([784, 784, 784], 0.08, 0.065, 0.16),
  },
  clockWound: {
    channel: 'alert',
    moment: "The clock winds itself up from the first raids' 2:30 to the full 5:00 (`ui/woundClock.ts`)",
    // Ten clicks of a key turned in its back, each a little higher, and a small bell as it is full.
    tones: [...run([392, 440, 494, 523, 587, 659, 698, 784, 880, 988], 0.03, 0.05, 0.06, 'triangle'), tri(1568, 0.1, 0.06, 0.6)],
  },
  clockEnraged: {
    channel: 'alert',
    ducksMusic: true,
    moment: 'The clock runs out of patience and the raid turns hostile',
    tones: run([880, 831, 880, 831], 0.08, 0.06, 0.1, 'sawtooth'),
  },

  // --- battle ------------------------------------------------------------
  battleStart: {
    channel: 'battle',
    moment: 'A trainer or hunter fight opens',
    tones: run([196, 247, 294, 392], 0.06, 0.06, 0.05, 'sawtooth'),
  },
  sendOut: {
    channel: 'battle',
    moment: 'A Pokemon is sent out or switched in',
    tones: [noise(3200, 0.05, 0.04), sweep(sq(523, 0.12, 0.055, 0.03), 784)],
  },
  hitPhysical: {
    channel: 'battle',
    moment: 'A physical move lands',
    tones: [noise(1200, 0.07, 0.07), saw(180, 0.05, 0.07), sq(90, 0.1, 0.06, 0.025)],
  },
  lowKick: {
    channel: 'battle',
    moment: 'A Low Kick takes the legs from under somebody',
    // A foot scuffing along the ground, the knock of it on a shin, and a bump as they come down.
    tones: [noise(900, 0.09, 0.06), saw(220, 0.04, 0.07, 0.06), sweep(sq(165, 0.1, 0.06, 0.09), 82), noise(500, 0.07, 0.06, 0.16)],
  },
  hitSpecial: {
    channel: 'battle',
    moment: 'A special move lands',
    tones: [sweep(sq(880, 0.14, 0.06), 220), noise(4200, 0.1, 0.035, 0.03)],
  },
  hitHeavy: {
    channel: 'battle',
    moment: 'A big blow lands and the picture stops: a critical, a super effective one, a knockout, or two fifths of a bar',
    // The crack at once, and the weight falling away under it for as long as the picture stands still.
    tones: [noise(2600, 0.05, 0.08), sweep(saw(262, 0.16, 0.08), 82), sweep(sq(131, 0.22, 0.06, 0.03), 82), noise(420, 0.18, 0.06, 0.05)],
  },
  statusMove: {
    channel: 'battle',
    moment: 'A status move is used',
    tones: run([440, 554, 440, 554], 0.05, 0.05, 0.05, 'triangle'),
  },
  criticalHit: {
    channel: 'battle',
    moment: 'A critical hit',
    tones: [saw(220, 0.06, 0.1), sq(440, 0.08, 0.075, 0.035), tri(110, 0.14, 0.075, 0.055)],
  },
  superEffective: {
    channel: 'battle',
    moment: "It's super effective",
    tones: [noise(5000, 0.05, 0.04), sq(659, 0.05, 0.065), sq(988, 0.12, 0.065, 0.05)],
  },
  notVeryEffective: {
    channel: 'battle',
    moment: "It's not very effective",
    tones: [tri(247, 0.1, 0.07), tri(196, 0.14, 0.06, 0.08)],
  },
  noEffect: {
    channel: 'battle',
    moment: 'The move does not affect the target',
    tones: [tri(147, 0.2, 0.06)],
  },
  miss: {
    channel: 'battle',
    moment: 'An attack misses',
    tones: [sweep(tri(700, 0.12, 0.045), 300)],
  },
  statUp: {
    channel: 'battle',
    moment: 'A stat rises',
    tones: run([440, 554, 659], 0.05, 0.055, 0.05),
  },
  statDown: {
    channel: 'battle',
    moment: 'A stat falls',
    tones: run([659, 554, 440], 0.05, 0.06, 0.05, 'triangle'),
  },
  statusApplied: {
    channel: 'battle',
    moment: 'Poison, burn, sleep, paralysis, freeze or confusion takes hold',
    tones: run([311, 294, 277], 0.08, 0.055, 0.08),
  },
  statusDamage: {
    channel: 'battle',
    moment: 'A status or confusion costs HP',
    tones: [saw(233, 0.06, 0.06), noise(1500, 0.06, 0.04, 0.02)],
  },
  // --- battle: the gear ----------------------------------------------------
  // Two sounds, because two of the four gear effects happen to the player rather
  // than being chosen by them: a Focus Band taking a blow, and Leftovers giving
  // a little back. The other two ride on sounds the screen already has - a Quick
  // Claw is a stat rising in every way that matters to the ear, and Life Orb
  // recoil is self-inflicted damage, which is what `statusDamage` already is.
  gearHeld: {
    channel: 'battle',
    moment: 'Held gear takes the blow: a Focus Band leaves its holder on 1 HP',
    tones: [sq(147, 0.07, 0.07), sweep(tri(330, 0.2, 0.06, 0.06), 494)],
  },
  gearTick: {
    channel: 'battle',
    moment: 'Held gear pays out at the end of a turn: Leftovers',
    tones: [tri(784, 0.06, 0.05), tri(1047, 0.09, 0.045, 0.06)],
  },
  lowHp: {
    // Not `battle`: it fires on the same frame as the hit that caused it, and
    // on the hit's own channel it would cut the hit off.
    channel: 'alert',
    moment: 'Your Pokemon drops into critical HP',
    // Held back a beat so the hit is heard and then the alarm, not both at once.
    tones: [sq(880, 0.08, 0.07, 0.14), sq(880, 0.08, 0.07, 0.3)],
  },
  faint: {
    channel: 'battle',
    moment: 'A Pokemon faints, when its cry cannot sound',
    tones: run([523, 440, 349, 262], 0.13, 0.065, 0.1),
  },
  ballThrow: {
    channel: 'battle',
    moment: 'A Poké Ball is thrown',
    tones: [sweep(tri(400, 0.18, 0.06), 1200)],
  },
  ballOpen: {
    channel: 'battle',
    moment: 'A thrown ball opens on a Pokemon and draws it in',
    tones: [noise(3200, 0.04, 0.04), sweep(tri(1320, 0.22, 0.05, 0.02), 440)],
  },
  ballShake: {
    channel: 'battle',
    moment: 'The ball shakes',
    tones: [sq(196, 0.04, 0.06), tri(147, 0.07, 0.07, 0.04)],
  },
  ballLastShake: {
    channel: 'battle',
    moment: 'The last shake a ball can have, in slow motion: once for each way it leans',
    // The shake's own knock, lower and drawn out.
    tones: [sq(131, 0.05, 0.05), tri(131, 0.2, 0.08, 0.03), tri(98, 0.16, 0.06, 0.14)],
  },
  ballClick: {
    channel: 'battle',
    moment: 'The ball clicks shut on a catch',
    tones: [noise(6000, 0.012, 0.09), sq(1568, 0.02, 0.05, 0.008), noise(3000, 0.03, 0.07, 0.05), tri(523, 0.06, 0.07, 0.05)],
  },
  ballBreak: {
    channel: 'battle',
    moment: 'The Pokemon breaks free',
    tones: [noise(3000, 0.1, 0.06), sweep(saw(330, 0.14, 0.055, 0.02), 165)],
  },
  flee: {
    channel: 'battle',
    moment: 'An escape succeeds',
    tones: run([659, 523, 392, 330], 0.04, 0.055, 0.04),
  },
  xpGain: {
    channel: 'battle',
    moment: 'Experience is awarded',
    tones: [sweep(tri(392, 0.2, 0.045), 784)],
  },

  // --- cry: a Pokemon's own voice ---------------------------------------
  cry: {
    channel: 'cry',
    moment: "A Pokemon's own cry: it appears, is sent out or switched in, or is caught",
    cryPitch: 15360,
    standIn: 'sendOut',
  },
  faintCry: {
    channel: 'cry',
    moment: 'A Pokemon faints: its own cry, lower and drawn out',
    cryPitch: 14440,
    standIn: 'faint',
  },

  // --- fanfare: the raid keeps score -------------------------------------
  arenaHorn: {
    channel: 'fanfare',
    moment: 'Over the fence of the Raid Arena: the hall answers, with fire all the way round',
    // A great low horn, one long note, the hall's rather than a ship's: under
    // the Seagallop's by a tone, with a third at the end of it.
    tones: [saw(82, 0.55, 0.055), saw(123, 0.55, 0.04), saw(82, 0.3, 0.05, 0.5), saw(104, 0.3, 0.035, 0.5)],
  },
  shipHorn: {
    channel: 'fanfare',
    moment: 'The Seagallop sounds her horn as a raid comes home',
    // Two long blasts of a ship's horn - a low fifth, sawtooth for the reed
    // of it - the second a little shorter, the way a boat says it is in.
    tones: [
      saw(98, 0.4, 0.05),
      saw(147, 0.4, 0.035),
      saw(98, 0.34, 0.05, 0.52),
      saw(147, 0.34, 0.035, 0.52),
    ],
  },
  levelUp: {
    channel: 'fanfare',
    moment: 'A Pokemon grows a level',
    tones: run([523, 659, 784, 1047], 0.11, 0.07, 0.09),
  },
  /**
   * Higher and longer than `levelUp`, because it is the rarest thing the raid
   * can announce: the line it rides on is heard maybe twice in a save.
   */
  evolved: {
    channel: 'fanfare',
    moment: 'A Pokemon becomes another species',
    tones: [
      ...run([523, 622, 740], 0.07, 0.06, 0.07),
      sq(880, 0.1, 0.065, 0.21),
      sq(1175, 0.12, 0.07, 0.31),
      sq(1568, 0.36, 0.07, 0.43),
      tri(330, 0.36, 0.05, 0.43),
    ],
  },
  // The two of them take turns, sooner and louder each time (`ui/Evolves.ts`), and B shuts them up.
  stoneBursts: {
    channel: 'battle',
    moment: 'A stone bursts into light over the Pokemon it was given to (`feel/stoneMoment.ts`)',
    // It cracks, and the light in it comes out ringing.
    tones: [sweep(noise(3000, 0.12, 0.06), 5800), tri(988, 0.14, 0.07, 0.04), tri(1319, 0.16, 0.06, 0.1), tri(1568, 0.3, 0.05, 0.16)],
  },
  evolvesOn: {
    channel: 'battle',
    moment: 'A Pokemon evolving: it takes its new shape for an instant',
    tones: [tri(784, 0.12, 0.075), sq(1175, 0.1, 0.03, 0.03)],
  },
  evolvesBack: {
    channel: 'battle',
    moment: 'A Pokemon evolving: it is itself again for an instant',
    tones: [tri(523, 0.12, 0.075), sq(784, 0.1, 0.03, 0.03)],
  },
  moveForgotten: {
    channel: 'battle',
    moment: '1, 2, and... poof: a move is forgotten',
    tones: [sweep(tri(294, 0.1, 0.06), 1175), noise(2600, 0.14, 0.05, 0.06), sweep(tri(1175, 0.2, 0.035, 0.09), 587)],
  },
  moveLearned: {
    channel: 'fanfare',
    moment: 'A new move is learned',
    tones: [sq(1047, 0.08, 0.06), sq(1319, 0.08, 0.06, 0.08), sq(1568, 0.2, 0.06, 0.16), tri(523, 0.3, 0.05, 0.16)],
  },
  catchSuccess: {
    channel: 'fanfare',
    moment: 'The catch holds',
    tones: [...run([587, 740, 880], 0.08, 0.065, 0.08), sq(1175, 0.28, 0.065, 0.24), tri(294, 0.28, 0.05, 0.24)],
  },
  victory: {
    channel: 'fanfare',
    moment: 'A trainer or the hunter is beaten',
    tones: [sq(523, 0.07, 0.065), sq(523, 0.07, 0.065, 0.09), sq(523, 0.07, 0.065, 0.18), sq(659, 0.1, 0.065, 0.27), sq(784, 0.26, 0.07, 0.38), tri(196, 0.26, 0.05, 0.38)],
  },
  lastStep: {
    channel: 'world',
    moment: 'The last step of a raid, on to the ride home, as the world goes slow under it',
    // A breath drawn in: air rising, and a low note leaning up under it.
    tones: [held(sweep(noise(500, 0.42, 0.012), 1600)), sweep(tri(147, 0.42, 0.05), 220)],
  },
  extract: {
    channel: 'fanfare',
    moment: 'Extraction - the haul is out',
    tones: run([392, 523, 659, 784, 1047], 0.1, 0.075, 0.055),
  },
  homeLight: {
    channel: 'world',
    moment: 'The ride home: a thing brought back lights a window in the town',
    // A small bell far off over water: one struck note and its fifth, left to
    // ring. Quiet, because it says itself up to six times in a second and a half.
    tones: [tri(1047, 0.05, 0.05), tri(1568, 0.26, 0.045, 0.04)],
  },
  homeLightLast: {
    channel: 'world',
    moment: 'The ride home: the last of the haul lights its window',
    // The same bell, come to rest on the chord under it: they are all home.
    tones: [tri(1047, 0.05, 0.05), tri(1568, 0.1, 0.05, 0.04), tri(1319, 0.42, 0.05, 0.12), tri(784, 0.42, 0.035, 0.12)],
  },
  haulDrop: {
    channel: 'world',
    moment: 'The result card: a thing from the haul drops into the sack',
    // A soft "plop" into cloth: a short note that falls, with a pinch of noise
    // for the canvas. Quiet and quick, because it says itself up to five times.
    tones: [sweep(tri(880, 0.06, 0.06), 523), noise(1400, 0.04, 0.03, 0.03)],
  },
  haulStowed: {
    channel: 'fanfare',
    moment: 'The result card: the last of the haul is in THE CHEST',
    // The drop's note again, and a bell over it: a quick rise to a held top
    // note, shorter and lower than the contract's, because it closes a little
    // thing rather than a job.
    tones: [sq(784, 0.06, 0.055), sq(1047, 0.06, 0.055, 0.07), tri(1568, 0.32, 0.06, 0.14), tri(523, 0.32, 0.045, 0.14)],
  },
  everyGymBeaten: {
    channel: 'fanfare',
    moment: "Every gym in the vale beaten: the badges rise over the player's head in the yard",
    // The contract's rising run taken a step further and held, under a long
    // bell: the biggest thing the harbour says, so the longest fanfare in it.
    tones: [
      sq(523, 0.09, 0.06),
      sq(659, 0.09, 0.06, 0.1),
      sq(784, 0.09, 0.06, 0.2),
      sq(1047, 0.12, 0.065, 0.3),
      sq(784, 0.08, 0.06, 0.46),
      sq(1047, 0.4, 0.07, 0.56),
      tri(262, 0.4, 0.05, 0.56),
      tri(1568, 0.4, 0.04, 0.56),
    ],
  },
  contractBanked: {
    channel: 'fanfare',
    moment: 'The result screen stamps a banked job DONE',
    // The stamp comes down first - a low thump with the slap of ink in it -
    // and the fanfare rises off it, so the two are one sound and the picture
    // has one moment to keep time with (`ExtractionScene`, the DONE stamp).
    tones: [
      sweep(tri(180, 0.1, 0.1), 90),
      noise(700, 0.05, 0.06),
      sq(659, 0.08, 0.06, 0.14),
      sq(784, 0.08, 0.06, 0.23),
      sq(1047, 0.08, 0.06, 0.32),
      sq(1319, 0.24, 0.065, 0.41),
      tri(330, 0.3, 0.05, 0.41),
    ],
  },
  missionGiven: {
    channel: 'fanfare',
    moment: "A mission given in THE HARBOUR: its ribbon stamped onto the screen",
    // The ribbon comes down as the DONE stamp does, a thump with the slap of
    // ink in it, and three notes rise off it a step lower than a job banked:
    // a thing to go and do, not a thing done (`base/missionStamp.ts`).
    tones: [
      sweep(tri(160, 0.12, 0.1), 80),
      noise(600, 0.05, 0.06),
      sq(523, 0.09, 0.06, 0.12),
      sq(659, 0.09, 0.06, 0.21),
      sq(784, 0.26, 0.065, 0.3),
      tri(262, 0.32, 0.05, 0.3),
    ],
  },
  keyTurns: {
    channel: 'world',
    moment: 'A key turned in a door in THE HARBOUR: THE BOLTHOLE, opened with its key',
    // Two clicks, the bolt drawn back on the second.
    tones: [noise(2400, 0.03, 0.05), noise(1600, 0.04, 0.06, 0.11), sq(196, 0.05, 0.03, 0.11)],
  },
  nameLetter: {
    channel: 'world',
    moment: "A letter of the player's name knocked on to the plate over their own front door (`feel/nameGoesUp.ts`)",
    // One tap of a small hammer on a board: the tap, and the wood under it.
    tones: [noise(1100, 0.03, 0.05), sweep(tri(349, 0.07, 0.07), 220)],
  },
  nameLetterOff: {
    channel: 'world',
    moment: 'A letter taken back falls off the plate',
    // It slips, and is gone into the window box.
    tones: [sweep(tri(440, 0.13, 0.06), 165), noise(500, 0.05, 0.03, 0.13)],
  },
  nameUp: {
    channel: 'fanfare',
    moment: "The player's name is theirs, and up over their own front door",
    // Three steps up to the door and in: the last of them held, over the note it began on.
    tones: [...run([523, 659, 784], 0.09, 0.06, 0.09), tri(1047, 0.45, 0.06, 0.28), tri(523, 0.45, 0.045, 0.28)],
  },
  pokeFlute: {
    channel: 'fanfare',
    moment: 'The Poké Flute played from the raid pack',
    // A flute is a triangle: a catchy little run up and back, with a long top
    // note, kept inside a fanfare's second as FireRed's tune is not.
    tones: [
      tri(784, 0.11, 0.07),
      tri(659, 0.11, 0.07, 0.12),
      tri(523, 0.11, 0.07, 0.24),
      tri(659, 0.11, 0.07, 0.36),
      tri(784, 0.11, 0.07, 0.48),
      tri(1047, 0.36, 0.075, 0.6),
    ],
  },
  repelSpray: {
    channel: 'world',
    moment: 'A Repel sprayed from the raid pack',
    // A spray is a hiss: a bright burst of noise that thins as it goes, with a
    // second shorter puff, so it reads as an aerosol rather than as grass.
    tones: [sweep(noise(5200, 0.22, 0.05), 3600), noise(5800, 0.08, 0.035, 0.26)],
  },
  bellToll: {
    channel: 'fanfare',
    moment: 'The drowned bell tolls under the water, and something comes up',
    // One stroke of a big bell heard through water: the clapper's knock, a low
    // fundamental held to the end of the second, and the minor-third hum a
    // church bell has above it, dying first.
    tones: [noise(1800, 0.05, 0.03), tri(147, 0.95, 0.085), tri(294, 0.7, 0.045), tri(349, 0.45, 0.03)],
  },
  itemObtained: {
    channel: 'fanfare',
    moment: "Something is yours for good: Oak's Pokédex reward, a beaten boss's gear",
    // FireRed's obtained-an-item jingle is a quick climb to a held top note;
    // this is that shape, a third above the contract's. One jingle for every
    // thing handed over, as FireRed has one.
    tones: [sq(784, 0.07, 0.06), sq(988, 0.07, 0.06, 0.08), sq(1175, 0.07, 0.06, 0.16), sq(1568, 0.3, 0.065, 0.24), tri(392, 0.32, 0.05, 0.24)],
  },
  clockExpired: {
    channel: 'fanfare',
    moment: 'The raid clock hits zero',
    tones: [tri(440, 0.18, 0.08), tri(440, 0.18, 0.08, 0.2), tri(440, 0.18, 0.08, 0.4), saw(110, 0.3, 0.06, 0.6)],
  },
  wipe: {
    channel: 'fanfare',
    moment: 'The last Pokemon falls and the raid is lost',
    tones: run([330, 262, 196], 0.14, 0.08, 0.09, 'sawtooth'),
  },
  lossTaken: {
    channel: 'fanfare',
    moment: 'The defeat line-up: what you carried is taken',
    tones: [sweep(saw(196, 0.22, 0.06), 98), noise(700, 0.12, 0.04, 0.05)],
  },
  secureHeld: {
    channel: 'fanfare',
    moment: 'The defeat line-up: the secure slot held',
    tones: [tri(392, 0.08, 0.06), sq(587, 0.2, 0.055, 0.08)],
  },
} as const satisfies Record<string, SoundEffect>;

export type SoundEffectName = keyof typeof SOUND_EFFECTS;

export const SOUND_EFFECT_NAMES = Object.keys(SOUND_EFFECTS) as SoundEffectName[];

function later(seconds: number): (tone: SoundTone) => SoundTone {
  return (tone) => ({ ...tone, delay: (tone.delay ?? 0) + seconds });
}

/** The effects made of tones, which is every effect but a cry. */
export type ToneEffectName = {
  [K in SoundEffectName]: (typeof SOUND_EFFECTS)[K] extends { readonly tones: unknown } ? K : never;
}[SoundEffectName];

export type CryEffectName = Exclude<SoundEffectName, ToneEffectName>;

/** How long a tone effect sounds for, start to silence, in seconds. A cry is as long as its sample. */
export function soundEffectLength(effect: ToneEffect): number {
  return Math.max(...effect.tones.map((tone) => (tone.delay ?? 0) + tone.duration));
}
