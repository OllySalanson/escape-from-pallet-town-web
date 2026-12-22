import { BOUTIQUE_NAME } from '../look/wearables';

/**
 * Today's notice on THE HARBOUR's board (`baseMap.ts`'s `NOTICE_BOARD`): one
 * line pinned under the board's own words, a different one each day by the
 * player's clock, so the board is worth a look every time a raid comes home.
 *
 * Every notice is something true about the game that nobody else in the
 * harbour says out loud - the things a player finds out by accident, or never
 * does. Nothing is stored: the day picks the notice.
 */
export const HARBOUR_NOTICES: readonly string[] = [
  'The ANGLER lends his rod. The good ones bite off the end of the long pier.',
  'The S.S. ANNE\'s captain lends his spyglass on the long pier. Go after dark.',
  'After nine at night, the wild Pokémon are not the ones you met by day.',
  'The DAY-CARE MAN raises one Pokémon while you raid. No fee.',
  'NURSE JOY heals for free. Only a faint costs you time on your next raid.',
  'Lose a raid and you lose what you took into it. Never your partner.',
  'BILL trades rods, HMs and stones for what you bring home. Never for money.',
  'The telly in THE BOLTHOLE says which rival is hunting tonight.',
  'Read the town map at HARBOUR SQUARE for where everything is.',
  'OAK has a present for every Pokédex milestone. The first is at 10 kinds.',
  'Hold LOOK (L) to read the name of everything in view.',
  'Two telescopes on THE RAID ARENA\'s rail: all of GREYSTONE VALE, in one look.',
  'Somebody else walking the harbour? Face them and press SPACE to wave.',
  'Everything BROCK builds for you stands in the harbour. Go and look.',
  `${BOUTIQUE_NAME} on THE DOCKS dresses you. Trying a look on is free.`,
  'Legendary and shiny colours are never for sale. They turn up on raids.',
  'YOUR WARDROBE is the drawers upstairs in THE BOLTHOLE.',
];

/** The notice pinned up on `now`'s day, by the player's own clock. */
export function noticeFor(now: Date): string {
  const day = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / (24 * 60 * 60 * 1000),
  );
  return HARBOUR_NOTICES[((day % HARBOUR_NOTICES.length) + HARBOUR_NOTICES.length) % HARBOUR_NOTICES.length];
}
