/**
 * THE BOLTHOLE and the player's name.
 *
 * A name is one each in all of Pallet Town (`names/`), kept on the device
 * (`console/playerName.ts`), and put up a letter at a time on the plate over
 * the house's own front door, as the key first turns in it or on any day after
 * (`base/namePlate.ts`, `BaseScene.askOnThePlate`). Nobody has to: it is asked
 * once, LATER is one press, and nobody has to walk in first to give it one (the
 * captain, 21 Nov 2026). Until then the plate is bare and the house is THE
 * BOLTHOLE, which is what the harbour's board, its notices and THE GREAT
 * LIBRARY call it.
 */

/** What the house is called before anybody has a name, and what everything else in the harbour calls it. */
export const HOUSE_NAME = 'THE BOLTHOLE';

/** The name over the house's door: the player's own, once they have one. */
export function houseTitle(ownerName: string | null): string {
  return ownerName ? `${ownerName}’S BOLTHOLE` : HOUSE_NAME;
}
