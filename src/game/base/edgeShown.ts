import { isPlaytestRun } from '../dev/playtestMode';
import { capRider } from '../hub/capRider';
import { errandDistrict, errandThing } from '../hub/errands';
import { isFirstRaid } from '../hub/firstRaid';
import { isHurt } from '../hub/railWarning';
import { RaidOutlook, type MissionAt } from '../hub/raidOutlook';
import { formatRecoveryClock } from '../hub/recovery';
import { rimLandingOrder } from '../hub/rimCard';
import type { GridPosition } from '../movement/gridMovement';
import { friendRoom } from '../raidRoom/friendRoom';
import { landingPlace, requireInsertion, type RunInsertion } from '../run/runGeneration';
import { raidsDeployed } from '../save/SaveManager';
import type { StashedPokemon } from '../stash';
import { heldRoomMapId, offeredInsertions, type ArenaKit } from './arenaKit';
import { missionTitle } from './bankMissions';
import type { EdgeGoal, EdgeMember, EdgeShown, Point } from './overTheShoulder';
import { isFollowerSpecies } from './partner';

/**
 * What the view over the player's shoulder shows (`overTheShoulder.ts`), read
 * off the save and what has been picked for the raid: the same reading
 * `HubScene.startRun` starts it from (`hub/raidOutlook.ts`), so what is seen is
 * what is jumped into. Phaser-free.
 */

/** From which raid the sky over it is offered: a first is told of nothing but where and who, and a second has the mission to look at. */
const SKY_FROM_RAIDS = 2;

/** The pit's floor under them: which map is on it, and where on the picture a tile of it is (`ArenaView.floorPixelOf`). */
export interface EdgeFloor {
  readonly mapId: string;
  point(tile: GridPosition): Point;
}

type EdgeKit = Pick<ArenaKit, 'game' | 'flow' | 'picks'>;

/**
 * The ways in the view goes through, map by map and west to east: while a room
 * is held, only those on its map. A first raid goes where Oak has walked them,
 * so a map a player made is not there to be gone to until the second.
 */
export function edgeWays(kit: EdgeKit): readonly RunInsertion[] {
  const held = heldRoomMapId() ?? (isFirstRaid(kit.game.raidProgress) ? requireInsertion(kit.flow.insertionId).mapId : null);
  return rimLandingOrder(offeredInsertions(kit.game.raidProgress).filter(({ mapId }) => !held || mapId === held));
}

export function edgeShown(kit: EdgeKit, floor: EdgeFloor, now: Date = new Date()): EdgeShown {
  const { game, flow, picks } = kit;
  const first = isFirstRaid(game.raidProgress);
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
    // A first raid is out for the raid itself.
    goal: first ? { kind: 'none', name: '', at: null } : goalOf(outlook, kit, floor),
    goals: first ? 1 : outlook.aimsAt(chosen).length,
    sky: outlook.light,
    skies,
    clock:
      !isPlaytestRun() && (skies > 1 || outlook.pendingRecoveryMs > 0)
        ? { words: formatRecoveryClock(outlook.clockMs), short: outlook.pendingRecoveryMs > 0 }
        : null,
    // A job that takes longer than the raid has was taken by a friend who had
    // not done the sum (AI playtest, 23 Nov 2026), and is lost whatever is packed.
    warning: first ? null : outlook.jobTooLong(chosen) ? 'LONGER THAN THE RAID' : packWarning(flow),
    room: roomNote(),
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
    const { errand, inTheLostHaul } = aim.mission as MissionAt;
    const title = missionTitle(errand)?.title ?? errandThing(errand).toUpperCase();
    const area = errandDistrict(errand)?.areas[0];
    const lies = area && { x: Math.floor(area.x + area.width / 2), y: Math.floor(area.y + area.height / 2) };
    return { kind: 'mission', name: title, at: on(inTheLostHaul ? kit.game.raidProgress.lostHaul?.position : lies) };
  }
  if (aim.kind === 'job') {
    return { kind: 'job', name: aim.contract.name.toUpperCase(), at: on(aim.contract.markers[0]?.position) };
  }
  return { kind: 'none', name: 'NO JOB', at: null };
}

/** What this pack cannot do: carry a catch home, or make one. */
function packWarning(flow: ArenaKit['flow']): string | null {
  if (!flow.packsABall) {
    return 'NO POKé BALLS';
  }
  return flow.packHasRoomForACatch ? null : 'NO ROOM FOR A CATCH';
}

function roomNote(): string | null {
  return heldRoomMapId() ? `ROOM ${friendRoom()?.room?.code ?? ''}` : null;
}
