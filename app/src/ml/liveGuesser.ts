/**
 * L'IA qui devine en direct, indépendamment de React : prétraite les traits, interroge le modèle
 * au plus toutes les `interval` ms et publie le top-3 et la phrase de l'IA.
 */
import { throttle } from '../utils/throttle';

import { aiSpeech, topGuesses } from './guesses';
import type { Guess } from './guesses';
import type { Label } from './labels';
import { preprocess } from './preprocess';
import type { Stroke } from './preprocess';

/** Ce dont on a besoin du modèle : ses labels et une prédiction asynchrone. */
export interface Predictor {
  readonly labels: readonly Label[];
  predict(image: Float32Array): Promise<Float32Array>;
}

export interface LiveGuesses {
  readonly guesses: readonly Guess[];
  readonly speech: string;
}

export const NO_GUESS: LiveGuesses = { guesses: [], speech: aiSpeech([]) };

/** Intervalle minimal entre deux prédictions pendant le dessin. */
export const PREDICTION_INTERVAL_MS = 300;

export interface LiveGuesser {
  /** À appeler à chaque changement du dessin. Un dessin vide remet l'IA à zéro. */
  update(strokes: readonly Stroke[]): void;
  /** Arrête tout (au démontage de l'écran) : plus aucune publication ensuite. */
  dispose(): void;
}

export function createLiveGuesser(
  predictor: Predictor,
  publish: (guesses: LiveGuesses) => void,
  interval = PREDICTION_INTERVAL_MS,
): LiveGuesser {
  // Numéro de la dernière prédiction lancée : une réponse plus ancienne, arrivée en retard, est
  // ignorée (sinon l'IA pourrait commenter un dessin déjà effacé).
  let latest = 0;
  let previousBest: Guess | null = null;

  const predict = throttle((strokes: readonly Stroke[]) => {
    const id = ++latest;
    void predictor.predict(preprocess(strokes)).then((probabilities) => {
      if (id !== latest) return;
      const guesses = topGuesses(probabilities, predictor.labels);
      publish({ guesses, speech: aiSpeech(guesses, previousBest) });
      previousBest = guesses[0] ?? null;
    });
  }, interval);

  const reset = () => {
    predict.cancel();
    latest++;
    previousBest = null;
  };

  return {
    update(strokes) {
      if (strokes.length > 0) {
        predict(strokes);
        return;
      }
      // Dessin effacé : l'IA oublie tout, sinon son ancienne réponse réapparaîtrait au trait suivant.
      reset();
      publish(NO_GUESS);
    },
    dispose: reset,
  };
}
