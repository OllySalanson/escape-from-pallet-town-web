import { buildDetail } from '../analytics/playCounter';
import { SUBMISSIONS_PUBLISHABLE_KEY, SUBMISSIONS_URL } from '../maker/submitConfig';
import { BUILD_VERSION } from './buildInfo';
import { packRecording, type FlightRecording } from './flightRecorder';

/**
 * Every session of every player, sent as it is played (the owner's call, 29
 * Nov 2026, for the private beta): the flight recorder (`flightRecorder.ts`)
 * hands over a piece of play every thirty seconds or so - every key, mouse
 * move, frame, screen and snapshot since the last, and the game's storage as
 * the piece began - and the tape packs it and sends it to the game's own
 * project (`supabase/migrations/*_play_sessions.sql`), under this page's
 * session id, the play counter's browser id and the player's name.
 *
 * It must never cost a frame: a piece is packed when the browser is idle,
 * gzipped by the browser's own stream, and sent with a plain `fetch` signed
 * out, as play is counted (`analytics/playCounter.ts`) - no client library, no
 * sign-in, no bot check. A piece that cannot go waits for the next one, a few
 * at most; past that the oldest is let go, so a page offline for an hour does
 * not fill with them. Nothing is sent until a person has pressed a key or
 * clicked, and only from the published game (`shouldCount`).
 */

/** How many pieces wait when the project cannot be reached, at most: five minutes of play. */
export const PIECES_WAITING = 10;

export interface TapeHost {
  readonly sessionId: string;
  readonly visitorId: () => string;
  readonly playerName: () => string | null;
  readonly build: string;
  /** Packs a piece; null when the browser cannot. */
  readonly pack: (piece: FlightRecording) => Promise<Blob | null>;
  /** Asks the project for the piece's name, and uploads it there. Throws on anything but success. */
  readonly send: (call: { session: string; visitor: string; playerName: string | null; build: string; piece: number; body: Blob }) => Promise<void>;
  /** Runs work when the browser is idle. */
  readonly whenIdle: (work: () => void) => void;
}

export class SessionTape {
  private readonly host: TapeHost;
  private readonly waiting: FlightRecording[] = [];
  private sending = false;
  private heard = false;

  public constructor(host: TapeHost) {
    this.host = host;
  }

  public get id(): string {
    return this.host.sessionId;
  }

  /** A person pressed a key or clicked: from now on the tape sends. */
  public heardFrom(): void {
    if (!this.heard) {
      this.heard = true;
      this.drain();
    }
  }

  /** A piece of play, closed by the recorder. */
  public take(piece: FlightRecording): void {
    this.waiting.push(piece);
    if (this.waiting.length > PIECES_WAITING) {
      this.waiting.splice(0, this.waiting.length - PIECES_WAITING);
    }
    this.drain();
  }

  /** How many pieces are waiting to go. */
  public get backlog(): number {
    return this.waiting.length;
  }

  private drain(): void {
    if (!this.heard || this.sending || this.waiting.length === 0) {
      return;
    }
    this.sending = true;
    this.host.whenIdle(() => {
      void this.sendOldest().then((done) => {
        this.sending = false;
        // One gone, the next straight after; one that could not go waits for the next piece.
        if (done) {
          this.drain();
        }
      });
    });
  }

  /** Sends the oldest piece waiting; true once it is done with. */
  private async sendOldest(): Promise<boolean> {
    const piece = this.waiting[0];
    if (!piece) {
      return false;
    }
    try {
      const body = await this.host.pack(piece);
      if (body) {
        await this.host.send({
          session: this.host.sessionId,
          visitor: this.host.visitorId(),
          playerName: this.host.playerName(),
          build: this.host.build,
          piece: piece.session?.piece ?? 0,
          body,
        });
      }
      // Sent, or one this browser cannot pack: either way it is done with.
      if (this.waiting[0] === piece) {
        this.waiting.shift();
      }
      return true;
    } catch {
      // Kept for the next piece's turn: offline is offline for all of them.
      return false;
    }
  }
}

/** The project's two calls: the piece's name, then the piece itself. */
export async function sendPiece(call: Parameters<TapeHost['send']>[0], fetcher: typeof fetch = fetch): Promise<void> {
  const headers = { apikey: SUBMISSIONS_PUBLISHABLE_KEY };
  const named = await fetcher(`${SUBMISSIONS_URL}/rest/v1/rpc/record_session_piece`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ session: call.session, visitor: call.visitor, player_name: call.playerName, build: call.build, piece: call.piece }),
  });
  if (!named.ok) {
    throw new Error(`record_session_piece: ${named.status}`);
  }
  const name = (await named.json()) as unknown;
  if (typeof name !== 'string' || !/^[0-9a-f-]{36}\/\d{5}\.json\.gz$/.test(name)) {
    throw new Error('record_session_piece answered no name');
  }
  const uploaded = await fetcher(`${SUBMISSIONS_URL}/storage/v1/object/sessions/${name}`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/gzip' },
    body: call.body,
  });
  // 409 is a piece already there from a try whose answer was lost.
  if (!uploaded.ok && uploaded.status !== 409) {
    throw new Error(`upload: ${uploaded.status}`);
  }
}

/** The tape for this page, sending to the game's own project. */
export function createSessionTape(parts: {
  readonly visitorId: () => string;
  readonly playerName: () => string | null;
  readonly target?: Window;
}): SessionTape {
  const target = parts.target ?? window;
  const idle = (work: () => void): void => {
    const idleTarget = target as Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number };
    if (typeof idleTarget.requestIdleCallback === 'function') {
      idleTarget.requestIdleCallback(work, { timeout: 5000 });
    } else {
      target.setTimeout(work, 0);
    }
  };
  return new SessionTape({
    sessionId: target.crypto.randomUUID(),
    visitorId: parts.visitorId,
    playerName: parts.playerName,
    build: buildDetail(BUILD_VERSION),
    pack: (piece) => packRecording(piece),
    send: (call) => sendPiece(call),
    whenIdle: idle,
  });
}
