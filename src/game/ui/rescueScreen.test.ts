import { describe, expect, it } from 'vitest';
import { rescueRoom } from '../base/rescueRoomArt';
import { rescueShown, THE_BAG } from '../base/rescueShown';
import { DeploymentFlow } from '../hub/deploymentFlow';
import { getSpeciesById, Pokemon } from '../pokemon';
import { Stash } from '../stash';
import { paleRider, rescueFoot, rescueScreen } from './rescueScreen';

function flowOf(...team: readonly string[]): DeploymentFlow {
  const stash = new Stash();
  team.forEach((species, index) => stash.addPokemon(new Pokemon(getSpeciesById(species)!, species === 'pidgeotto' ? 20 : 9 - index), species));
  stash.adoptPartner(team[0]);
  stash.addItem('potion', 3);
  const flow = new DeploymentFlow(stash);
  team.filter((id) => !flow.includesPokemon(id)).forEach((id) => flow.togglePokemon(id));
  return flow;
}

const near = { src: 'data:,', width: 48, height: 96, foot: 3 };
const drawn = (flow: DeploymentFlow, touch = false): string => {
  const shown = rescueShown(flow);
  return rescueScreen({
    room: rescueRoom({ width: 1280, height: 720, ratio: 1, world: 3, touch, friends: shown.friends.length }),
    shown,
    touch,
    you: near,
    headTop: 5,
    bag: { ...near, height: 48 },
    fire: { src: 'data:,', frames: 6 },
  });
};
/** What is written there: a picture's own first letter stands only until it has loaded. */
const text = (html: string): string => html.replace(/<span aria-hidden="true">.<\/span>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

describe('RESCUE (Olly, 22 Dec 2026)', () => {
  it('says nothing on the picture but its own name and the other two', () => {
    expect(text(drawn(flowOf('squirtle', 'pidgey', 'meowth')))).toBe('B Bag P Team Rescue');
    expect(text(drawn(flowOf('squirtle', 'pidgey', 'meowth'), true))).toBe('Bag Team Rescue');
  });

  it('stands one of them on the cap and everybody else on the floor, with a house over whoever comes home', () => {
    const html = drawn(flowOf('squirtle', 'pidgey', 'meowth'));
    expect(html.match(/team-one is-rider/g)).toHaveLength(1);
    expect(html).toMatch(/is-rider" data-mon="pidgey"/);
    // The partner, who always does, and the one on the cap.
    expect(html.match(/kit-house/g)).toHaveLength(2);
  });

  it('is carried by a mouse, but not the partner, who needs no cap', () => {
    const html = drawn(flowOf('squirtle', 'pidgey'));
    expect(html).toContain('data-drag-source="one:pidgey"');
    expect(html).not.toContain('data-drag-source="one:squirtle"');
    expect(html).toContain('data-drop-target="cap:all"');
  });

  it('has the bag to choose only while there is somebody to choose it over, or something in it is kept', () => {
    const flow = flowOf('squirtle', 'pidgey');
    expect(drawn(flow)).toContain(`data-mon="${THE_BAG}"`);
    flow.rescueBag();
    expect(drawn(flow)).toMatch(/rescue-bag" data-mon="the-bag"[^>]*safe/);
  });
});

describe("RESCUE's foot", () => {
  const flow = flowOf('squirtle', 'pidgey', 'pidgeotto');

  it('is a name, what becomes of them, and one press', () => {
    expect(text(rescueFoot(rescueShown(flow), 'pidgey', false))).toBe('Pidgey Lv 8 Safe ENTER Hop down');
    expect(text(rescueFoot(rescueShown(flow), 'pidgeotto', false))).toBe('Pidgeotto Lv 20 At risk Too big');
    expect(text(rescueFoot(rescueShown(flow), 'squirtle', true))).toBe('Squirtle Lv 9 Safe Always safe');
  });

  it('is green for what makes somebody safe, and the wood of the room for what lets them go', () => {
    expect(rescueFoot(rescueShown(flow), 'pidgey', false)).toContain('is-undoing');
    expect(rescueFoot(rescueShown(flowOf('squirtle', 'pidgey', 'meowth')), 'meowth', false)).not.toContain('is-undoing');
    expect(rescueFoot(rescueShown(flow), 'squirtle', false)).not.toContain('is-undoing');
  });

  it('greys the press there is nothing in', () => {
    expect(rescueFoot(rescueShown(flow), 'pidgeotto', false)).toContain('aria-disabled');
    expect(rescueFoot(rescueShown(flow), 'pidgey', false)).not.toContain('aria-disabled');
  });

  it('shows the one chosen pale on the cap when nobody is up there', () => {
    const both = flowOf('squirtle', 'pidgey', 'pidgeotto');
    expect(paleRider(rescueShown(both), 'pidgey')).toBeUndefined();
    both.rescueFriend('pidgey');
    expect(paleRider(rescueShown(both), 'pidgey')?.id).toBe('pidgey');
    expect(paleRider(rescueShown(both), 'pidgeotto')).toBeUndefined();
    expect(paleRider(rescueShown(both), THE_BAG)).toBeUndefined();
  });
});
