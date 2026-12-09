/**
 * Where a map caption is allowed to sit.
 *
 * A caption belongs to a thing in the world but is read on a screen, and the
 * screen already has tenants: the raid HUD owns the top corners, the view has
 * four edges, the map is full of other things with captions of their own, and
 * people are standing on it. Left to hang wherever its landmark happens to be,
 * a caption ran off the screen, slid under the raid clock, sat on the icon it
 * was naming, stacked flush against its neighbour and started over a trainer's
 * feet.
 *
 * This is that rule, once, as arithmetic, and it is solved for every caption on
 * the screen together because most of those failures are one caption against
 * another. A caption is tried on each side of what it names, slid along that
 * side, and takes the first seat that is entirely clear. One with no clear seat
 * is not drawn: half a caption, or a caption over the thing it explains, says
 * less than none. It is Phaser-free so the rule is testable rather than
 * eyeballed, in the manner of `raidHud.ts` and `battlePresentation.ts`.
 *
 * *Whether* a caption is on the screen at all is a different question and lives
 * in `captionReveal.ts`: almost every caption is silent almost all the time,
 * and arrives here only as `CaptionRequest.speaks`. Every rule below is one
 * caption against the screen - the view's edges, the HUD, a canopy, the person
 * reading it - so they all survive that change; what has gone is the crowd. A
 * seat contest between six captions used to be the common case and is now rare,
 * which is why the last-resort seats and the warning-first order still earn
 * their place rather than being loosened: the captions that do speak are the
 * ones the player is standing among.
 */

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The side a caption is authored to prefer. */
export type CaptionSide = 'above' | 'below';

/** The side it ended up on: beside its subject is a seat too, when neither row is clear. */
export type CaptionSeat = CaptionSide | 'left' | 'right';

export interface CaptionRequest {
  /** The thing being named, as the rectangle of map it is drawn on. */
  readonly subject: Rect;
  readonly width: number;
  readonly height: number;
  /**
   * The side the caption is authored to prefer. A trainer watching north is
   * captioned below themselves so the caption never covers the watched lane.
   */
  readonly preferred: CaptionSide;
  /**
   * The seat this caption took last frame. A caption keeps a seat that is still
   * clear: both the view and the HUD move under it while the player walks, and
   * one that re-decided every frame would flicker between two equal answers.
   */
  readonly held?: number;
  /**
   * True for a caption that prices a step rather than naming a place: a
   * trainer's watch, whose third line is that the fight cannot be left. It is
   * seated before every caption that only names something, whatever order they
   * were asked for in. A boss stands at the gate they hold, so their warning
   * and the gate's name want the same ground - and seated in the order they
   * were created, the name took it and the warning went undrawn.
   */
  readonly warns?: boolean;
  /**
   * Captions that are one sentence said twice: the two doors one boss holds.
   * Each door is a `group` member under the boss's key and is captioned alone
   * while it is the only one of them on screen. When two or more are on screen
   * together, the members say nothing and the one request that `speaksFor` the
   * group is seated instead, against the first member in view - one window
   * naming both doors. Seated separately they wanted the same ground their
   * keeper's warning had already taken, and the second door lost: a stranger
   * who toured Route 1 drew the Overlook Steps as a wall, because from the road
   * nothing on the screen said the bank had a door in it.
   */
  readonly group?: string;
  /** The key of the group this caption names all of. Its own `subject` is only a fallback. */
  readonly speaksFor?: string;
  /**
   * Whether this caption is on the screen at all this frame. `captionReveal.ts`
   * is the rule and this is only its answer: a caption is an answer to a
   * question the player has asked by walking up to something or by looking, so
   * most of them are silent most of the time. Absent means yes.
   *
   * A silent caption is still an obstacle: the thing it names is drawn where it
   * always was, and no other caption may sit on that - bar a warning with
   * nowhere else to sit (`placeCaptions`). It also still counts as
   * one of its group's members in view, because two doors on one screen want
   * one sentence whether or not the player has walked up to both.
   */
  readonly speaks?: boolean;
  /**
   * How many walking steps the player is from the nearest tile this caption is
   * about. Among names, the nearer is seated first: a name speaks because the
   * player has walked up to the thing, so the thing they are standing at is the
   * one whose name matters. In the harbour five doors stand two tiles apart,
   * and seated in the order they were made, OAK'S LAB took the row over its
   * neighbours and BROCK'S WORKSHOP went unnamed with the player on its own
   * doorstep. Absent is as far as can be, so captions that say nothing about
   * it keep the order they were asked for in.
   */
  readonly nearness?: number;
}

export interface CaptionSurroundings {
  /** The camera view, in the same space as the subjects. */
  readonly bounds: Rect;
  /** Screen furniture - the raid HUD's chips - in the same space. */
  readonly furniture: readonly Rect[];
  /**
   * Map art and people no caption may cover: every captioned subject is already
   * counted, so this is the rest - signs, crates, standing figures, the ground a
   * trainer is watching.
   */
  readonly keepClear: readonly Rect[];
  /**
   * Ground that is drawn *over* captions: a tree's crown, the span of an arch,
   * anything a figure walks under. Writing sits beneath figures so that it never
   * covers a person, and a canopy sits above them so that a wood has an inside -
   * which leaves a caption seated here hidden by the very thing it is beside.
   * The first map with a real canopy showed a shut gate's caption as `SLUICE GA`
   * and `PER DANE` either side of its own gatehouse. So a canopy is ground a
   * caption may not take, exactly as a person is, and the ordinary order of
   * seats does the rest: the other row, slid along it, then beside the subject.
   */
  readonly canopy: readonly Rect[];
  /**
   * The player: the figure and the chevron over it, on the tile they stand on
   * and the one they are stepping to. A figure is drawn over every caption, so
   * the player was never hidden - but the place to read a caption is beside the
   * thing it names, and a caption naming the tile underfoot was seated across
   * the reader's own head (`DROP-IN READ▼`, `TOLL BRIDGE / OPEN` through the
   * hair). It is ground a caption gives up: a name with no other seat is hidden
   * rather than drawn across its reader, because a name now appears only when
   * the player has walked up to the thing (`captionReveal.ts`) - which is
   * exactly when the player is in its way - and they have already been told in
   * a dialogue what they stepped on. Only a `warns` caption keeps the seat
   * under them, because a warning that blinked out as they came into range
   * would be the worse fault, and it is the one caption that speaks from far
   * enough off to have had somewhere else to sit on the way in.
   */
  readonly player?: readonly Rect[];
  /**
   * The Pokemon walking at the player's heel on a raid (`world/raidFollower.ts`).
   * A caption would rather sit clear of it, as it would of anything drawn over
   * the writing - but the follower is the one figure that may never cost a
   * caption its seat, because it is company rather than anything the map is
   * saying: a seat that only it is in is still taken, and the follower goes
   * faint over it instead (`PartnerFigure.setVeiled`).
   */
  readonly follower?: readonly Rect[];
}

export interface CaptionPlacement {
  /** Top-left of the caption window. */
  readonly x: number;
  readonly y: number;
  readonly seat: CaptionSeat;
  /** Which candidate this is, to hand back as `held` next frame. */
  readonly candidate: number;
  /** False when the subject is off screen, or when nowhere around it is clear. */
  readonly visible: boolean;
}

/** Kept off the very edge so a slid caption still reads as a window. */
export const VIEW_INSET = 3;
/** Clear ground between a caption and the thing it names. */
export const SUBJECT_GAP = 3;
/** Clear ground between a caption and a neighbour, so two windows never read as one. */
export const NEIGHBOUR_GAP = 2;

const overlap = (a: Rect, b: Rect): number => {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
};

/** Whether two rectangles share any ground: what a caption seated on one could be over in the other. */
export const rectsMeet = (a: Rect, b: Rect): boolean => overlap(a, b) > 0;

/**
 * Whether any caption that was given a seat is drawn over `figure`: the
 * question the follower is asked after every seating, because a caption that
 * had nowhere to sit but over it is read through it (`PartnerFigure.setVeiled`).
 */
export function seatedOver(
  placements: readonly CaptionPlacement[],
  requests: readonly Pick<CaptionRequest, 'width' | 'height'>[],
  figure: Rect,
): boolean {
  return placements.some(
    (placement, index) =>
      placement.visible &&
      overlap({ x: placement.x, y: placement.y, width: requests[index].width, height: requests[index].height }, figure) > 0,
  );
}

/** Whether two screen rectangles share any pixel. */
export const overlaps = (a: Rect, b: Rect): boolean => overlap(a, b) > 0;

/** How far a caption in a room may hang out past its walls, over the dark: a tile. */
export const ROOM_OVERHANG = 16;

/**
 * Where a room's captions may sit: the view, narrowed across to the room's
 * own width and a tile either side of it. A room is drawn in the middle of
 * the screen with the dark round it, and a caption slid out to the screen's
 * edge reads as belonging to nothing (playtest 51, finding 10). A room wider
 * than the view keeps the view.
 */
export function captionBoundsOverRoom(view: { readonly left: number; readonly top: number; readonly width: number; readonly height: number }, roomWidth: number): Rect {
  const left = Math.max(view.left, -ROOM_OVERHANG);
  const right = Math.min(view.left + view.width, roomWidth + ROOM_OVERHANG);
  return { x: left, y: view.top, width: Math.max(0, right - left), height: view.height };
}

const inflate = (rect: Rect, by: number): Rect => ({
  x: rect.x - by,
  y: rect.y - by,
  width: rect.width + by * 2,
  height: rect.height + by * 2,
});

const clamp = (value: number, minimum: number, maximum: number, fallback: number): number =>
  maximum < minimum ? fallback : Math.min(Math.max(value, minimum), maximum);

/**
 * A subject is on screen while its centre is. A caption whose subject has
 * scrolled off goes with it rather than being dragged back to the edge, which
 * would pin a row of captions along the view naming landmarks the player cannot
 * see; and it goes whole, because the alternative was `EXTRACT OPENS IN 27s`
 * with its bottom half under the edge of the screen.
 */
function isOnScreen(subject: Rect, bounds: Rect): boolean {
  const x = subject.x + subject.width / 2;
  const y = subject.y + subject.height / 2;
  return x >= bounds.x && x <= bounds.x + bounds.width && y >= bounds.y && y <= bounds.y + bounds.height;
}

/**
 * Whether one piece of screen furniture - in practice an open dialogue box -
 * hides every pixel of a subject. A subject nobody can see is as gone as one
 * scrolled off: in the Bunker a grunt under the box had every seat near him
 * under it too, and his CANNOT BE FLED was lifted over the player's head
 * naming an empty corridor.
 */
function isCovered(subject: Rect, furniture: readonly Rect[]): boolean {
  return furniture.some((piece) => overlap(subject, piece) >= subject.width * subject.height);
}

interface Candidate {
  readonly x: number;
  readonly y: number;
  readonly seat: CaptionSeat;
}

/**
 * Every seat a caption may take, best first: the authored side, then the other
 * row, then beside the subject. Each is offered centred and then slid to either
 * end of the subject, and every one is pulled inside the view along its own
 * axis - so a caption near an edge slides along its row rather than leaving it.
 */
/** A caption's seat pulled inside the view along one axis, or the view's middle on an axis it does not fit. */
function sliders(request: CaptionRequest, bounds: Rect): { readonly slideX: (x: number) => number; readonly slideY: (y: number) => number } {
  const { width, height } = request;
  const minimumX = bounds.x + VIEW_INSET;
  const maximumX = bounds.x + bounds.width - VIEW_INSET - width;
  const minimumY = bounds.y + VIEW_INSET;
  const maximumY = bounds.y + bounds.height - VIEW_INSET - height;
  const middleX = Math.round(bounds.x + (bounds.width - width) / 2);
  const middleY = Math.round(bounds.y + (bounds.height - height) / 2);
  return {
    slideX: (x) => clamp(Math.round(x), minimumX, maximumX, middleX),
    slideY: (y) => clamp(Math.round(y), minimumY, maximumY, middleY),
  };
}

/** The three seats in a row over or under the subject: centred, then slid to either end of it. */
function rowSeats(request: CaptionRequest, bounds: Rect, seat: CaptionSide): Candidate[] {
  const { subject, width, height } = request;
  const { slideX } = sliders(request, bounds);
  const y = seat === 'above' ? subject.y - SUBJECT_GAP - height : subject.y + subject.height + SUBJECT_GAP;
  return [subject.x + subject.width / 2 - width / 2, subject.x, subject.x + subject.width - width].map((x) => ({
    x: slideX(x),
    y: Math.round(y),
    seat,
  }));
}

function candidatesFor(
  request: CaptionRequest,
  bounds: Rect,
  player: readonly Rect[] = [],
  canopy: readonly Rect[] = [],
): Candidate[] {
  const { subject, width, height, preferred } = request;
  const { slideX, slideY } = sliders(request, bounds);

  const centredX = subject.x + subject.width / 2 - width / 2;
  const centredY = subject.y + subject.height / 2 - height / 2;
  const columns = [centredX, subject.x, subject.x + subject.width - width];
  const rows = [centredY, subject.y, subject.y + subject.height - height];

  const row = (seat: CaptionSide): Candidate[] => rowSeats(request, bounds, seat);
  const column = (seat: 'left' | 'right'): Candidate[] => {
    const x = seat === 'left' ? subject.x - SUBJECT_GAP - width : subject.x + subject.width + SUBJECT_GAP;
    return rows.map((y) => ({ x: Math.round(x), y: slideY(y), seat }));
  };

  // The last resort before a seat under the player: the same two rows, moved
  // out past the player. Hard against the map's west edge, the Radio Exit had
  // forest on one side, its notice below and the reeds lane - the player -
  // on the other, and its caption lay across the chevron of anyone walking the
  // lane. Lifted over their head it is still plainly the exit's. Only a player
  // standing in a row's own band moves it, and these come after every ordinary
  // seat, so a caption with room is never drawn away from what it names.
  const reach = { x: subject.x - width, width: subject.width + width * 2 };
  const inBand = (y: number): Rect[] =>
    player.filter((one) => overlap(one, { ...reach, y, height }) > 0);
  const clearOfPlayer = (seat: CaptionSide): Candidate[] => {
    const [ordinary] = row(seat);
    const inTheWay = inBand(ordinary.y);
    if (inTheWay.length === 0) {
      return [];
    }
    const y =
      seat === 'above'
        ? Math.min(...inTheWay.map((one) => one.y)) - SUBJECT_GAP - height
        : Math.max(...inTheWay.map((one) => one.y + one.height)) + SUBJECT_GAP;
    return columns.map((x) => ({ x: slideX(x), y: Math.round(y), seat }));
  };

  // And after those, the row itself slid along past a tree crown or whoever is
  // standing in it, while it is still over or under what it names. On the
  // Pokémon Center's doorstep the trees over its roof had the row above and the
  // player had the row below, at all three of its places along the front, and a
  // door with a favour behind it went unnamed to the one person on its step.
  const slidPast = (seat: CaptionSide): Candidate[] => {
    const [ordinary] = row(seat);
    const inRow = [...canopy, ...player].filter((one) => overlap(one, { ...reach, y: ordinary.y, height }) > 0);
    return inRow.flatMap((one) =>
      [one.x + one.width + SUBJECT_GAP, one.x - SUBJECT_GAP - width]
        .filter((x) => x < subject.x + subject.width && x + width > subject.x)
        .map((x) => ({ x: slideX(x), y: ordinary.y, seat })),
    );
  };

  return [
    ...row(preferred),
    ...row(preferred === 'above' ? 'below' : 'above'),
    ...column('right'),
    ...column('left'),
    ...clearOfPlayer(preferred),
    ...clearOfPlayer(preferred === 'above' ? 'below' : 'above'),
    ...slidPast(preferred),
    ...slidPast(preferred === 'above' ? 'below' : 'above'),
  ];
}

/**
 * How much of a seat is somewhere a caption may not be, in pixels of its own
 * area: outside the view, under the HUD, over map art or a person, under a
 * canopy, or against a caption already seated.
 */
function intrusion(rect: Rect, surroundings: CaptionSurroundings, seated: readonly Rect[]): number {
  const view = inflate(surroundings.bounds, -VIEW_INSET);
  const outside = rect.width * rect.height - overlap(rect, view);
  const against = (others: readonly Rect[], gap: number): number =>
    others.reduce((total, one) => total + overlap(rect, inflate(one, gap)), 0);
  return (
    outside +
    against(surroundings.furniture, NEIGHBOUR_GAP) +
    against(surroundings.keepClear, 0) +
    against(surroundings.canopy, 0) +
    against(surroundings.player ?? [], 0) +
    against(surroundings.follower ?? [], 0) +
    against(seated, NEIGHBOUR_GAP)
  );
}

/** Why one seat was refused, as the pixels of it that each kind of obstacle took. */
export interface SeatRefusal {
  readonly seat: CaptionSeat;
  readonly x: number;
  readonly y: number;
  readonly outsideView: number;
  readonly underHud: number;
  readonly overMapArt: number;
  readonly underCanopy: number;
  /** Given up outright by a name; a warning gives it up only while another seat is clear. */
  readonly overPlayer: number;
  readonly againstCaption: number;
}

/**
 * Every seat a caption was offered and what was wrong with each, in the order
 * they are tried. For the question a screenshot cannot answer: a caption is
 * missing, so which of five things is in every one of its twelve seats? Guessed
 * at, the answer was three trees, and felling them changed nothing.
 */
export function explainSeats(
  request: CaptionRequest,
  surroundings: CaptionSurroundings,
  seated: readonly Rect[] = [],
): SeatRefusal[] {
  const view = inflate(surroundings.bounds, -VIEW_INSET);
  const against = (rect: Rect, others: readonly Rect[], gap: number): number =>
    others.reduce((total, one) => total + overlap(rect, inflate(one, gap)), 0);
  return candidatesFor(request, surroundings.bounds, surroundings.player, surroundings.canopy).map((candidate) => {
    const rect: Rect = { x: candidate.x, y: candidate.y, width: request.width, height: request.height };
    return {
      seat: candidate.seat,
      x: candidate.x,
      y: candidate.y,
      outsideView: rect.width * rect.height - overlap(rect, view),
      underHud: against(rect, surroundings.furniture, NEIGHBOUR_GAP),
      overMapArt: against(rect, surroundings.keepClear, 0),
      underCanopy: against(rect, surroundings.canopy, 0),
      overPlayer: against(rect, surroundings.player ?? [], 0),
      againstCaption: against(rect, seated, NEIGHBOUR_GAP),
    };
  });
}

/**
 * The order captions are seated in, as indices into the requests: warnings
 * first, then names nearest the player first (`CaptionRequest.nearness`), each
 * otherwise in the order they were asked for. Exported so a tool explaining a
 * missing caption can name what was seated before it.
 */
export function seatingOrder(requests: readonly CaptionRequest[]): number[] {
  const asked = requests.map((_, index) => index);
  const nearness = (index: number): number => requests[index].nearness ?? Number.POSITIVE_INFINITY;
  return [
    ...asked.filter((index) => requests[index].warns === true),
    // A stable sort, so equally near names keep the order they were asked for.
    ...asked.filter((index) => requests[index].warns !== true).sort((a, b) => nearness(a) - nearness(b) || a - b),
  ];
}

/**
 * Which captions speak this frame, and about what, as the requests to try in
 * order: none for one that is silent because its group is spoken for - or, for
 * a group's joint caption, because fewer than two of its members are in view.
 * A joint caption that does speak is offered each member on screen as its
 * subject, in the order the members were asked for, which is how a map says
 * which door is the front one: it sits by the first that has a clear seat, so
 * a keeper's warning across the front door moves the sentence to the back door
 * rather than off the screen. Exported so a tool explaining a missing caption
 * asks about the same requests `placeCaptions` seated.
 */
export function resolveGroups(
  requests: readonly CaptionRequest[],
  bounds: Rect,
): (readonly CaptionRequest[])[] {
  const speaks = (request: CaptionRequest): boolean => request.speaks !== false;
  const inView = new Map<string, Rect[]>();
  for (const request of requests) {
    // In view, not speaking: a keeper's far door is still a door on this screen,
    // and one sentence naming both is what the near one's own caption would
    // otherwise have to fight that keeper's warning for - and lose, on the east
    // edge of Route 1, exactly as it did before the joint caption existed.
    if (request.group !== undefined && isOnScreen(request.subject, bounds)) {
      inView.set(request.group, [...(inView.get(request.group) ?? []), request.subject]);
    }
  }
  const together = (key: string | undefined): readonly Rect[] => {
    const subjects = key === undefined ? [] : (inView.get(key) ?? []);
    return subjects.length >= 2 ? subjects : [];
  };
  return requests.map((request) => {
    if (!speaks(request)) {
      return [];
    }
    if (request.speaksFor !== undefined) {
      return together(request.speaksFor).map((subject) => ({ ...request, subject }));
    }
    // A group whose joint caption is itself silent does not silence its members:
    // there would then be nothing on the screen about either door.
    const joint = requests.find((one) => one.speaksFor === request.group);
    return together(request.group).length > 0 && (joint === undefined || speaks(joint))
      ? []
      : [request];
  });
}

/** Room in `CaptionPlacement.candidate` for one subject's seats, so a joint caption's held seat says whose it is. */
const SEATS_PER_SUBJECT = 32;

/**
 * Seats every caption on the screen. Order is priority: an earlier request is
 * seated first and a later one has to fit around it - and a warning is earlier
 * than any name (`seatingOrder`). The placements come back in the order the
 * requests were made.
 */
export function placeCaptions(
  requests: readonly CaptionRequest[],
  surroundings: CaptionSurroundings,
): CaptionPlacement[] {
  // No caption may cover any subject, its own included, so they are all
  // obstacles before the first caption is seated.
  // A caption silenced by its group still names something that is drawn there.
  const everySubject = requests.map((request) => request.subject);
  const warningSubjects = requests.filter((request) => request.warns === true).map((request) => request.subject);
  const speaking = resolveGroups(requests, surroundings.bounds);
  // A seat is clear only wholly inside the view (`intrusion`), so nothing
  // wholly off it can be under one, and is not asked about: a raid on
  // Greystone Vale keeps its captions clear of 1,345 things and names 312,
  // and asking each seat about every one of them was most of the captions'
  // cost in every raid frame (the phone hunt, 9 Dec 2026).
  const onView = (rect: Rect): boolean => rectsMeet(rect, surroundings.bounds);
  const keepClear = surroundings.keepClear.filter(onView);
  const around: CaptionSurroundings = {
    ...surroundings,
    keepClear: [...keepClear, ...everySubject.filter(onView)],
  };
  const seated: Rect[] = [];
  const placements: CaptionPlacement[] = [];
  const silent: CaptionPlacement = { x: 0, y: 0, seat: 'above', candidate: 0, visible: false };

  const place = (request: CaptionRequest, held: number | undefined): CaptionPlacement => {
    // Off the screen or hidden, a caption has its first seat and no more: its
    // others are only ever asked about to seat it.
    if (!isOnScreen(request.subject, surroundings.bounds) || isCovered(request.subject, surroundings.furniture)) {
      return { ...rowSeats(request, surroundings.bounds, request.preferred)[0], candidate: 0, visible: false };
    }
    const candidates = candidatesFor(request, surroundings.bounds, surroundings.player, surroundings.canopy);
    const rectOf = (candidate: Candidate): Rect => ({
      x: candidate.x,
      y: candidate.y,
      width: request.width,
      height: request.height,
    });
    const hidden = (index: number): CaptionPlacement => ({
      ...candidates[index],
      candidate: index,
      visible: false,
    });

    // Three times at most, and the third time only for a warning: clear of
    // everything, then of everything but the follower, then of everything but
    // the follower and the player. The held seat is asked first every time, so
    // a caption the player walks under moves once and stays where it went.
    const seatClearOf = (ground: CaptionSurroundings): number => {
      const isClear = (index: number): boolean =>
        intrusion(rectOf(candidates[index]), ground, seated) === 0;
      return held !== undefined && held < candidates.length && isClear(held)
        ? held
        : candidates.findIndex((_, at) => isClear(at));
    };
    const besideFollower = seatClearOf(around);
    const clearOfPlayer =
      besideFollower >= 0 || (surroundings.follower ?? []).length === 0
        ? besideFollower
        : seatClearOf({ ...around, follower: [] });
    const overPlayer =
      clearOfPlayer >= 0 || request.warns !== true
        ? clearOfPlayer
        : seatClearOf({ ...around, follower: [], player: [] });
    // Last of all, a warning may sit on ground a name is about. Viridian
    // City's Lass Ada watches the road between two terrace ledges, each named
    // across its whole band, and with both bands kept clear there was no seat
    // anywhere round her: the toll's price was never on screen. A warning
    // outranks a name, so it is the name that gives up that ground - never a
    // person, a sign, watched ground or another warning's subject.
    const index =
      overPlayer >= 0 || request.warns !== true
        ? overPlayer
        : seatClearOf({
            ...surroundings,
            keepClear: [...keepClear, ...warningSubjects.filter(onView)],
            follower: [],
            player: [],
          });
    if (index < 0) {
      return hidden(0);
    }

    seated.push(rectOf(candidates[index]));
    return { ...candidates[index], candidate: index, visible: true };
  };

  // One subject for almost every caption; a joint caption is offered each of
  // its doors in turn, the one it holds a seat by first.
  const placeBySubject = (tries: readonly CaptionRequest[], held: number | undefined): CaptionPlacement => {
    const heldBy = held === undefined ? -1 : Math.floor(held / SEATS_PER_SUBJECT);
    const order = tries.map((_, at) => at).sort((a, b) => Number(b === heldBy) - Number(a === heldBy));
    let unseated = silent;
    for (const at of order) {
      const seatHeld = held !== undefined && at === heldBy ? held % SEATS_PER_SUBJECT : undefined;
      const placement = place(tries[at], seatHeld);
      if (placement.visible) {
        return { ...placement, candidate: at * SEATS_PER_SUBJECT + placement.candidate };
      }
      unseated = placement;
    }
    return unseated;
  };

  for (const index of seatingOrder(requests)) {
    placements[index] = placeBySubject(speaking[index], requests[index].held);
  }
  return placements;
}

/**
 * Where the dialogue box sits when it speaks about someone.
 *
 * It belongs at the bottom of the screen. But a line the world raises by itself
 * is about a person - the hunter arriving, a trainer who saw you - and when that
 * person stood south of the player the box announcing them was drawn over them.
 * The box goes to the top when the bottom would cover anyone it is about and
 * the top would cover fewer of them; a tie stays at the bottom, because a box
 * that moved for no gain is one more thing to find.
 */
export function placeDialog(request: {
  /** The screen, and the box on it, in screen pixels. */
  readonly viewHeight: number;
  readonly box: { readonly x: number; readonly width: number; readonly height: number };
  readonly margin: number;
  /** Where the box stands seated at the top, when lower than `margin`: clear of buttons over the screen's corner. */
  readonly top?: number;
  /** Who the line is about, in screen pixels. */
  readonly about: readonly Rect[];
}): { readonly y: number; readonly edge: 'top' | 'bottom' } {
  const { viewHeight, box, margin, about } = request;
  const top = Math.max(margin, request.top ?? 0);
  const at = (y: number): Rect => ({ x: box.x, y, width: box.width, height: box.height });
  const covered = (y: number): number => about.filter((one) => overlap(at(y), one) > 0).length;
  const bottom = viewHeight - box.height - margin;
  return covered(top) < covered(bottom) ? { y: top, edge: 'top' } : { y: bottom, edge: 'bottom' };
}
