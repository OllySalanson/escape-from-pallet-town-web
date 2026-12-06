/**
 * What POKéMON JUMP's clearing draws over what, back to front. The score plate
 * and the keys line stand over the whole field: put in the backdrop's own
 * container, they were drawn under the vine, which swung through SCORE and
 * JUMPS at the top of every turn (the phone hunt, 6 Dec 2026).
 */
export const JUMP_LAYERS = {
  backdrop: 0,
  venusaur: 1,
  vine: 2,
  jumpers: 3,
  ghosts: 3.2,
  lip: 3.5,
  vineFront: 4,
  plate: 10,
  plateWords: 11,
  callout: 20,
} as const;
