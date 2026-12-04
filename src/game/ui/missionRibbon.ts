import type { MissionTitle } from '../base/bankMissions';

/**
 * Oak's red ribbon: what a mission's name is written on, wherever a mission
 * appears, and nothing else is (the captain, 4 Dec 2026: "I really like Oak's
 * Red Ribbon"). A job on the cork board is plain paper and a favour is blue
 * paper; a mission is a crimson banner with forked tails and a gold trim, so
 * it is never mistaken for either.
 *
 * Two sizes, one look. The full ribbon carries MISSION 1 in gold over the
 * name, for a thing that stands on its own (a cork board slip, the result
 * screen's row). The compact one is a line high, the number in a gold coin
 * before the name, for a row in a list. Both are drawn in game pixels
 * (`--u`), and their tails, coin and the board's wax seal are pixel pictures
 * from `scripts/draw-mission-ribbon.mjs`. Oak's wireless paints the same
 * ribbon on its canvas (`missionRibbonArt.ts`).
 */
export function missionRibbonMarkup(mission: MissionTitle, size: 'full' | 'compact' = 'compact'): string {
  const tails = '<i class="mission-ribbon-tail" aria-hidden="true"></i><i class="mission-ribbon-tail is-right" aria-hidden="true"></i>';
  const name = `<b class="mission-ribbon-name">${escapeText(mission.title)}</b>`;
  const body =
    size === 'full'
      ? `<small class="mission-ribbon-number">MISSION ${mission.number}</small>${name}`
      : `<span class="mission-ribbon-coin" aria-hidden="true">${mission.number}</span><span class="visually-hidden">Mission ${mission.number}: </span>${name}`;
  return `<span class="mission-ribbon${size === 'full' ? ' is-full' : ''}">${tails}<span class="mission-ribbon-body">${body}</span></span>`;
}

function escapeText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
