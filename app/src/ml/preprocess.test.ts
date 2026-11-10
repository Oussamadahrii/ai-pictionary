import { describe, expect, it } from 'vitest';

import { DEFAULT_OPTIONS, boundingBox, fitStrokes, preprocess, rasterize } from './preprocess';
import type { Stroke } from './preprocess';

const SIZE = DEFAULT_OPTIONS.size;
const stroke = (...points: [number, number][]): Stroke => points.map(([x, y]) => ({ x, y }));

/** Un « carré avec une diagonale », volontairement non symétrique. */
const DRAWING: Stroke[] = [stroke([10, 10], [110, 10], [110, 60], [10, 60], [10, 10]), stroke([10, 10], [110, 60])];

/** Boîte englobante des pixels allumés de l'image. */
function inkBox(image: Float32Array, threshold = 0) {
  let top = SIZE;
  let bottom = -1;
  let left = SIZE;
  let right = -1;
  image.forEach((value, index) => {
    if (value <= threshold) return;
    const x = index % SIZE;
    const y = Math.floor(index / SIZE);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    left = Math.min(left, x);
    right = Math.max(right, x);
  });
  return { top, bottom, left, right, width: right - left + 1, height: bottom - top + 1 };
}

describe('boundingBox', () => {
  it('englobe les points de tous les traits', () => {
    expect(boundingBox([stroke([5, 8], [2, 20]), stroke([9, -1])])).toEqual({ minX: 2, minY: -1, maxX: 9, maxY: 20 });
  });

  it('renvoie null pour un dessin vide', () => {
    expect(boundingBox([])).toBeNull();
    expect(boundingBox([[]])).toBeNull();
  });
});

describe('fitStrokes', () => {
  it('met le plus grand côté à la taille du dessin moins le trait, en gardant le ratio', () => {
    const box = boundingBox(fitStrokes(DRAWING));

    expect(box).not.toBeNull();
    const { minX, minY, maxX, maxY } = box!;
    expect(maxX - minX).toBeCloseTo(DEFAULT_OPTIONS.drawingSize - DEFAULT_OPTIONS.lineWidth);
    expect((maxY - minY) / (maxX - minX)).toBeCloseTo(50 / 100);
  });

  it('centre le dessin sur sa boîte englobante', () => {
    const { minX, minY, maxX, maxY } = boundingBox(fitStrokes(DRAWING))!;

    expect((minX + maxX) / 2).toBeCloseTo(SIZE / 2);
    expect((minY + maxY) / 2).toBeCloseTo(SIZE / 2);
  });

  it('place un simple point au centre', () => {
    expect(fitStrokes([stroke([300, 40])])).toEqual([stroke([SIZE / 2, SIZE / 2])]);
  });
});

describe('preprocess', () => {
  it('renvoie une image 28×28 noire pour un dessin vide', () => {
    const image = preprocess([]);

    expect(image).toHaveLength(SIZE * SIZE);
    expect(image.every((value) => value === 0)).toBe(true);
  });

  it('produit des valeurs dans [0, 1], avec un trait blanc sur fond noir', () => {
    const image = preprocess(DRAWING);

    expect(Math.min(...image)).toBe(0);
    expect(Math.max(...image)).toBeLessThanOrEqual(1);
    expect(Math.max(...image)).toBeGreaterThan(0.9);
    expect(image[0]).toBe(0); // coin du fond
  });

  it('ne binarise pas : les bords du trait ont des valeurs intermédiaires', () => {
    const image = preprocess(DRAWING);

    expect(image.some((value) => value > 0.05 && value < 0.95)).toBe(true);
  });

  it('respecte le format mesuré sur le dataset : encre sur 26 px de large et centrée', () => {
    const box = inkBox(preprocess(DRAWING));

    expect(box.width).toBe(26);
    expect((box.left + box.right) / 2).toBeCloseTo(13.5);
    expect((box.top + box.bottom) / 2).toBeCloseTo(13.5);
  });

  it("ne dépend ni de la position ni de l'échelle du dessin sur l'écran", () => {
    const moved = DRAWING.map((s) => s.map(({ x, y }) => ({ x: 500 + x * 7, y: 90 + y * 7 })));

    const reference = preprocess(DRAWING);
    preprocess(moved).forEach((value, index) => expect(value).toBeCloseTo(reference[index], 5));
  });

  it('dessine un point isolé (un simple clic)', () => {
    const image = preprocess([stroke([42, 42])]);

    expect(image[14 * SIZE + 14]).toBeGreaterThan(0);
    expect(image[0]).toBe(0);
  });
});

describe('rasterize', () => {
  it('couvre totalement les pixels au cœur du trait et pas ceux du fond', () => {
    const options = { ...DEFAULT_OPTIONS, lineWidth: 2 };
    const image = rasterize([stroke([4, 14], [24, 14])], options);

    expect(image[13 * SIZE + 14]).toBe(1);
    expect(image[14 * SIZE + 14]).toBe(1);
    expect(image[10 * SIZE + 14]).toBe(0);
  });
});
