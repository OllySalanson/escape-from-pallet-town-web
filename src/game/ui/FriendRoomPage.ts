import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { BLOCK, BLOCK_TALL, friendBlocks, paintBlock, paintFriendGround, type BlockLook, type FriendBlocks } from '../base/friendRoomArt';
import type { FollowerSpeciesId } from '../base/partner';
import { floorboards, putInto, type GroundTile } from '../base/roomGround';
import type { Feet } from '../base/roomMeasures';
import { getSpeciesById } from '../pokemon/species';
import { touchPlay } from '../input/touchPlay';
import type { Direction } from '../movement/gridMovement';
import { FollowMyLeader } from '../raidRoom/followMyLeader';
import type { FriendRoom, ReadyLook } from '../raidRoom/friendRoom';
import { ROOM_CODE_LENGTH, ROOM_CODE_LETTERS, ROOM_SIZE, typedRoomCode } from '../raidRoom/roomCode';
import { BLOCK_NOTES, blockSelector, feetOf, friendFoot, friendPresses, friendRoomMarkup, onBlocksMarkup, spokenBlock, type OnABlock } from './friendBlocks';
import { KitRoomStage } from './kitRoomStage';
import { MenuOverlay } from './MenuOverlay';
import { screensMove } from './menuMotion';
import { prefersReducedMotion } from './reducedMotion';
import { peopleOf, type FigureSheet, type RoomPeople, type RoomPlace } from './roomFigures';

/** What the hall lends the room, and what it may do. */
export interface FriendRoomHost {
  readonly rooms: FriendRoom;
  /** The name this player raids under. */
  readonly name: string;
  /** The maps a room can be made on: every one this save can jump into. */
  readonly maps: readonly { readonly mapId: string; readonly name: string }[];
  /** How this player looks, for the others to see them. */
  readonly ready: () => ReadyLook;
  /** Why this save cannot raid that map, or undefined. */
  readonly refuses: (mapId: string) => string | undefined;
  /** The sheet somebody dressed like this is drawn from, and the sheet of whoever is at their heel. */
  readonly dressed: (as: Omit<ReadyLook, 'partner'>) => string;
  readonly heel: (species: FollowerSpeciesId, shiny: boolean) => string;
  /**
   * Sends somebody the way in. While there is one, and room for somebody,
   * SEND A LINK stands beside LET'S GO; without it there is no button and no gap.
   */
  readonly sendLink?: (code: string) => void;
  /** Off to the pit: said just before the page shuts, so whoever hears it shut knows why. */
  readonly go: () => void;
}

/** A letter of a new code: how often one still rolling shows another, and how long after the last each comes to rest. */
const ROLL_MS = 55;
const LANDS_MS = 130;
/** A hop from block to block, in the air. */
const HOP_STEPS = 6;
const HOP_MS = 190;
/** Somebody running in out of the dark, before they hop up. */
const RUN_MS = 520;
const RUN_STEPS = 13;
/** So long after a room is joined whoever is there was there first, and is simply stood there. */
const WERE_THERE_MS = 2500;
/** Somebody is heard of a word at a time - a name, what they wear, who is with them - and is not seen until it has all come. */
const HEARD_OF_MS = 350;
/** The press that made the room, or ended the code, is over: a second tap of it is no LET'S GO, which stands where MAKE A ROOM did. */
const STILL_PRESSED_MS = 500;
/** What the keys along the foot are written as (`friendPresses`). */
const FOOT_KEYS: Readonly<Record<string, string>> = { Enter: 'ENTER', '+': '+', '=': '+', Delete: 'DEL' };
/** As long as somebody who has just joined waits to hear which blocks are taken. */
const HEARS_MS = 600;
const STRUCK_MS = 170;
const BREATH_MS = 240;
/** Somebody who is glad. */
const GLAD: readonly number[] = [0, 4, 6, 4, 0, 4, 6, 4, 0, 2, 0];
const SHAKE: readonly number[] = [0, -2, 2, -2, 2, -1, 1, 0];

/** How somebody was when they were last drawn. */
interface Drawn {
  readonly as: OnABlock;
  readonly hops: number;
}

type Phase = 'choosing' | 'asking' | 'landing' | 'up';

const arc = ([dx, dy]: readonly [number, number], high: number, steps: number = HOP_STEPS): (readonly [number, number])[] =>
  Array.from({ length: steps + 1 }, (_, step) => {
    const along = step / steps;
    return [Math.round(dx * (1 - along)), Math.round(dy * (1 - along) - Math.sin(Math.PI * along) * high)] as const;
  });

/**
 * RAID WITH A FRIEND on the page (`ui/friendBlocks.ts` is what is drawn), stood
 * in the hall at the board it is opened from. SPACE makes a room and its letters
 * roll in; typing four letters joins one. From then on everybody in the room is
 * on a block, and hops when their player does, and the big button is LET'S GO,
 * which walks to the pit. Until somebody comes, whoever is
 * at your heel plays follow-my-leader with you (`raidRoom/followMyLeader.ts`).
 * Shutting it leaves the room open: its code is on the blocks for as long as it
 * is held.
 */
export function openFriendRoom(scene: Phaser.Scene, host: FriendRoomHost, place: RoomPlace, onClose: () => void): MenuOverlay {
  return new FriendRoomPage(scene, host, place, onClose).overlay;
}

class FriendRoomPage {
  public readonly overlay: MenuOverlay;
  private readonly scene: Phaser.Scene;
  private readonly host: FriendRoomHost;
  private readonly onClose: () => void;
  private readonly ground: GroundTile;
  private readonly own: RoomPeople;
  private readonly stage = new KitRoomStage();
  private room: FriendBlocks | undefined;
  private roomFor = '';
  private phase: Phase;
  /** The code on the blocks. */
  private code = '';
  private asked: 'make' | 'join' = 'make';
  private typed = '';
  private said: string | undefined;
  private mapAt = 0;
  private letters: string[] = [];
  private landed = 0;
  private nextAt = 0;
  private now = 0;
  private upAt = 0;
  private heardAt: number | undefined;
  /** Everybody as they were last drawn, and the blocks. */
  private drawn = new Map<string, Drawn>();
  private readonly blocks = new Map<number, string>();
  private readonly struckAt = new Map<number, number>();
  private readonly sheets = new Map<string, RoomPeople>();
  private readonly comingUntil = new Map<string, number>();
  /** When each friend was first heard of. */
  private readonly firstHeard = new Map<string, number>();
  private game: FollowMyLeader | undefined;
  private footSays = '';
  private later: { readonly at: number; readonly run: () => void }[] = [];
  private closed = false;

  public constructor(scene: Phaser.Scene, host: FriendRoomHost, place: RoomPlace, onClose: () => void) {
    this.scene = scene;
    this.host = host;
    this.onClose = onClose;
    this.ground = place.ground ?? floorboards();
    this.own = peopleOf(scene.textures, place);
    this.phase = this.held ? 'up' : 'choosing';
    this.code = this.held?.code ?? '';
    this.overlay = new MenuOverlay(scene, 'friend-room pixel-ui', (event) => this.key(event));
    const { overlay } = this;
    const { root } = overlay;
    root.setAttribute('aria-label', 'Raid with a friend');
    root.addEventListener('click', (event) => this.click(event));
    // Nothing here is chosen by pointing at it.
    overlay.onPointed = () => true;
    // W, S, D and F are letters of a code here, and Backspace rubs one out. F was
    // FEEDBACK's before the page ever heard it, so nearly one room in five could
    // not be typed into from a keyboard (24 Dec 2026).
    overlay.ownKeys = new Set([...'wasdfWASDF', 'Backspace']);
    overlay.onMeasure = () => {
      if (this.room && this.roomAsked() !== this.roomFor) {
        this.render();
      }
    };
    this.now = scene.time?.now ?? 0;
    this.upAt = this.now;
    host.rooms.atLab(host.ready());
    this.render();
    this.stage.arrive(root, this.room?.unit ?? 2, '.friend-block');
    overlay.layout();
    const tick = (time: number): void => this.tick(time);
    scene.events.on('update', tick);
    const pasted = (event: ClipboardEvent): void => this.pastes(event);
    window.addEventListener('paste', pasted);
    const ends = (): void => {
      this.closed = true;
      scene.events.off('update', tick);
      window.removeEventListener('paste', pasted);
      this.stage.takePhone(false);
    };
    this.ends = ends;
    scene.events.once('shutdown', ends);
  }

  private readonly ends: () => void;

  private get held(): FriendRoom['room'] {
    return this.host.rooms.room;
  }

  private get me(): string {
    return this.held?.me ?? '';
  }

  /** The block this player is on, once they are on one. */
  private get mine(): number | undefined {
    return this.phase === 'up' ? this.host.rooms.blocks.of(this.me) : undefined;
  }

  // --- drawing ---------------------------------------------------------------

  private roomAsked(): string {
    const { root } = this.overlay;
    return JSON.stringify([root.clientWidth || 1200, root.clientHeight || 720, globalThis.devicePixelRatio || 1, this.scene.scale?.zoom || 3, touchPlay()]);
  }

  private render(): void {
    const { overlay } = this;
    this.stage.takePhone(true);
    const asked = this.roomAsked();
    const [width, height, ratio, world, touch] = JSON.parse(asked) as [number, number, number, number, boolean];
    const room = friendBlocks({ width, height, ratio, world, touch, blocks: ROOM_SIZE });
    this.room = room;
    this.roomFor = asked;
    this.blocks.clear();
    const foot = this.footAsk();
    this.footSays = friendFoot(foot);
    overlay.redraw(friendRoomMarkup(room, this.own, foot));
    this.stage.stand(overlay.root, room, asked, (into, over) => paintFriendGround(into, { ...room, ...over }, this.ground));
    overlay.root.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => this.close();
    this.wireTheLine();
    this.show(false);
  }

  private footAsk(): Parameters<typeof friendFoot>[0] {
    const { maps, sendLink } = this.host;
    const held = this.phase === 'up';
    const map = maps.length < 2 ? undefined : held ? maps.find(({ mapId }) => mapId === this.held?.mapId)?.name : maps[this.mapAt]?.name;
    const friends = held ? this.host.rooms.friends().length : 0;
    return { held, friends, busy: this.phase === 'asking' || this.phase === 'landing', map, said: this.said, link: sendLink !== undefined, touch: touchPlay() };
  }

  /** Written again only when it says something else: a button drawn again between a press and its release eats the click. */
  private foot(): void {
    const foot = this.overlay.root.querySelector('[data-hand-card]');
    const says = friendFoot(this.footAsk());
    if (foot && says !== this.footSays) {
      this.footSays = says;
      foot.innerHTML = says;
    }
  }

  /** Everybody in the room, each on a block of their own. */
  private everybody(): readonly OnABlock[] {
    const { rooms } = this.host;
    if (this.phase !== 'up' || !this.held) {
      return [];
    }
    const [me, ready] = [this.me, rooms.ready()];
    const friends = rooms.friends().filter(({ id }) => {
      const heard = this.firstHeard.get(id) ?? this.now;
      this.firstHeard.set(id, heard);
      return this.now - heard >= HEARD_OF_MS || this.now - this.upAt < HEARD_OF_MS;
    });
    const ids = [...(this.mine === undefined ? [] : [me]), ...friends.map(({ id }) => id)].sort();
    const seats = rooms.blocks.seated(ids);
    const mine = seats.get(me);
    if (mine !== undefined && mine !== this.mine) {
      // Two came to one block in the same moment, and it is the other's.
      rooms.hop(mine, true);
    }
    return ids.flatMap((id): OnABlock[] => {
      const block = seats.get(id);
      if (block === undefined) {
        return [];
      }
      if (id === me) {
        return [{ id, name: this.host.name, block, you: true, gone: false, figure: this.own.you, partner: this.own.partner, ...(this.game ? { partnerBlock: this.game.leader } : {}) }];
      }
      const friend = friends.find((each) => each.id === id)!;
      const as = ready.get(id);
      const people = this.dressed({ look: as?.look ?? null, pack: as?.pack ?? null, honours: as?.honours ?? [], partner: as?.partner ? { species: as.partner, shiny: as.partnerShiny === true } : null });
      return [{ id, name: friend.name, block, you: false, gone: friend.place !== 'lab', figure: people.you, partner: people.partner }];
    });
  }

  private dressed({ partner, ...as }: ReadyLook): RoomPeople {
    const player = this.host.dressed(as);
    const heel = partner ? this.host.heel(partner.species, partner.shiny) : null;
    const key = `${player}|${heel}`;
    const people = this.sheets.get(key) ?? peopleOf(this.scene.textures, { player, partner: heel });
    this.sheets.set(key, people);
    return people;
  }

  /** Everybody and every block as they are now, and what has changed seen to change. */
  private show(moving = true): void {
    const { room, host } = this;
    const { root } = this.overlay;
    const stood = root.querySelector<HTMLElement>('[data-on-blocks]');
    if (!room || !stood) {
      return;
    }
    const all = this.everybody();
    const was = this.drawn;
    const now = new Map(all.map((as): [string, Drawn] => [as.id, { as, hops: host.rooms.blocks.hops(as.id) }]));
    const same = (one: OnABlock | undefined, other: OnABlock): boolean =>
      one !== undefined && one.block === other.block && one.partnerBlock === other.partnerBlock && one.gone === other.gone && one.name === other.name && one.figure === other.figure && one.partner === other.partner;
    const redrawn = !moving || was.size !== now.size || all.some((as) => !same(was.get(as.id)?.as, as));
    const leaving = moving ? [...was.values()].filter(({ as }) => !as.gone && (now.get(as.id)?.as.gone ?? !now.has(as.id))) : [];
    if (redrawn) {
      if (this.moves()) {
        leaving.forEach(({ as }) => this.seenOff(as, now.has(as.id)));
      }
      this.stands(stood, onBlocksMarkup(room, all));
      const front = root.querySelector<HTMLElement>('[data-in-front]');
      if (front) {
        front.hidden = this.mine !== undefined;
      }
    }
    this.drawn = now;
    if (moving) {
      for (const { as, hops } of now.values()) {
        this.changed(as, was.get(as.id), hops);
      }
    }
    this.drawBlocks(all);
  }

  /** Everybody where they are now. Whoever is there already is moved and not made again: made again, somebody running in was put straight on their block when anybody else hopped. */
  private stands(stood: HTMLElement, markup: string): void {
    const drawing = document.createElement('template');
    drawing.innerHTML = markup;
    const nameOf = (part: HTMLElement): string => `${part.dataset.part}:${part.dataset.who}`;
    const wanted = new Map([...drawing.content.children].map((part) => [nameOf(part as HTMLElement), part as HTMLElement]));
    for (const part of [...stood.children] as HTMLElement[]) {
      const to = wanted.get(nameOf(part));
      if (!to) {
        part.remove();
        continue;
      }
      wanted.delete(nameOf(part));
      if (part.dataset.as !== to.outerHTML) {
        part.dataset.as = to.outerHTML;
        part.setAttribute('style', to.getAttribute('style') ?? '');
        part.className = to.className;
        part.textContent = to.textContent;
      }
    }
    for (const part of wanted.values()) {
      part.dataset.as = part.outerHTML;
      stood.append(part);
    }
  }

  /** One of them, against how they were: come, hopped, or hopped on the spot. */
  private changed(as: OnABlock, was: Drawn | undefined, hops: number): void {
    const { room } = this;
    if (!room || as.gone) {
      return;
    }
    const to = feetOf(room, as);
    const running = (this.comingUntil.get(as.id) ?? 0) - this.now;
    if (was && !as.you && !was.as.partner && as.partner) {
      // Out of its ball at their feet, and up after them.
      this.leaps(as.id, 'other', { x: to.other.x, y: room.you.y - 4 }, to.other, Math.max(0, running) + 60);
    }
    // Somebody still running in says which block they are for on the way.
    if (running > 0) {
      return;
    }
    if (!was) {
      if (as.you) {
        this.sounds(as.block);
        this.leaps(as.id, 'one', this.own.partner ? room.you : { ...room.you, x: room.width / 2 }, to.one);
        this.leaps(as.id, 'other', room.partner, to.other, 50);
      } else {
        this.comesIn(as);
      }
      return;
    }
    const from = feetOf(room, was.as);
    const hopped = hops !== was.hops;
    if (as.block !== was.as.block || hopped) {
      this.sounds(as.block);
      this.leaps(as.id, 'one', from.one, to.one);
      this.leaps(as.id, 'name', room.blocks[was.as.block], room.blocks[as.block]);
      if (!as.you || as.partnerBlock === undefined) {
        this.leaps(as.id, 'other', from.other, to.other, 50);
      }
    } else if (as.partnerBlock !== was.as.partnerBlock) {
      this.slides(as.id, 'one', from.one, to.one);
    }
  }

  private part(id: string, part: 'one' | 'other' | 'name'): HTMLElement | undefined {
    return [...this.overlay.root.querySelectorAll<HTMLElement>(`[data-on-blocks] [data-part="${part}"]`)].find(({ dataset }) => dataset.who === id);
  }

  private steps(figure: HTMLElement | undefined, frames: readonly (readonly [number, number])[], timing: KeyframeAnimationOptions): void {
    const unit = this.room?.unit ?? 2;
    if (figure && this.moves()) {
      figure.animate(frames.map(([x, y]) => ({ translate: `${x * unit}px ${y * unit}px`, easing: 'steps(1, end)' })), { fill: 'backwards', ...timing });
    }
  }

  private leaps(id: string, part: 'one' | 'other' | 'name', from: Feet, to: Feet, delay = 0): void {
    const over: readonly [number, number] = [from.x - to.x, from.y - to.y];
    this.steps(this.part(id, part), arc(over, 9 + Math.hypot(...over) * 0.1), { duration: HOP_MS, delay });
  }

  private slides(id: string, part: 'one' | 'other', from: Feet, to: Feet): void {
    this.steps(this.part(id, part), arc([from.x - to.x, from.y - to.y], 0, 3), { duration: 90 });
  }

  private glad(id: string, delay: number): void {
    for (const part of ['one', 'other'] as const) {
      this.steps(this.part(id, part), GLAD.map((up) => [0, -up] as const), { duration: GLAD.length * 42, delay: delay + (part === 'other' ? 60 : 0) });
    }
  }

  /** A friend comes: running in out of the dark, up on to a block, and everybody who is there already is glad. */
  private comesIn(as: OnABlock): void {
    const { room } = this;
    if (!room) {
      return;
    }
    // Whoever was in the room when this player came was there first.
    if (this.held?.hostName !== null && this.now - this.upAt < WERE_THERE_MS) {
      return;
    }
    const cry = this.crying(as);
    const lands = (): void => {
      this.sounds(as.block);
      if (cry === undefined) {
        audioManager.play('confirm');
      } else {
        audioManager.play('cry', { species: cry });
      }
      for (const { as: other } of this.drawn.values()) {
        this.glad(other.id, other.id === as.id ? 80 : 0);
      }
    };
    if (!this.moves()) {
      lands();
      return;
    }
    this.comingUntil.set(as.id, this.now + RUN_MS + HOP_MS);
    const feet = feetOf(room, as);
    for (const [part, to, late] of [['one', feet.one, 0], ['other', feet.other, 90]] as const) {
      const figure = this.part(as.id, part);
      const sheet = part === 'one' ? as.figure : as.partner;
      const [far, down] = [room.light.x + room.light.width - to.x, room.you.y - 4 - to.y];
      const run = Array.from({ length: RUN_STEPS }, (_, step) => [Math.round(far * (1 - step / RUN_STEPS)), down] as const);
      this.steps(figure, [...run, ...arc([0, down], 12)], { duration: RUN_MS + HOP_MS, delay: late });
      if (figure && sheet) {
        for (let step = 0; step * 90 < RUN_MS; step += 1) {
          this.after(late + step * 90, () => this.turn(figure, sheet, 'left', step % 2 === 0 ? 1 : 0));
        }
        this.after(late + RUN_MS + HOP_MS, () => this.turn(figure, sheet, 'down'));
      }
    }
    this.part(as.id, 'name')?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: RUN_MS + HOP_MS });
    this.after(RUN_MS + HOP_MS, lands);
  }

  private crying(as: OnABlock): number | undefined {
    const species = this.host.rooms.ready().get(as.id)?.partner;
    return species ? getSpeciesById(species)?.dexId : undefined;
  }

  /** Somebody goes: down the hole in their block, on to the raid, or off home the way they came. */
  private seenOff(as: OnABlock, down: boolean): void {
    const { room } = this;
    const front = this.overlay.root.querySelector<HTMLElement>('.kit-room');
    if (!room || !front) {
      return;
    }
    const going = Object.assign(document.createElement('div'), { className: 'kit-people' });
    front.append(going);
    for (const part of ['one', 'other'] as const) {
      const figure = this.part(as.id, part)?.cloneNode(true) as HTMLElement | undefined;
      if (!figure) {
        continue;
      }
      delete figure.dataset.part;
      going.append(figure);
      const across = room.light.x + room.light.width - room.blocks[as.block].x;
      const frames = down
        ? [0, -5, -9, -11, -10, -6, 0, 9].map((y) => [0, y] as const)
        : [...arc([0, 0], 10).map(([, y], step) => [0, y + step * 6] as const), ...Array.from({ length: RUN_STEPS }, (_, step) => [Math.round((across * step) / RUN_STEPS), 36] as const)];
      this.steps(figure, frames, { duration: down ? 330 : HOP_MS + RUN_MS, delay: part === 'other' ? 70 : 0, fill: 'both' });
      figure.animate([{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: down ? 330 : HOP_MS + RUN_MS, delay: part === 'other' ? 70 : 0, fill: 'both', easing: 'steps(4, end)' });
    }
    if (down) {
      this.sounds(as.block);
    }
    this.after(HOP_MS + RUN_MS + 120, () => going.remove());
  }

  private turn(figure: HTMLElement, sheet: FigureSheet, facing: Direction, pose: 0 | 1 = 0): void {
    const frame = sheet.frame(facing, pose);
    figure.style.setProperty('--col', String(frame % sheet.columns));
    figure.style.setProperty('--row', String(Math.floor(frame / sheet.columns)));
  }

  private drawBlocks(all: readonly OnABlock[]): void {
    const { root } = this.overlay;
    const breath = this.moves() ? Math.floor(this.now / BREATH_MS) % 4 : 1;
    const letters = this.shown();
    for (let block = 0; block < ROOM_SIZE; block += 1) {
      const on = all.find((each) => each.block === block);
      const letter: string | undefined = letters[block];
      const struck = this.now - (this.struckAt.get(block) ?? -STRUCK_MS) < STRUCK_MS;
      const look: BlockLook = { lettered: letter !== undefined, taken: on !== undefined, gone: on?.gone === true, struck, ...(on?.gone ? { breath: breath === 3 ? 1 : breath } : {}) };
      const next = this.phase === 'choosing' && block === letters.length;
      const key = JSON.stringify([look, letter, next, on?.name]);
      const button = root.querySelector<HTMLElement>(blockSelector(block));
      if (!button || this.blocks.get(block) === key) {
        continue;
      }
      this.blocks.set(block, key);
      button.classList.toggle('is-next', next);
      button.setAttribute('aria-label', spokenBlock(letter, on));
      const word = button.querySelector('b > i');
      if (word) {
        word.textContent = letter ?? '';
      }
      const context = button.querySelector('canvas')?.getContext('2d');
      const image = context?.createImageData(BLOCK.wide, BLOCK_TALL);
      if (context && image) {
        paintBlock(putInto(image.data, { width: BLOCK.wide, height: BLOCK_TALL }), look);
        context.putImageData(image, 0, 0);
      }
    }
  }

  /** What is on the front of each, from the left: the code, what is typed of one, or letters still rolling. */
  private shown(): readonly string[] {
    return this.phase === 'up' ? [...(this.held?.code ?? '')] : this.phase === 'landing' || (this.phase === 'asking' && this.asked === 'make') ? this.letters : [...this.typed];
  }

  // --- as time goes by -------------------------------------------------------

  private tick(time: number): void {
    if (this.closed) {
      return;
    }
    this.now = time;
    this.due();
    if (this.phase === 'asking' || this.phase === 'landing') {
      this.rolls();
    }
    if (this.phase === 'up') {
      if (!this.held) {
        // Left in another tab, or closed: back to an empty row of blocks.
        this.isDown();
        return;
      }
      if (this.held.code !== this.code) {
        this.isAnother();
      }
      this.settles();
      this.plays();
      this.foot();
    }
    this.show();
  }

  /** Something for a moment from now, by the game's own clock: a slow frame makes it late, and never early or out of its turn. */
  private after(ms: number, run: () => void): void {
    this.later.push({ at: this.now + ms, run });
  }

  private due(): void {
    const now = this.later.filter(({ at }) => at <= this.now).sort((a, b) => a.at - b.at);
    if (now.length > 0) {
      this.later = this.later.filter(({ at }) => at > this.now);
      now.forEach(({ run }) => run());
    }
  }

  /** A new code comes in as the reels of a machine do: all of them turning, and then a letter at a time from the left. */
  private rolls(): void {
    if (this.now < this.nextAt) {
      return;
    }
    this.nextAt = this.now + ROLL_MS;
    if (this.asked === 'join') {
      return;
    }
    const code = this.phase === 'landing' ? (this.held?.code ?? '') : '';
    if (this.phase === 'landing' && this.now >= this.upAt + (this.landed + 1) * LANDS_MS) {
      this.sounds(this.landed);
      this.landed += 1;
    }
    this.letters = Array.from({ length: ROOM_CODE_LENGTH }, (_, at) => (at < this.landed ? code[at] : ROOM_CODE_LETTERS[Math.floor(Math.random() * ROOM_CODE_LETTERS.length)]));
    if (this.landed === ROOM_CODE_LENGTH) {
      this.isUp();
    }
  }

  /** There is a room, and everybody in it is on a block. */
  private isUp(): void {
    this.phase = 'up';
    this.code = this.held?.code ?? '';
    this.upAt = this.now;
    this.heardAt = undefined;
    this.typed = '';
    this.said = undefined;
    this.drawn = new Map();
    this.render();
    this.settles();
    this.show();
  }

  /** Another room for another go, made by one of them the moment the last was home (`raidRoom/nextRoom.ts`): its code comes in from the left, and they come after it. */
  private isAnother(): void {
    this.code = this.held?.code ?? '';
    this.upAt = this.now;
    this.heardAt = undefined;
    this.firstHeard.clear();
    for (let block = 0; block < ROOM_SIZE; block += 1) {
      this.after(block * LANDS_MS, () => this.sounds(block));
    }
  }

  private isDown(): void {
    this.phase = 'choosing';
    this.game = undefined;
    this.drawn = new Map();
    this.render();
  }

  /** On to a block, for whoever is on none: the first of all for whoever made the room, and one that is free once it is known which are. */
  private settles(): void {
    const { rooms } = this.host;
    if (this.mine !== undefined) {
      return;
    }
    const friends = rooms.friends();
    if (friends.length > 0) {
      this.heardAt ??= this.now;
    }
    const heard = friends.some(({ id }) => rooms.blocks.of(id) !== undefined) || (this.heardAt !== undefined && this.now - this.heardAt > HEARS_MS);
    if (this.held?.hostName !== null && !heard && this.now - this.upAt < WERE_THERE_MS) {
      return;
    }
    const taken = new Set(rooms.blocks.seated(friends.map(({ id }) => id).sort()).values());
    rooms.hop(Array.from({ length: ROOM_SIZE }, (_, block) => block).find((block) => !taken.has(block)) ?? 0);
  }

  /** Alone, somebody plays with you. */
  private plays(): void {
    const { mine } = this;
    if (mine === undefined || !this.own.partner || this.host.rooms.friends().length > 0) {
      this.game = undefined;
      return;
    }
    this.game ??= new FollowMyLeader(ROOM_SIZE, mine, Math.random);
    const from = this.partnerFeet();
    const now = this.game.tick(this.now);
    if (!now) {
      return;
    }
    this.show();
    const partner = this.part(this.me, 'other');
    const to = this.partnerFeet();
    if (!partner || !from || !to) {
      return;
    }
    if (now.does === 'look') {
      this.turn(partner, this.own.partner, this.game.leader === mine ? 'down' : this.game.leader > mine ? 'left' : 'right');
      this.steps(partner, [0, -3, -4, -3, 0].map((y) => [0, y] as const), { duration: 200 });
      return;
    }
    this.leaps(this.me, 'other', from, to);
    if (now.does === 'hop') {
      this.turn(partner, this.own.partner, to.x < from.x ? 'left' : 'right');
      this.sounds(now.to);
    }
  }

  private partnerFeet(): Feet | undefined {
    const { mine, room, game } = this;
    return room && mine !== undefined ? feetOf(room, { block: mine, partner: this.own.partner, ...(game ? { partnerBlock: game.leader } : {}) }).other : undefined;
  }

  // --- what is pressed -------------------------------------------------------

  private hopTo(block: number): void {
    const { rooms } = this.host;
    const { mine } = this;
    if (mine === undefined || block < 0 || block >= ROOM_SIZE) {
      return;
    }
    // Somebody on it already: up and down where you are.
    const to = [...this.drawn.values()].some(({ as }) => !as.you && as.block === block) ? mine : block;
    rooms.hop(to);
    const followed = this.game?.youHop(to, this.now);
    this.show();
    if (followed === 'caught-up') {
      this.glad(this.me, HOP_MS);
      this.after(HOP_MS, () => audioManager.play('floorKey', { pitch: BLOCK_NOTES[ROOM_SIZE - 1] * 1.26 }));
      this.after(HOP_MS + 90, () => audioManager.play('floorKey', { pitch: BLOCK_NOTES[ROOM_SIZE - 1] * 1.5 }));
    }
  }

  private sounds(block: number): void {
    audioManager.play('floorKey', { pitch: BLOCK_NOTES[block] ?? 2 });
    this.struckAt.set(block, this.now);
  }

  private key(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const { key } = event;
    if (key === 'Tab' || /^F\d+$/.test(key)) {
      return;
    }
    event.preventDefault();
    if (key === 'Escape' || (key === 'Backspace' && !this.typed)) {
      this.close();
    } else if (event.repeat && key !== 'Backspace') {
      return;
    } else if (this.phase === 'up') {
      this.hops(key);
    } else if (this.phase === 'choosing') {
      this.chooses(key);
    }
  }

  /** On a block: the arrows hop to the next, a letter or a number to its own, and SPACE where you are. */
  private hops(key: string): void {
    const { mine = 0 } = this;
    const code = [...(this.held?.code ?? '')];
    const letter = key.toUpperCase();
    // A letter the code has twice is the next of them along.
    const lettered = code.map((_, at) => (mine + 1 + at) % ROOM_SIZE).find((at) => code[at] === letter);
    const to =
      lettered ??
      (/^[1-4]$/.test(key) ? Number(key) - 1 : key === 'ArrowLeft' || letter === 'A' ? mine - 1 : key === 'ArrowRight' || letter === 'D' ? mine + 1 : [' ', 'ArrowUp', 'W'].includes(key) ? mine : undefined);
    if (to !== undefined) {
      this.hopTo(Math.max(0, Math.min(ROOM_SIZE - 1, to)));
      return;
    }
    const press = friendPresses(this.footAsk()).find((each) => each.key === FOOT_KEYS[key]);
    if (press) {
      this.deed(press.deed);
    }
  }

  /** Before there is a room: letters are a friend's code, SPACE makes a room, and the arrows turn to another map where there is one. */
  private chooses(key: string): void {
    if (key === ' ' || key === 'Enter') {
      this.deed('make');
    } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      this.turnMap(key === 'ArrowLeft' ? -1 : 1);
    } else if (key === 'Backspace') {
      this.types(this.typed.slice(0, -1));
    } else if (key.length === 1) {
      this.types(typedRoomCode(this.typed + key));
    }
  }

  private turnMap(by: number): void {
    const many = this.host.maps.length;
    if (many > 1 && this.phase === 'choosing') {
      this.mapAt = (this.mapAt + by + many) % many;
      audioManager.play('select');
      this.foot();
    }
  }

  private click(event: MouseEvent): void {
    const at = event.target instanceof Element ? event.target : undefined;
    const block = at?.closest<HTMLElement>('[data-block]')?.dataset.block;
    const deed = at?.closest<HTMLElement>('[data-hand]');
    const map = at?.closest<HTMLElement>('[data-map]')?.dataset.map;
    if (block !== undefined) {
      this.hopTo(Number(block));
    } else if (map !== undefined) {
      this.turnMap(Number(map));
    } else if (deed && deed.getAttribute('aria-disabled') !== 'true') {
      this.deed(deed.dataset.hand!);
    }
  }

  private deed(deed: string): void {
    const { rooms, sendLink } = this.host;
    if (deed === 'make' && this.phase === 'choosing') {
      if (this.typed) {
        // Half a code is a friend's, and not a room of your own.
        this.no(undefined);
        return;
      }
      this.makes();
    } else if (deed === 'link' && this.held) {
      sendLink?.(this.held.code);
    } else if (deed === 'go' && this.phase === 'up' && this.now - this.upAt >= STILL_PRESSED_MS) {
      this.host.go();
      this.close();
    } else if (deed === 'leave' && this.phase === 'up') {
      audioManager.play('menuClose');
      rooms.leave();
      this.isDown();
    }
  }

  // --- making a room, and joining one ----------------------------------------

  /** This much of a code is on the blocks, and the fourth letter of it asks by itself. */
  private types(typed: string): void {
    if (this.phase !== 'choosing') {
      return;
    }
    if (typed.length > this.typed.length) {
      this.sounds(typed.length - 1);
    }
    if (typed !== this.typed) {
      this.said = undefined;
    }
    this.typed = typed;
    this.foot();
    this.show();
    if (typed.length === ROOM_CODE_LENGTH) {
      this.joins(typed);
    }
  }

  private pastes(event: ClipboardEvent): void {
    const typed = typedRoomCode(event.clipboardData?.getData('text') ?? '');
    if (this.phase === 'choosing' && typed) {
      event.preventDefault();
      this.types(typed);
      this.keepsTheLine();
    }
  }

  /** The line a phone types a code in: unseen, because what is typed is on the blocks. */
  private get line(): HTMLInputElement | null {
    return this.overlay.root.querySelector<HTMLInputElement>('[data-room-line]');
  }

  private keepsTheLine(): void {
    const { line } = this;
    if (line && line.value !== this.typed) {
      line.value = this.typed;
    }
  }

  private wireTheLine(): void {
    const { line } = this;
    if (!line) {
      return;
    }
    line.value = this.typed;
    // As long as it likes, until it is tidied: a code is pasted with a word round it.
    line.oninput = () => {
      this.types(typedRoomCode(line.value));
      this.keepsTheLine();
    };
    line.onkeyup = (event) => {
      if (event.key === 'Escape') {
        this.close();
      }
    };
  }

  private asks(what: 'make' | 'join'): void {
    this.phase = 'asking';
    this.asked = what;
    this.said = undefined;
    this.landed = 0;
    this.nextAt = 0;
    // A phone's keyboard is over the answer until it is put away.
    this.line?.blur();
    this.foot();
  }

  private makes(): void {
    const { rooms, maps, name, ready } = this.host;
    const map = maps[this.mapAt];
    if (!map) {
      return;
    }
    audioManager.play('confirm');
    this.asks('make');
    void rooms.open(map.mapId, name).then((answer) => {
      if (this.closed) {
        return;
      }
      if (!answer.ok) {
        this.no(answer.reason);
        return;
      }
      rooms.atLab(ready());
      this.upAt = this.now;
      this.phase = 'landing';
      if (!this.moves()) {
        this.isUp();
      }
    });
  }

  private joins(code: string): void {
    const { rooms, name, refuses, ready } = this.host;
    this.asks('join');
    void rooms.join(code, name).then((answer) => {
      // A friend's map has to be one this save can jump into: a room is a map
      // to raid together, never a way past a door it has not opened yet.
      const why = answer.ok ? refuses(answer.room.mapId) : answer.reason;
      if (answer.ok && why !== undefined) {
        rooms.leave();
      }
      if (this.closed) {
        return;
      }
      if (why !== undefined) {
        this.no(why);
        return;
      }
      rooms.atLab(ready());
      audioManager.play('confirm');
      this.isUp();
    });
  }

  /** No: the blocks shake their heads, and what was typed is gone from them. */
  private no(why: string | undefined): void {
    audioManager.play('denied');
    const keeps = why === undefined;
    this.phase = 'choosing';
    this.said = why;
    this.foot();
    for (let block = 0; block < ROOM_SIZE; block += 1) {
      this.steps(this.overlay.root.querySelector<HTMLElement>(blockSelector(block)) ?? undefined, SHAKE.map((x) => [x, 0] as const), { duration: SHAKE.length * 40 });
    }
    if (!keeps) {
      this.typed = '';
    }
    this.keepsTheLine();
    this.show();
  }

  private close(): void {
    if (this.closed) {
      return;
    }
    this.ends();
    this.overlay.destroy();
    this.onClose();
  }

  private moves(): boolean {
    return screensMove() && !prefersReducedMotion();
  }
}
