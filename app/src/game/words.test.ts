import { describe, expect, it } from 'vitest';

import { pickDistinct, pickOne, shuffle } from './words';

/** Générateur déterministe : renvoie les valeurs données, en boucle. */
const sequence =
  (...values: number[]) =>
  () => {
    const value = values.shift()!;
    values.push(value);
    return value;
  };

describe('shuffle', () => {
  it("garde les mêmes éléments sans modifier l'entrée", () => {
    const items = [1, 2, 3, 4, 5];

    const result = shuffle(items, sequence(0.3, 0.9, 0.1));

    expect([...result].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5]);
  });

  it('est reproductible avec le même générateur', () => {
    expect(shuffle([1, 2, 3, 4, 5], sequence(0.5, 0.2))).toEqual(shuffle([1, 2, 3, 4, 5], sequence(0.5, 0.2)));
  });

  it('produit tous les ordres possibles', () => {
    const orders = new Set<string>();
    for (let i = 0; i < 300; i++) orders.add(shuffle(['a', 'b', 'c']).join(''));

    expect(orders.size).toBe(6);
  });
});

describe('pickDistinct', () => {
  it('tire des éléments tous différents', () => {
    const picked = pickDistinct([...'abcdefghij'], 6);

    expect(new Set(picked).size).toBe(6);
  });

  it("refuse d'en tirer plus qu'il n'y en a", () => {
    expect(() => pickDistinct([1, 2], 3)).toThrow();
  });
});

describe('pickOne', () => {
  it('évite les éléments exclus', () => {
    for (let i = 0; i < 50; i++) expect(pickOne([1, 2, 3], (n) => n !== 2)).toBe(2);
  });

  it('se rabat sur tous les éléments quand tout est exclu', () => {
    expect([1, 2, 3]).toContain(pickOne([1, 2, 3], () => true));
  });

  it('refuse une liste vide', () => {
    expect(() => pickOne([], () => false)).toThrow();
  });
});
