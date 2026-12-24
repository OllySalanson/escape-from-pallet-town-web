import type { Pixels } from '../look/composeLook';

/** Where on a figure's frame its left eye could be: under the hair, over the chin. The right one is as far the other side. */
const FACE = { left: 4, right: 6, top: 10, bottom: 19 } as const;
/** An eye is ink, and the shade under it: FireRed's own faces have both. */
const DARK = 95;
const LIGHT = 140;

/**
 * The first frame of a figure's sheet - it, facing down - with its eyes shut:
 * whatever they wear and whoever they are drawn as, an eye is a dark pixel with
 * skin on both sides of it and under it, and another across the nose from it. All
 * but the bottom of each is made skin, and the bottom is a lash two pixels wide.
 * Eyes that are a lash already, or behind dark glasses, are left as they are.
 */
export function eyesShut(sheet: Pixels, width: number, height: number): Uint8ClampedArray {
  const face = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    face.set(sheet.data.subarray(y * sheet.width * 4, (y * sheet.width + width) * 4), y * width * 4);
  }
  const at = (x: number, y: number): number => (y * width + x) * 4;
  const light = (x: number, y: number): number => {
    const from = at(x, y);
    return face[from + 3] < 128 ? -1 : (face[from] * 3 + face[from + 1] * 6 + face[from + 2]) / 10;
  };
  const isDark = (x: number, y: number): boolean => light(x, y) >= 0 && light(x, y) < DARK;
  const isBetweenSkin = (x: number, y: number): boolean => isDark(x, y) && light(x - 1, y) > LIGHT && light(x + 1, y) > LIGHT;
  const across = (x: number): number => width - 1 - x;
  const isBoth = (is: (x: number, y: number) => boolean, x: number, y: number): boolean => is(x, y) && is(across(x), y);
  const shut = face.slice();
  for (let y = FACE.bottom; y >= FACE.top; y -= 1) {
    for (let x = FACE.left; x <= FACE.right; x += 1) {
      if (!isBoth(isBetweenSkin, x, y) || !isBoth((each, row) => light(each, row + 1) > LIGHT, x, y)) {
        continue;
      }
      let top = y;
      while (top - 1 > y - 3 && isBoth(isBetweenSkin, x, top - 1)) {
        top -= 1;
      }
      for (const [eye, outside] of [
        [x, x - 1],
        [across(x), across(x) + 1],
      ] as const) {
        for (let row = top; row < y; row += 1) {
          shut.set(face.subarray(at(outside, row), at(outside, row) + 4), at(eye, row));
        }
        const ink = at(eye, top);
        shut.set(face.subarray(ink, ink + 4), at(eye, y));
        shut.set(face.subarray(ink, ink + 4), at(outside, y));
      }
      return shut;
    }
  }
  return shut;
}

/** The same pixels less any that can be seen through: on a figure's sheet that is the shadow at its feet, and nobody falling has one. */
export function withoutShadow(pixels: Pixels['data']): Uint8ClampedArray {
  const lit = new Uint8ClampedArray(pixels);
  for (let alpha = 3; alpha < lit.length; alpha += 4) {
    if (lit[alpha] < 255) {
      lit.fill(0, alpha - 3, alpha + 1);
    }
  }
  return lit;
}
