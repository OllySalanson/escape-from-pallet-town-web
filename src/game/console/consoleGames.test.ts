import { describe, expect, it, vi } from 'vitest';
import { consoleGame, type ConsoleGameHost } from './consoleGames';

const mounted = vi.hoisted(() => ({ options: undefined as Record<string, unknown> | undefined }));
vi.mock('./vendor/pallet-blocks/pallet-blocks.js', () => ({
  mountPalletBlocks: (_element: unknown, options: Record<string, unknown>) => {
    mounted.options = options;
    return { setTouch: () => {}, setMuted: () => {}, destroy: () => {} };
  },
}));

describe('PALLET BLOCKS, as the console starts it', () => {
  it("is set as the player's own sound is, and says when that is changed in the game", async () => {
    const heard: boolean[] = [];
    const host: ConsoleGameHost = {
      playerName: 'ASH',
      onGameOver: () => Promise.resolve(),
      loadLeaderboard: () => Promise.resolve([]),
      onExit: () => {},
      touch: false,
      sound: { muted: true, musicVolume: 1.5, onMutedChange: (muted) => heard.push(muted) },
    };
    await consoleGame('pallet-blocks')!.mount({} as HTMLElement, host);
    expect(mounted.options).toMatchObject({ playerName: 'ASH', muted: true, musicVolume: 1.5 });
    (mounted.options!.onMutedChange as (muted: boolean) => void)(false);
    expect(heard).toEqual([false]);
  });
});
