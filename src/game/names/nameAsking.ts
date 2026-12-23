import { checkPlayerName, savePlayerName, type PlayerNameCheck } from '../console/playerName';
import type { NameCheck, NameClaim, NameService } from './nameService';

/** How long typing must pause before the harbour is asked whether the name is free. */
export const NAME_CHECK_AFTER_MS = 350;

export interface NameAskingHost {
  /** Where the names are kept, or null where there is nobody to ask: a name the rules allow is then simply kept. */
  readonly service: NameService | null;
  /** What the harbour says of what is typed so far. */
  readonly heard: (typed: string, answer: NameCheck | 'asking' | null) => void;
  /** OK, and it cannot be had as it is. */
  readonly refused: (why: Extract<PlayerNameCheck, { ok: false }>['problem'] | Exclude<NameClaim, 'claimed'>, name: string) => void;
  /** OK, and the harbour is being asked. */
  readonly claiming: () => void;
  /** Theirs, and kept on this device. */
  readonly named: (name: string) => void;
}

/**
 * A name being asked for, wherever it is typed - over the player's own door
 * (`ui/NamePlateOverlay.ts`) or on a page (`ui/PlayerNameOverlay.ts`). The
 * harbour is asked whether anybody else has it a moment after typing stops, and
 * it is the player's only once the harbour has said so (`NameService.claim`):
 * it is kept on this device then and not before.
 */
export class NameAsking {
  private readonly host: NameAskingHost;
  private waiting: ReturnType<typeof setTimeout> | undefined;
  private asked = '';
  private busy = false;
  private over = false;

  public constructor(host: NameAskingHost) {
    this.host = host;
  }

  /** What is in the line has changed. */
  public typed(typed: string): void {
    clearTimeout(this.waiting);
    const { service, heard } = this.host;
    this.asked = typed;
    const ruled = checkPlayerName(typed);
    if (!service || !ruled.ok) {
      return;
    }
    this.waiting = setTimeout(() => {
      const still = (): boolean => !this.over && !this.busy && this.asked === typed;
      heard(typed, 'asking');
      service.check(ruled.name).then(
        (answer) => still() && heard(typed, answer),
        () => still() && heard(typed, null),
      );
    }, NAME_CHECK_AFTER_MS);
  }

  /** OK. */
  public submit(raw: string): void {
    if (this.over || this.busy) {
      return;
    }
    const { service, claiming, refused } = this.host;
    const ruled = checkPlayerName(raw);
    if (!ruled.ok) {
      refused(ruled.problem, raw);
      return;
    }
    if (!service) {
      this.keep(ruled.name);
      return;
    }
    clearTimeout(this.waiting);
    this.busy = true;
    claiming();
    const answered = (claim: NameClaim): void => {
      this.busy = false;
      if (this.over) {
        return;
      }
      if (claim === 'claimed') {
        this.keep(ruled.name);
      } else {
        refused(claim, ruled.name);
      }
    };
    service.claim(ruled.name).then(answered, () => answered('offline'));
  }

  /** Put away, whichever way it ended. */
  public stop(): void {
    this.over = true;
    clearTimeout(this.waiting);
  }

  private keep(name: string): void {
    this.stop();
    savePlayerName(name);
    this.host.named(name);
  }
}
