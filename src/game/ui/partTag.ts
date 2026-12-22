/**
 * One part a deal or a build takes: its picture and how many, green when there
 * is enough, and when there is not what is spare against what it takes - "0 of
 * 3" - as a card on Brock's shelf says it. That chip is grey, and fills with
 * the green from its left as the parts come in (`partFill`): it was red, and a
 * new player's thank you for BROCK's crate was a wall of ten red boxes, in a
 * game where red is something wrong ("I thought I was getting a present. It's
 * a shopping list": a new phone player, 22 Dec 2026). A drawn cross before
 * the icon and "×3" after it read as a multiply twice (the cynic's row 22),
 * and the card on the right went on saying it that way under the cards that
 * had stopped (the first session's look, 9 Dec 2026). The words say short
 * without a colour, so no shape is needed beside them.
 */
export function partTag(icon: string, quantity: number, held: number): string {
  const short = held < quantity;
  return `<span class="part-tag${short ? ' is-short' : ''}"${partFill(quantity, held)}>${icon}<small>${short ? `${Math.max(0, held)} of ${quantity}` : `×${quantity}`}</small></span>`;
}

/** How far a chip short of its parts has filled with green, as its style: nothing for none of them, or for all. */
export function partFill(quantity: number, held: number): string {
  return held > 0 && held < quantity ? ` style="--have:${Math.round((held / quantity) * 100)}%"` : '';
}
