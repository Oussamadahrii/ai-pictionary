/**
 * Chargement du modèle TF.js et prédiction. Seul fichier de l'app qui dépend de TensorFlow.js.
 */
import '@tensorflow/tfjs-backend-cpu';
import '@tensorflow/tfjs-backend-webgl';
import { loadGraphModel } from '@tensorflow/tfjs-converter';
import * as tf from '@tensorflow/tfjs-core';

import { parseLabels } from './labels';
import type { Label } from './labels';

export interface Classifier {
  readonly labels: readonly Label[];
  /** Backend utilisé : « webgl » (GPU) en temps normal, « cpu » en secours. */
  readonly backend: string;
  /** Probabilités des 50 classes pour une image 28×28 issue de preprocess(). */
  predict(image: Float32Array): Promise<Float32Array>;
}

const IMAGE_SHAPE: [number, number, number, number] = [1, 28, 28, 1];

/** WebGL (calcul sur le GPU) si le navigateur le permet, sinon le CPU, plus lent mais universel. */
async function selectBackend(): Promise<string> {
  for (const backend of ['webgl', 'cpu']) {
    try {
      if (await tf.setBackend(backend)) {
        await tf.ready();
        return backend;
      }
    } catch {
      // Backend indisponible sur cet appareil : on essaie le suivant.
    }
  }
  throw new Error('Aucun backend TensorFlow.js disponible');
}

export async function loadClassifier(baseUrl = `${import.meta.env.BASE_URL}model/`): Promise<Classifier> {
  const backend = await selectBackend();
  const [model, labelsResponse] = await Promise.all([
    loadGraphModel(`${baseUrl}model.json`),
    fetch(`${baseUrl}labels.json`),
  ]);
  if (!labelsResponse.ok) throw new Error(`labels.json introuvable (${labelsResponse.status})`);
  const labels = parseLabels(await labelsResponse.json());

  const predict = async (image: Float32Array): Promise<Float32Array> => {
    // tf.tidy() libère tous les tenseurs intermédiaires créés dans la fonction : en WebGL, ils
    // vivent dans la mémoire du GPU, que le ramasse-miettes de JavaScript ne libère pas.
    // tidy() n'accepte pas de fonction asynchrone : on garde la sortie, on lit ses valeurs, puis
    // on la libère explicitement.
    const output = tf.tidy(() => model.predict(tf.tensor4d(image, IMAGE_SHAPE)) as tf.Tensor);
    try {
      return (await output.data()) as Float32Array;
    } finally {
      output.dispose();
    }
  };

  // Première prédiction « à vide » : WebGL compile ses shaders à ce moment-là. Sans elle, la
  // première vraie prédiction de l'enfant prendrait plusieurs centaines de millisecondes.
  await predict(new Float32Array(28 * 28));

  return { labels, backend, predict };
}

let shared: Promise<Classifier> | null = null;

/** Charge le modèle une seule fois pour toute l'app, même si plusieurs écrans le demandent. */
export function getClassifier(): Promise<Classifier> {
  shared ??= loadClassifier().catch((error: unknown) => {
    shared = null; // permet de réessayer plus tard (réseau revenu…)
    throw error;
  });
  return shared;
}
