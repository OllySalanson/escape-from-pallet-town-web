import { STONE_MOMENT } from '../feel/stoneMoment';
import { stoneChoices } from '../pokemon/evolution';
import { pokemonSpritePath } from '../pokemon/pokemonSprites';
import { publicAssetUrl } from '../publicAssetUrl';
import { iconUrl, itemIconName } from './icons';
import { escapeAttribute, pixelPortrait, pixelScreen, pixelWindow } from './pixelUi';

/**
 * The moment a stone evolves a Pokemon outside a fight: the one it was
 * flickers into the one it became, as FireRed's evolution scene does, with
 * FireRed's own line under it.
 *
 * It used to be a status line on the list, spent by the next press, so a player
 * pressing ENTER through it saw nothing happen to the Pokemon they had just
 * spent a stone on (the characters bug hunt, 11 Nov 2026). The moment is a
 * screen of its own, held until it has been seen (`EVOLVE_MOMENT_ARMING_MS`)
 * and then ended by any key or its one button.
 */
export interface EvolveMomentView {
  readonly fromId: string;
  readonly fromDexId: number;
  readonly fromName: string;
  readonly toDexId: number;
  readonly toName: string;
  readonly shiny: boolean;
  /** What is said: FireRed's congratulations, as `useFieldItem` words it. */
  readonly said: string;
  /** The stone that did it. */
  readonly itemId: string;
}

/**
 * How long the moment ignores keys: the flicker runs for about a second and the
 * ENTER that used the stone is still coming up, so a press before this is the
 * player still pressing, not the player skipping.
 */
export const EVOLVE_MOMENT_ARMING_MS = 1_200;

/**
 * The moment, for a menu's whole screen: `StoneMoment` draws on its canvas from
 * its pictures, which are here for the browser to fetch, and says which line is
 * up. `title`, `aside` and `back` are for the flicker it was, with the menu's
 * bar round it (`STONE_MOMENT` false).
 */
export function evolveMomentScreen(view: EvolveMomentView, { title, aside, back, hints }: { readonly title: string; readonly aside?: string; readonly back: string; readonly hints: string }): string {
  if (!STONE_MOMENT) {
    return pixelScreen({ title, ...(aside ? { aside } : {}), body: evolveMomentBody(view, back), hints });
  }
  const shapes = [...new Set([view.fromDexId, view.toDexId, ...stoneChoices(view.fromId).map(({ dexId }) => dexId)])];
  // What it could be is only ever its shadow, so its own colours will do.
  const isColoured = (dexId: number): boolean => view.shiny && (dexId === view.fromDexId || dexId === view.toDexId);
  const pictures = shapes.map((dexId) => `<img hidden alt="" data-shape="${dexId}" src="${publicAssetUrl(pokemonSpritePath('front', dexId, isColoured(dexId)))}" />`).join('');
  const stone = `<img hidden alt="" data-shape="stone" src="${iconUrl(itemIconName(view.itemId))}" />`;
  const lines = `<span data-says="evolving">What? ${escapeAttribute(view.fromName)} is evolving!</span><span data-says="evolved" hidden>${escapeAttribute(view.said)}</span>`;
  // All of it is the button: a tap anywhere is a press.
  return `<main class="stone-moment" data-evolve-moment><button class="stone-moment-press" data-moment-done><canvas data-stone-picture aria-hidden="true"></canvas>${pictures}${stone}<span class="px-window stone-moment-words px-name" aria-live="polite">${lines}</span></button></main>`;
}

/** The moment's body, for `pixelScreen`. `back` names where Carry on returns to. */
export function evolveMomentBody(view: EvolveMomentView, back: string): string {
  const stage = `<div class="evolve-moment" aria-hidden="true"><span class="evolve-moment-from">${pixelPortrait(view.fromDexId, view.fromName, view.shiny)}</span><span class="evolve-moment-to">${pixelPortrait(view.toDexId, view.toName, view.shiny)}</span></div>`;
  const words = `<p class="px-wrap evolve-moment-words"><strong class="px-name">${escapeAttribute(view.said)}</strong></p>`;
  const done = `<div class="px-grid-bar"><button class="px-window px-chip" data-moment-done data-help="${escapeAttribute(back)}">Carry on</button></div>`;
  // No note beside the heading: "ANY KEY CARRIES ON" said again what the keys
  // line under the screen and the CARRY ON button already say (the AI-stank
  // hunt, 8 Dec 2026).
  return `<main class="px-body teach-moment-layout" data-evolve-moment>${pixelWindow(`${stage}${words}${done}`, {
    className: 'teach-moment-window px-tone-primary',
    heading: 'Evolution',
  })}</main>`;
}
