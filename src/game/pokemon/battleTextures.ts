import { evolutionFamily } from './evolution';
import { pokemonSpritePath, pokemonTextureKey } from './pokemonSprites';
import { shinyTexturesFor } from './shiny';

/**
 * Every battle picture a fight with these Pokemon on the field could draw:
 * both sides of each one's whole evolution line in its own colours, and in its
 * shiny ones where it is shiny (`shinyTexturesFor`). A Pokemon can evolve in
 * the middle of a fight, so its whole line is asked for.
 *
 * The ordinary pictures are all fetched as the game boots, and almost always
 * all arrive, so asking for them costs nothing (`fetchTextures` skips any
 * there already). But one that failed - a dropped request on a poor line, all
 * three of Phaser's tries at it - was missing for the rest of the session, and
 * every fight with that species drew Phaser's missing-texture square, a black
 * box with a green line across it, where the Pokemon stands (the captain's
 * LORELEI fight, 1 Dec 2026: her SHELLDER). Asked for again by the fight that
 * needs it, it arrives a moment into the fight and is drawn then.
 */
export function battleTexturesFor(
  pokemon: readonly { readonly shiny: boolean; readonly base: { readonly id: string } }[],
): readonly { readonly key: string; readonly path: string }[] {
  const dexIds = new Set(pokemon.flatMap((member) => evolutionFamily(member.base.id).map((species) => species.dexId)));
  const ordinary = [...dexIds].flatMap((dexId) =>
    (['front', 'back'] as const).map((side) => ({
      key: pokemonTextureKey(side, dexId),
      path: pokemonSpritePath(side, dexId),
    })),
  );
  return [...ordinary, ...shinyTexturesFor(pokemon)];
}
