/**
 * Ce que l'IA « croit voir » et ce qu'elle dit à voix haute. Fonctions pures, testées.
 */
import { capitalize, itIs, withArticle } from './labels';
import type { Label } from './labels';

export interface Guess {
  readonly label: Label;
  readonly probability: number;
}

/** Espace insécable, placée avant « ! » et « ? » comme le veut la typographie française. */
const NBSP = '\u00A0';

/** Seuils de confiance pour le ton de l'IA (même seuil « sûr » que la règle du jeu, Phase 5). */
export const SURE = 0.6;
export const HESITANT = 0.25;

/** Les `k` classes les plus probables, de la plus probable à la moins probable. */
export function topGuesses(probabilities: ArrayLike<number>, labels: readonly Label[], k = 3): Guess[] {
  return Array.from(probabilities, (probability, index) => ({ label: labels[index], probability }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, k);
}

/**
 * La phrase de l'IA, à partir de son top-3 actuel et de son avis précédent.
 *
 * - aucune idée : elle réfléchit ;
 * - elle hésite : elle propose ses deux meilleures idées ;
 * - elle est sûre : elle l'annonce, et se corrige si elle était sûre d'autre chose avant.
 */
export function aiSpeech(guesses: readonly Guess[], previous: Guess | null = null): string {
  const [best, second] = guesses;
  if (!best) return `Dessine quelque chose, je vais deviner${NBSP}!`;

  const name = withArticle(best.label);
  if (best.probability >= SURE) {
    const changedMind = previous !== null && previous.probability >= SURE && previous.label.id !== best.label.id;
    const sentence = itIs(best.label);
    return changedMind ? `Non, attends… ${sentence}${NBSP}!` : `Je sais${NBSP}! ${capitalize(sentence)}${NBSP}!`;
  }
  if (best.probability >= HESITANT) {
    return second
      ? `Je vois… ${name}${NBSP}? Ou peut-être ${withArticle(second.label)}${NBSP}?`
      : `Je vois… ${name}${NBSP}?`;
  }
  return 'Hmm… je réfléchis…';
}
