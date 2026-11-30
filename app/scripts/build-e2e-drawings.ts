// Choisit, pour chacun des 50 mots, un vrai dessin Quick, Draw! que le test E2E rejouera à la souris.
//
// Critères, pour un test fiable en CI :
// - dessin jamais vu à l'entraînement (ni train ni validation) ;
// - reconnu par le modèle de l'app, via NOTRE prétraitement, avec au moins 90 % de confiance.
//
// Les dessins Quick, Draw! sont publiés par Google sous licence CC BY 4.0.
// Prérequis : python ml/src/download_strokes.py ; npm run sync-model
// Usage : npm run build:e2e-drawings  → écrit e2e/fixtures/drawings.json

import * as tf from '@tensorflow/tfjs-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { preprocess } from '../src/ml/preprocess.ts';

import { APP_DIR, PIXELS, loadModel, loadSamples, selectWasmBackend } from './lib/quickdraw.ts';

const OUTPUT = join(APP_DIR, 'e2e', 'fixtures', 'drawings.json');
const MIN_CONFIDENCE = 0.9;

await selectWasmBackend();
const model = await loadModel();
const { classes, samples } = await loadSamples();

const drawings: Record<string, number[][][]> = {};
for (const [label, id] of classes.entries()) {
  const candidates = samples.filter((sample) => sample.label === label && sample.heldOut);
  const images = new Float32Array(candidates.length * PIXELS);
  candidates.forEach((sample, n) => images.set(preprocess(sample.strokes), n * PIXELS));
  const probabilities = tf.tidy(() =>
    (model.predict(tf.tensor4d(images, [candidates.length, 28, 28, 1])) as tf.Tensor2D).arraySync(),
  );
  const chosen = candidates.find((_, n) => {
    const row = probabilities[n];
    return row.indexOf(Math.max(...row)) === label && row[label] >= MIN_CONFIDENCE;
  });
  if (!chosen) throw new Error(`Aucun dessin assez net pour « ${id} »`);
  // Format compact : un trait = [abscisses, ordonnées], comme dans les fichiers Quick, Draw!.
  drawings[id] = chosen.strokes.map((stroke) => [stroke.map((p) => p.x), stroke.map((p) => p.y)]);
}

await mkdir(join(APP_DIR, 'e2e', 'fixtures'), { recursive: true });
await writeFile(OUTPUT, JSON.stringify(drawings) + '\n', 'utf-8');
console.log(`${Object.keys(drawings).length} dessins écrits dans ${OUTPUT}`);
