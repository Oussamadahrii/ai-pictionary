import type { Classifier } from './classifier';

let shared: Promise<Classifier> | null = null;

/**
 * Charge le modèle une seule fois pour toute l'app, même si plusieurs écrans le demandent.
 *
 * import() dynamique : Vite place TensorFlow.js (environ 1 Mo) dans un fichier séparé, téléchargé
 * seulement à l'ouverture d'un écran de dessin. L'accueil s'affiche donc bien plus vite.
 */
export function getClassifier(): Promise<Classifier> {
  shared ??= import('./classifier')
    .then(({ loadClassifier }) => loadClassifier())
    .catch((error: unknown) => {
      shared = null; // permet de réessayer plus tard (réseau revenu…)
      throw error;
    });
  return shared;
}
