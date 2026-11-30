// Vérifie que le prétraitement de l'app (src/ml/preprocess.ts) reproduit les images du dataset.
//
// Pour un échantillon de tracés Quick, Draw! dont on connaît l'image officielle 28×28 :
// 1. on les rastérise avec NOTRE code, pour plusieurs épaisseurs de trait ;
// 2. on compare pixel par pixel à l'image officielle (écart moyen, corrélation) ;
// 3. on fait prédire le modèle (TF.js, le même que dans l'app) sur nos images et sur les
//    images officielles, uniquement sur des dessins jamais vus à l'entraînement.
// Si l'accuracy sur nos images rejoint celle des images officielles, l'app « voit » les dessins
// comme le modèle les a appris.
//
// Prérequis : python ml/src/download_strokes.py ; npm run sync-model
// Usage : npm run check:preprocess [-- --configs 1.4:25,1.5:26]   (épaisseur:taille du dessin)
// Node ≥ 22.18 exécute ce fichier TypeScript directement (suppression des types à la volée).

import type { GraphModel } from '@tensorflow/tfjs-converter';
import * as tf from '@tensorflow/tfjs-core';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { DEFAULT_OPTIONS, preprocess } from '../src/ml/preprocess.ts';

import { APP_DIR, PIXELS, loadModel, loadSamples, selectWasmBackend } from './lib/quickdraw.ts';

const REPORT_PATH = join(APP_DIR, '..', 'ml', 'reports', 'preprocess_parity.json');
const BATCH_SIZE = 500;

function pixelAgreement(images: Float32Array[], references: Float32Array[]) {
  let absoluteError = 0;
  let correlation = 0;
  images.forEach((image, n) => {
    const reference = references[n];
    let meanA = 0;
    let meanB = 0;
    for (let p = 0; p < PIXELS; p++) {
      absoluteError += Math.abs(image[p] - reference[p]);
      meanA += image[p];
      meanB += reference[p];
    }
    meanA /= PIXELS;
    meanB /= PIXELS;
    let covariance = 0;
    let varianceA = 0;
    let varianceB = 0;
    for (let p = 0; p < PIXELS; p++) {
      covariance += (image[p] - meanA) * (reference[p] - meanB);
      varianceA += (image[p] - meanA) ** 2;
      varianceB += (reference[p] - meanB) ** 2;
    }
    correlation += covariance / Math.sqrt(varianceA * varianceB);
  });
  return { meanAbsoluteError: absoluteError / (images.length * PIXELS), correlation: correlation / images.length };
}

async function accuracy(model: GraphModel, images: Float32Array[], labels: number[]) {
  const best: number[][] = [];
  for (let start = 0; start < images.length; start += BATCH_SIZE) {
    const batch = images.slice(start, start + BATCH_SIZE);
    const flat = new Float32Array(batch.length * PIXELS);
    batch.forEach((image, n) => flat.set(image, n * PIXELS));
    const input = tf.tensor4d(flat, [batch.length, 28, 28, 1]);
    const probabilities = model.predict(input) as tf.Tensor2D;
    const { indices } = tf.topk(probabilities, 3);
    best.push(...((await indices.array()) as number[][]));
    tf.dispose([input, probabilities, indices]);
  }
  const top1 = best.filter((classes, n) => classes[0] === labels[n]).length / labels.length;
  const top3 = best.filter((classes, n) => classes.includes(labels[n])).length / labels.length;
  return { top1, top3 };
}

const percent = (value: number) => `${(value * 100).toFixed(2)} %`;

async function main() {
  // Réglages comparés, au format « épaisseur:taille du dessin ». Par défaut : des variantes qui
  // montrent l'effet de chaque paramètre, puis le réglage retenu dans DEFAULT_OPTIONS.
  const configsIndex = process.argv.indexOf('--configs');
  const configs = (
    configsIndex > 0
      ? process.argv[configsIndex + 1]
      : `1:26,2:26,3:26,1.4:26,1.4:24,${DEFAULT_OPTIONS.lineWidth}:${DEFAULT_OPTIONS.drawingSize}`
  )
    .split(',')
    .map((pair) => pair.split(':').map(Number))
    .map(([lineWidth, drawingSize]) => ({ lineWidth, drawingSize }));

  await selectWasmBackend();
  const model = await loadModel();
  const { classes, samples } = await loadSamples();
  const heldOut = samples.filter((sample) => sample.heldOut);
  const labels = heldOut.map((sample) => sample.label);
  console.log(
    `${samples.length} tracés, dont ${heldOut.length} jamais vus à l'entraînement (${classes.length} classes)`,
  );

  const official = await accuracy(
    model,
    heldOut.map((s) => s.reference),
    labels,
  );
  console.log(`Images officielles      : top-1 ${percent(official.top1)} | top-3 ${percent(official.top3)}`);

  const results = [];
  for (const { lineWidth, drawingSize } of configs) {
    const options = { ...DEFAULT_OPTIONS, lineWidth, drawingSize };
    const images = samples.map((sample) => preprocess(sample.strokes, options));
    const agreement = pixelAgreement(
      images,
      samples.map((s) => s.reference),
    );
    const ours = await accuracy(
      model,
      images.filter((_, n) => samples[n].heldOut),
      labels,
    );
    results.push({ lineWidth, drawingSize, ...agreement, ...ours });
    console.log(
      `Notre rendu, trait ${lineWidth.toFixed(1)} px, dessin ${drawingSize} px : ` +
        `écart moyen ${agreement.meanAbsoluteError.toFixed(4)} | ` +
        `corrélation ${agreement.correlation.toFixed(4)} | top-1 ${percent(ours.top1)} | top-3 ${percent(ours.top3)}`,
    );
  }

  const report = {
    samples: samples.length,
    heldOut: heldOut.length,
    retained: { lineWidth: DEFAULT_OPTIONS.lineWidth, drawingSize: DEFAULT_OPTIONS.drawingSize },
    official,
    results,
  };
  await writeFile(REPORT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf-8');
  console.log(`Rapport : ${REPORT_PATH}`);
}

await main();
