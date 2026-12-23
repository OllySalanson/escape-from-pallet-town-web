import { isPlaytestRun } from '../dev/playtestMode';
import { capRider } from '../hub/capRider';
import { errandDistrict, errandThing } from '../hub/errands';
import { isFirstRaid, OPENING_RAIDS } from '../hub/firstRaid';
import { isPidgeyRaid, PIDGEY_MISSION } from '../hub/pidgeyMission';
import { pokedexOwned } from '../hub/pokedex';
import { RaidOutlook, type MissionAt } from '../hub/raidOutlook';
import { formatRecoveryClock } from '../hub/recovery';
import type { GridPosition } from '../movement/gridMovement';
import { friendRoom } from '../raidRoom/friendRoom';
import type { Pokemon } from '../pokemon';
import { landingPlace, requireInsertion, runInsertion, type RunInsertion, type RunInsertionId } from '../run/runGeneration';
import { raidsDeployed } from '../save/SaveManager';
import type { StashedPokemon } from '../stash';
import { owesTheFirstCatch } from '../world/firstCatch';
import { heldRoomMapId, offeredInsertions, type ArenaKit } from './arenaKit';
import { missionTitle } from './bankMissions';
import type { EdgeFriend, EdgeGoal, EdgeMember, EdgeShown, Point } from './overTheShoulder';
import { isFollowerSpecies } from './partner';

/**
 * What the view over the player's shoulder shows (`overTheShoulder.ts`), read
 * off the save and what has been picked for the raid: the same reading
 * `HubScene.startRun` starts it from (`hub/raidOutlook.ts`), so what is seen is
 * what is jumped into. Phaser-free.
 */

/** From which raid the sky over it is offered: a first is told of nothing but where and who, and a second has the mission to look at. */
const SKY_FROM_RAIDS = OPENING_RAIDS;

/** The pit's floor under them: which map is on it, and where on the picture a tile of it is (`ArenaView.floorPixelOf`). */
export interface EdgeFloor {
  readonly mapId: string;
  point(tile: GridPosition): Point;
}

type EdgeKit = Pick<ArenaKit, 'game' | 'flow' | 'picks'>;

/** Below this share of their HP somebody's bar stands over them. */
const HURT_BELOW_SHARE = 1 / 2;

/** Whether somebody is in no state to go over: below half their HP, or with a status on them. */
export const isHurt = ({ primaryStatus, currentHp, maxHp }: Pick<Pokemon, 'primaryStatus' | 'currentHp' | 'maxHp'>): boolean =>
  primaryStatus !== null || currentHp < maxHp * HURT_BELOW_SHARE;

/**
 * The ways in the view goes through, map by map as they are offered and west to
 * east on each, so RIGHT goes the way the lights lie: while a room is held, only
 * those on its map. A first raid goes where Oak has walked them, and MISSION 1 where
 * its PIDGEY is, so a map a player made is not there to be gone to until after.
 */
export function edgeWays(kit: EdgeKit): readonly RunInsertion[] {
  const opening = isFirstRaid(kit.game.raidProgress) || isPidgeyRaid(kit.game.raidProgress);
  const held = heldRoomMapId() ?? (opening ? requireInsertion(kit.flow.insertionId).mapId : null);
  const ways = offeredInsertions(kit.game.raidProgress).filter(({ mapId }) => !held || mapId === held);
  const maps = [...new Set(ways.map(({ mapId }) => mapId))];
  return ways.sort((a, b) => maps.indexOf(a.mapId) - maps.indexOf(b.mapId) || a.position.x - b.position.x || a.position.y - b.position.y);
}

/** The way in the hall was last jumped from, and the mission that was in hand then, if one was. */
export interface LastLanding {
  readonly id: RunInsertionId;
  readonly errandId: string | undefined;
}

/** What is jumped with now, for the hall's next opening. */
export const landingJumpedFrom = (kit: EdgeKit): LastLanding => ({
  id: kit.flow.insertionId,
  errandId: new RaidOutlook(kit.game, kit.picks).missionAt(kit.flow.insertionId)?.errandId,
});

/**
 * The way in the hall opens on. For a mission not yet gone out for, the one it
 * lands by (`Errand.landsAt`), or for one that names none here the one
 * nearest the thing, so the light is beside Oak's ribbon and JUMP is a good
 * answer: a newcomer's third raid opened on the far one of two, the ribbon
 * plainly over the other (22 Dec 2026, finding 14). Out for the same thing
 * again, or for none, it is the one they last went by, which they may have
 * chosen; and with neither, the first there is.
 */
export function landingToOpenOn(kit: EdgeKit, last: LastLanding | null): RunInsertionId {
  const { flow, game } = kit;
  const ways = offeredInsertions(game.raidProgress);
  const mission = new RaidOutlook(game, kit.picks).missionAt(flow.insertionId);
  const again = last && ways.some(({ id }) => id === last.id) ? last : null;
  if (again && (!mission || again.errandId === mission.errandId)) {
    return again.id;
  }
  const itsOwn = ways.find(({ id }) => id === mission?.errand.landsAt);
  if (itsOwn) {
    return itsOwn.id;
  }
  const lies = mission && missionLies(mission, kit);
  const near = lies ? ways.filter(({ mapId }) => mapId === mission.errand.mapId) : [];
  if (!lies || near.length === 0) {
    return again?.id ?? flow.insertionId;
  }
  const away = ({ position }: RunInsertion): number => Math.hypot(position.x - lies.x, position.y - lies.y);
  return near.reduce((best, way) => (away(way) < away(best) ? way : best)).id;
}

export function edgeShown(kit: EdgeKit, floor: EdgeFloor, now: Date = new Date()): EdgeShown {
  const { game, flow, picks } = kit;
  const first = isFirstRaid(game.raidProgress);
  const pidgey = isPidgeyRaid(game.raidProgress);
  const chosen = flow.insertionId;
  const outlook = new RaidOutlook(game, picks, () => now);
  const point = (mapId: string, tile: GridPosition): Point | null => (mapId === floor.mapId ? floor.point(tile) : null);
  const skies = !first && raidsDeployed(game.raidProgress) >= SKY_FROM_RAIDS ? outlook.skies.length : 1;
  const haul = game.raidProgress.lostHaul;
  return {
    mapId: floor.mapId,
    members: edgeMembers(flow),
    places: edgeWays(kit).map((way) => ({ id: way.id, name: landingPlace(way).toUpperCase(), at: point(way.mapId, way.position) })),
    chosen,
    // A first raid is out for the raid itself; gone home from with no PIDGEY, the next one says so.
    goal: first ? { kind: 'none', name: '', at: null } : pidgey ? { kind: 'mission', name: PIDGEY_MISSION.title, at: null } : goalOf(outlook, kit, floor),
    goals: first || pidgey ? 1 : outlook.aimsAt(chosen).length,
    sky: outlook.light,
    skies,
    clock:
      !isPlaytestRun() && (skies > 1 || outlook.pendingRecoveryMs > 0)
        ? { words: formatRecoveryClock(outlook.clockMs), short: outlook.pendingRecoveryMs > 0 }
        : null,
    // A job that takes longer than the raid has was taken by a friend who had
    // not done the sum (AI playtest, 23 Nov 2026), and is lost whatever is packed.
    warning: first || pidgey ? null : outlook.jobTooLong(chosen) ? 'LONGER THAN THE RAID' : packWarning(kit),
    room: roomNote(),
    friends: friendsBound(floor),
    lostAt: haul ? point(haul.mapId, haul.position) : null,
    ship: first,
    canGoBack: !first,
  };
}

/** The partner first, whoever rides on the cap (`hub/capRider.ts`), and the rest as they were picked. */
function edgeMembers(flow: ArenaKit['flow']): readonly EdgeMember[] {
  const partner = flow.partnerOnRaid;
  const secured = flow.securedPokemon;
  const rider = capRider(secured);
  const member = (stored: StashedPokemon): EdgeMember[] => {
    const { pokemon } = stored;
    const species = pokemon.base.id;
    if (!isFollowerSpecies(species)) {
      return [];
    }
    return [
      {
        species,
        shiny: pokemon.shiny,
        rides: stored === rider,
        safe: stored === partner || secured.includes(stored),
        ...(!isPlaytestRun() && isHurt(pokemon) ? { hurt: pokemon.currentHp / pokemon.maxHp } : {}),
      },
    ];
  };
  return [
    ...(partner ? member(partner) : []),
    ...(rider ? member(rider) : []),
    ...flow.party.filter((stored) => stored !== partner && stored !== rider).flatMap(member),
  ];
}

/** What the raid is out for as picked, and where on the map that is. */
function goalOf(outlook: RaidOutlook, kit: EdgeKit, floor: EdgeFloor): EdgeGoal {
  const chosen = kit.flow.insertionId;
  const aim = outlook.aimAt(chosen);
  const mapId = requireInsertion(chosen).mapId;
  const on = (tile: GridPosition | undefined): Point | null => (tile && mapId === floor.mapId ? floor.point(tile) : null);
  if (aim.kind === 'mission') {
    const mission = aim.mission as MissionAt;
    const title = missionTitle(mission.errand)?.title ?? errandThing(mission.errand).toUpperCase();
    return { kind: 'mission', name: title, at: on(missionLies(mission, kit)) };
  }
  if (aim.kind === 'job') {
    return { kind: 'job', name: aim.contract.name.toUpperCase(), at: on(aim.contract.markers[0]?.position) };
  }
  if (aim.kind === 'gym') {
    return { kind: 'gym', name: aim.gym.gym.building.toUpperCase(), at: on(aim.gym.door) };
  }
  return { kind: 'none', name: 'NO JOB', at: null };
}

/** Where a mission's thing is shown to be: where the last raid fell with it, or the middle of the place it is lost in. */
function missionLies({ errand, inTheLostHaul }: MissionAt, kit: EdgeKit): GridPosition | undefined {
  if (inTheLostHaul) {
    return kit.game.raidProgress.lostHaul?.position;
  }
  const area = errandDistrict(errand)?.areas[0];
  return area && { x: Math.floor(area.x + area.width / 2), y: Math.floor(area.y + area.height / 2) };
}

/** What this pack cannot do: carry a catch home, or make one. */
function packWarning({ flow, game }: EdgeKit): string | null {
  if (!flow.packsABall) {
    return 'NO POKé BALLS';
  }
  // A save's very first catch always fits (`world/firstCatch.ts` `firstCatchWalks`).
  const fits = flow.packHasRoomForACatch || owesTheFirstCatch(game.stash.listPokemon(), pokedexOwned(game.raidProgress.pokedexOwned, game.stash));
  return fits ? null : 'NO ROOM FOR A CATCH';
}

/** The friends in the room by the ways in they are going by: on this floor, and only a way in there is. */
function friendsBound(floor: EdgeFloor): readonly EdgeFriend[] {
  if (!heldRoomMapId()) {
    return [];
  }
  return (friendRoom()?.friendAims() ?? []).flatMap(({ name, landing }) => {
    const way = runInsertion(landing);
    return way?.mapId === floor.mapId ? [{ name, at: floor.point(way.position) }] : [];
  });
}

function roomNote(): string | null {
  return heldRoomMapId() ? `ROOM ${friendRoom()?.room?.code ?? ''}` : null;
}
