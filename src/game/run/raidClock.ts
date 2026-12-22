/**
 * How long one extraction raid lasts, and the schedule everything else hangs off.
 *
 * The clock only advances inside WorldScene: battles, the bag, the party screen
 * and Oak's wireless all stop or pause it. So a raid's clock cost is walking
 * plus dialogue plus deliberation, not combat, and that is what the duration has
 * to be measured against.
 *
 * Measured on the Floodplain Relay, the area every new save deploys into:
 *
 * - A tile costs `STEP_DURATION_MS` (0.15s) of held walking at any frame rate -
 *   `src/game/movement/stepClock.ts`. When this was measured a step could only
 *   end on a frame, so it was 0.15s at 60fps and about 0.23s in a headless
 *   browser; the walking figures below were taken at the slower of those.
 * - The front door (13,9) to the ranger station (12,16) is 12 tiles, the station
 *   to the contract (11,20) is 5, and the contract to the Radio Exit the
 *   station opens is 16. The contract's own route is 33 tiles: about 5 seconds
 *   of walking. The always-open South Gate is the long way home, 85 tiles by
 *   way of the contract - about 13 seconds. (These were 53 tiles to a South
 *   Gate 12 from the contract, before the map was redrawn as a vast one played
 *   a district at a time.) The contract stands three tiles of reeds from dry
 *   ground on purpose: it was first drawn south of the flooded cut, where the
 *   cheapest approach from anywhere crossed nine, and one playtest raid in ten
 *   lost its level-5 starter to the reeds before it ever reached the kit.
 * - The greediest sensible first raid - ranger station, the yard's potion, the
 *   contract, the marsh's antidote, out by the Radio Exit - is 70 tiles: about
 *   10 seconds. The flooded vault is no longer on it: it is behind two bosses.
 * - Authored dialogue types at 40 characters a second. Both signs, the radio, the
 *   vault cache, two loot pickups, the kit and the hunter warning come to about
 *   25 seconds of reading.
 *
 * So a raid that takes everything costs roughly a minute of clock played
 * fluently, and two to three minutes for a first-timer who still has to find the
 * kit. Eighteen minutes could not be spent; five can.
 *
 * Five minutes also lands the escalation on a clean curve:
 *
 * | at      | share  | what happens                                     |
 * | ------- | ------ | ------------------------------------------------ |
 * | 45s     | 15%    | Ferry Dock opens                                 |
 * | 55-75s  | 18-25% | the hunter spawns (tier 1, level 6)              |
 * | 120s    | 40%    | hunter tier 2 (level 9, two Pokemon)             |
 * | 180s    | 60%    | hunter tier 3 (level 12, three Pokemon)          |
 * | 240s    | 80%    | hunter tier 4 (level 15, four Pokemon)           |
 * | 300s    | 100%   | enrage, then `ENRAGE_GRACE_MS` to get out        |
 *
 * The fourth rung arrived with evolution, which begins at level 16 and put an
 * evolved party above the whole ladder; it is pitched at 15 so that 16 opens it.
 * Its level and its fourth Pokemon are measured over the battle engine, and why
 * it grows the team rather than evolving the rival's is documented on
 * `HUNTER_TIERS` in `src/game/world/hunter.ts`. What the *clock* decides is only
 * the spacing, and that is read in hunted time rather than raid
 * time, because the hunter is not on the map for the first 55-75s: tier 1 holds
 * the board for 45-65s of hunting and each rung after it for 60s. Sixty seconds
 * is the escape's own length - see below - so the schedule did not need a new
 * number, only re-dividing between four rungs instead of three.
 *
 * And it prices the escapes from PR #66 properly: a first flee costs 40s, an
 * eighth of the raid, and the 120s cap is nearly half of it. Against the rungs
 * above, a first escape taken the instant a rung lands still leaves 20s of that
 * rung to walk in - you are running from the hunter you fled, not from the next
 * one - while the second escape costs 60s, exactly one rung, which is the
 * escalation being felt rather than an accident of the numbers. A raid that goes
 * down with less pays the same shares of what it has (`fleePenalty.ts`).
 *
 * `raidClock.test.ts` holds those relationships against the real hunter tiers,
 * extraction points and flee schedule, so shortening the raid again cannot
 * silently strand a tier or an exit.
 */
export const RAID_DURATION_MS = 5 * 60 * 1000;

/**
 * The clock on a save's first two raids (`hub/firstRaid.ts` `raidClockFor`):
 * half the full one (Olly, 22 Dec 2026: "Do it 2 minutes 30 for the road
 * clock"). Five new players took 1:15 to 1:57 over their first raid and 1:30
 * to 2:02 over their second, so on five minutes nobody ever saw the clock
 * matter ("neither raid has scared me yet", Mo, usability test, 15 Dec 2026).
 * Half a minute more than the slowest of them, so nobody loses to it either.
 */
export const OPENING_RAID_DURATION_MS = RAID_DURATION_MS / 2;

/**
 * How much clock is left when a held mission's ride comes in without its thing
 * (`WorldScene.callTheMissionRideAtTheMinute`): a fifth of the raid, a minute
 * of the full clock. On the short clock a whole minute was up a minute and a
 * half in, as those players were reaching the thing, and Oak told them to
 * leave it.
 */
export const missionRideCalledMs = (durationMs: number): number => Math.min(60_000, Math.floor(durationMs / 5));

/**
 * The clock read as a share of the raid, so a result screen can say "80% in"
 * without repeating the duration.
 */
export const raidClockProgress = (elapsedMs: number, durationMs = RAID_DURATION_MS): number =>
  durationMs <= 0 ? 1 : Math.max(0, Math.min(1, elapsedMs / durationMs));

const minutesAndSeconds = (totalSeconds: number): string =>
  `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;

/**
 * mm:ss for a countdown - the time left, or until something happens. A part
 * second counts as a whole one, so the clock reads 0:00 only once it is out.
 */
export const formatRaidClock = (remainingMs: number): string =>
  minutesAndSeconds(Math.max(0, Math.ceil(remainingMs / 1_000)));

/**
 * mm:ss for time gone by. A part second counts for nothing, so what a result
 * screen says was used and what the HUD said was left add up to the raid: a
 * raid left with half a second on a clock that read 0:01 took 4:59, not 5:00.
 */
export const formatElapsedClock = (elapsedMs: number): string =>
  minutesAndSeconds(Math.max(0, Math.floor(elapsedMs / 1_000)));

/**
 * How much shorter than `RAID_DURATION_MS` a raid deployed with `deployedMs`
 * is - the Pokemon Center's bill, booked against it. Never below nothing: an
 * explorer run's eight hours are not a reason for anything to come later.
 */
export const clockShortfallMs = (deployedMs: number): number =>
  Number.isFinite(deployedMs) ? Math.max(0, RAID_DURATION_MS - deployedMs) : 0;

/**
 * An authored time - a timed exit, a boat's tide - in a raid that deployed
 * `shortfallMs` short. Every one is drawn against the full clock and is about
 * how long is *left*, so it comes that much sooner and stands as far before
 * the end as it was drawn to: an island whose last boat home sails at 3:20 of
 * five minutes still has it a minute and forty before the end of a raid the
 * Pokemon Center cut to three. Read against the elapsed clock alone, that
 * boat sailed after the raid was over, under a caption still counting down
 * to it (playtest of the vale's far places, B1).
 */
export const authoredTimeIn = (authoredMs: number, shortfallMs: number): number =>
  Math.max(0, authoredMs - Math.max(0, shortfallMs));
