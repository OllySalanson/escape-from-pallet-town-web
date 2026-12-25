import { beforeEach, describe, expect, it, vi } from 'vitest';
import { liveRaidWire } from '../raidRoom/raidWire';
import { liveHarbourWire } from './harbourWire';

const ME = '11111111-1111-4111-8111-111111111111';

/** A Realtime channel as the client has it: it joins again by itself, and tells whoever subscribed each time. */
class Line {
  tell: (status: string) => void = () => undefined;
  readonly tracked: unknown[] = [];
  readonly track = vi.fn((payload: unknown) => {
    this.tracked.push(payload);
    return Promise.resolve('ok');
  });
  readonly untrack = vi.fn(() => Promise.resolve('ok'));
  on(): this {
    return this;
  }
  presenceState(): Record<string, never> {
    return {};
  }
  subscribe(tell: (status: string) => void): this {
    this.tell = tell;
    return this;
  }
}

const lines: Line[] = [];
const removeChannel = vi.fn(() => Promise.resolve('ok'));
vi.mock('../maker/supabaseClient', () => ({
  supabase: () =>
    Promise.resolve({
      channel: () => {
        const line = new Line();
        lines.push(line);
        return line;
      },
      removeChannel: (line: unknown) => (removeChannel as (line: unknown) => unknown)(line),
    }),
}));

const heard = { move: vi.fn(), nudge: vi.fn(), present: vi.fn() };
/** Both live wires, each with two places of its own to stand in. */
const WIRES = [
  { name: 'a raid room', open: () => liveRaidWire('ABCDEF'), first: 'lab', next: 'map:greystone-vale' },
  { name: 'the harbour', open: () => liveHarbourWire(), first: 'yard', next: 'house:abc' },
] as const;

describe.each(WIRES)('the live wire of $name', ({ open, first, next }) => {
  beforeEach(() => {
    lines.length = 0;
    removeChannel.mockClear();
  });

  async function joined(as: string | null = ME) {
    const wire = open();
    const join = wire.join(as, first as never, heard as never);
    await vi.waitFor(() => expect(lines).toHaveLength(1));
    lines[0].tell('SUBSCRIBED');
    expect(await join).toBe(true);
    return { wire, line: lines[0] };
  }

  it('says where they stand again each time a dropped line comes back', async () => {
    // A phone that slept was off the list its friends draw from until the raid was over.
    const { wire, line } = await joined();
    expect(line.tracked).toEqual([{ p: first }]);
    wire.standIn(next as never);
    line.tell('CHANNEL_ERROR');
    line.tell('SUBSCRIBED');
    // Where they are by now, not where they joined.
    expect(line.tracked).toEqual([{ p: first }, { p: next }, { p: next }]);
  });

  it('says nothing for somebody who has stepped away, or who only listens', async () => {
    const { wire, line } = await joined();
    wire.standIn(null);
    line.tell('SUBSCRIBED');
    expect(line.tracked).toEqual([{ p: first }]);

    lines.length = 0;
    const listener = await joined(null);
    listener.line.tell('SUBSCRIBED');
    expect(listener.line.tracked).toEqual([]);
  });

  it('lets a refused channel go, so the next try is a new one', async () => {
    const wire = open();
    const join = wire.join(ME, first as never, heard as never);
    await vi.waitFor(() => expect(lines).toHaveLength(1));
    lines[0].tell('CHANNEL_ERROR');
    expect(await join).toBe(false);
    expect(removeChannel).toHaveBeenCalledWith(lines[0]);
    // And nothing is said on it any more.
    wire.standIn(next as never);
    expect(lines[0].tracked).toEqual([]);
  });
});
