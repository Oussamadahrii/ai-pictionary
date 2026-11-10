/**
 * Tirage des mots. Le générateur aléatoire est passé en paramètre : en production
 * Math.random, dans les tests une suite fixe, pour des résultats reproductibles.
 */

export type Random = () => number;

/** Mélange de Fisher-Yates : chaque ordre a la même probabilité. Ne modifie pas l'entrée. */
export function shuffle<T>(items: readonly T[], random: Random = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** `count` éléments distincts tirés au hasard. */
export function pickDistinct<T>(items: readonly T[], count: number, random: Random = Math.random): T[] {
  if (count > items.length) throw new Error(`Impossible de tirer ${count} éléments parmi ${items.length}`);
  return shuffle(items, random).slice(0, count);
}

/**
 * Un élément au hasard, en évitant `exclude` (le mot précédent, les mots déjà appris…) tant
 * qu'il reste autre chose à proposer.
 */
export function pickOne<T>(items: readonly T[], exclude: (item: T) => boolean, random: Random = Math.random): T {
  if (items.length === 0) throw new Error('Aucun élément à tirer');
  const preferred = items.filter((item) => !exclude(item));
  const pool = preferred.length > 0 ? preferred : items;
  return pool[Math.floor(random() * pool.length)];
}
