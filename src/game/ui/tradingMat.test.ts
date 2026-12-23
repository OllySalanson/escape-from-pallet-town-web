import { describe, expect, it } from 'vitest';
import { tradingMat } from '../base/tradingMatArt';
import type { MatSeat } from '../hub/trades';
import { getSpeciesById, Pokemon } from '../pokemon';
import { hisPicture, matFoot, tradingMatScreen, yoursPicture } from './tradingMat';

const species = (id: string) => getSpeciesById(id)!;
const mine = (id: string, kind: string, level: number) => ({ id, pokemon: new Pokemon(species(kind), level) });
const room = tradingMat({ width: 1200, height: 720, ratio: 1, world: 3, touch: false, seats: 3 });
const spearow = [mine('spearow-1', 'spearow', 9), mine('spearow-2', 'spearow', 6)];
const chding: MatSeat = { id: 'chding', kind: 'swap', sits: species('farfetchd'), nickname: "CH'DING", wants: species('spearow'), yours: spearow };
const mimien: MatSeat = { id: 'mimien', kind: 'swap', sits: species('mr-mime'), nickname: 'MIMIEN', wants: species('abra'), yours: [] };
const back: MatSeat = { id: 'back:kadabra', kind: 'and-back', sits: species('alakazam'), nickname: 'Alakazam', wants: species('kadabra'), yours: [mine('kadabra-1', 'kadabra', 20)] };
const gone: MatSeat = { id: 'marc', kind: 'settled', sits: species('golduck'), nickname: 'MARC', wants: species('golduck'), yours: [] };
const foot = (seat: MatSeat, more: Partial<Parameters<typeof matFoot>[0]> = {}): string =>
  matFoot({ seat, mine: seat.yours[0], refusal: undefined, close: false, isNew: false, touch: false, ...more });

describe("THE TRADER's mat", () => {
  it('sits everybody of his on it, and only those you have one for cannot sit still', () => {
    const html = tradingMatScreen(room, [chding, mimien, back], false);
    expect(html.match(/data-seat=/g)).toHaveLength(3);
    expect(html.match(/is-ready/g)).toHaveLength(2);
    expect(html).toContain('followers/farfetchd');
    // One that evolves on the way is a shape until it has.
    expect(html).toMatch(/is-ready is-shape" data-seat="back:kadabra"/);
    expect(html).toContain('data-drop-target="trader:his"');
  });

  it('has yours across from his, with the others of the kind behind, and either of them first', () => {
    expect(hisPicture(room, chding)).toContain(`--x:${room.his.x}`);
    const html = yoursPicture(room, chding, undefined);
    expect(html).toContain('data-drag-source="trade:spearow-1"');
    expect(html).toMatch(/is-waiting" data-mine="spearow-2"/);
    expect(yoursPicture(room, chding, 'spearow-2')).toMatch(/is-waiting" data-mine="spearow-1"/);
  });

  it('shows the shape of the one he is after where you have none, and nobody across from one that is his', () => {
    const shape = yoursPicture(room, mimien, undefined);
    expect(shape).toContain('is-shape');
    expect(shape).not.toContain('data-mine=');
    expect(yoursPicture(room, gone, undefined)).toBe('');
  });

  it('says who has come forward and what for, with one press, and none where you have nobody for it', () => {
    expect(foot(chding, { isNew: true })).toContain("CH&#39;DING".replace('&#39;', foot(chding).includes('&#39;') ? '&#39;' : "'"));
    expect(foot(chding, { isNew: true })).toContain('NEW');
    expect(foot(chding)).toContain('For your SPEAROW, Lv 9.');
    expect(foot(chding).match(/data-hand=/g)).toHaveLength(1);
    expect(foot(mimien)).toContain('Wants an ABRA.');
    expect(foot(mimien)).not.toContain('data-hand=');
    expect(foot(back)).toContain('Comes back an ALAKAZAM.');
    expect(foot(gone)).toContain('You got MARC for it.');
    expect(matFoot({ seat: undefined, mine: undefined, refusal: undefined, close: false, isNew: false, touch: false })).toBe('');
  });

  it('asks nothing in a box: they are nose to nose, it says who stays with him, and there is a way back', () => {
    const html = foot(chding, { close: true });
    expect(html).toContain('SPEAROW stays with him.');
    expect(html).toContain('Say goodbye');
    expect(html).toContain('data-hand="keep"');
    expect(foot(back, { close: true })).toContain('Send it over');
  });

  it('turns down your partner in his own few words, and the press is not there to press', () => {
    const html = foot(chding, { refusal: 'SPEAROW is your partner, and stays with you.' });
    expect(html).toContain('stays with you');
    expect(html).toContain('aria-disabled="true"');
  });
});
