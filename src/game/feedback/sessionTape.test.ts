import { describe, expect, it } from 'vitest';
import type { FlightRecording } from './flightRecorder';
import { PIECES_WAITING, SessionTape, sendPiece, type TapeHost } from './sessionTape';

const piece = (n: number): FlightRecording =>
  ({ version: 1, frames: [16], inputs: [], screens: [], snapshots: [], session: { id: 's', piece: n } }) as unknown as FlightRecording;

function tape(more: Partial<TapeHost> = {}) {
  const sent: number[] = [];
  let failing = false;
  const idle: (() => void)[] = [];
  const host: TapeHost = {
    sessionId: '11111111-1111-4111-8111-111111111111',
    visitorId: () => '22222222-2222-4222-8222-222222222222',
    playerName: () => 'ASH',
    build: 'abc123',
    pack: () => Promise.resolve(new Blob(['gz'])),
    send: (call) => (failing ? Promise.reject(new Error('offline')) : (sent.push(call.piece), Promise.resolve())),
    whenIdle: (work) => idle.push(work),
    ...more,
  };
  const settle = async (): Promise<void> => {
    for (let round = 0; round < 20; round += 1) {
      const work = idle.shift();
      if (!work) return;
      work();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  };
  return { tape: new SessionTape(host), sent, settle, offline: (yes: boolean) => (failing = yes) };
}

describe('the session tape', () => {
  it('sends nothing until a person has pressed a key or clicked, then every piece in order', async () => {
    const { tape: made, sent, settle } = tape();
    made.take(piece(0));
    made.take(piece(1));
    await settle();
    expect(sent).toEqual([]);
    made.heardFrom();
    await settle();
    expect(sent).toEqual([0, 1]);
    made.take(piece(2));
    await settle();
    expect(sent).toEqual([0, 1, 2]);
  });

  it('keeps a piece that could not go for the next turn, and only so many', async () => {
    const { tape: made, sent, settle, offline } = tape();
    made.heardFrom();
    offline(true);
    for (let n = 0; n < PIECES_WAITING + 3; n += 1) {
      made.take(piece(n));
      await settle();
    }
    expect(made.backlog).toBe(PIECES_WAITING);
    offline(false);
    made.take(piece(99));
    await settle();
    expect(sent[0]).toBe(4);
    expect(sent).toHaveLength(PIECES_WAITING);
  });
});

describe('sending a piece', () => {
  it('asks for its name signed out, then uploads it under that name', async () => {
    const calls: string[] = [];
    const fetcher = ((url: string, init: RequestInit) => {
      calls.push(`${init.method} ${new URL(url).pathname} ${(init.headers as Record<string, string>).authorization ?? 'signed out'}`);
      return Promise.resolve(
        url.includes('/rpc/') ? new Response(JSON.stringify('11111111-1111-4111-8111-111111111111/00003.json.gz')) : new Response('{}'),
      );
    }) as unknown as typeof fetch;
    await sendPiece({ session: 's', visitor: 'v', playerName: 'ASH', build: 'b', piece: 3, body: new Blob(['gz']) }, fetcher);
    expect(calls).toEqual([
      'POST /rest/v1/rpc/record_session_piece signed out',
      'POST /storage/v1/object/sessions/11111111-1111-4111-8111-111111111111/00003.json.gz signed out',
    ]);
  });

  it('throws when the project answers no name, so the piece waits', async () => {
    const fetcher = (() => Promise.resolve(new Response(JSON.stringify('../evil')))) as unknown as typeof fetch;
    await expect(sendPiece({ session: 's', visitor: 'v', playerName: null, build: 'b', piece: 0, body: new Blob(['gz']) }, fetcher)).rejects.toThrow();
  });
});
