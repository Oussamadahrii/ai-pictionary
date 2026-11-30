// Outils communs aux scripts Node : chargement du modèle TF.js depuis le disque et des tracés
// Quick, Draw! téléchargés par ml/src/download_strokes.py.

import '@tensorflow/tfjs-backend-cpu';
import { setWasmPaths } from '@tensorflow/tfjs-backend-wasm';
import { loadGraphModel } from '@tensorflow/tfjs-converter';
import type { GraphModel } from '@tensorflow/tfjs-converter';
import * as tf from '@tensorflow/tfjs-core';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import type { Stroke } from '../../src/ml/preprocess.ts';

export const APP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const STROKES_DIR = join(APP_DIR, '..', 'ml', 'data', 'strokes');
export const MODEL_DIR = join(APP_DIR, 'public', 'model');
export const PIXELS = 28 * 28;
const TRAIN = 0;
const VAL = 1;

/** Backend WASM : bien plus rapide que le backend CPU en JavaScript pur. */
export async function selectWasmBackend(): Promise<void> {
  const wasmDir = dirname(createRequire(import.meta.url).resolve('@tensorflow/tfjs-backend-wasm'));
  setWasmPaths(pathToFileURL(wasmDir).href + '/');
  await tf.setBackend('wasm');
}

interface Meta {
  classes: string[];
  per_class: number;
}

export interface Sample {
  label: number;
  strokes: Stroke[];
  reference: Float32Array;
  heldOut: boolean;
}

/** Charge le graph model depuis le disque (tf.loadGraphModel n'accepte sinon que des URL). */
export async function loadModel(): Promise<GraphModel> {
  const modelJson = JSON.parse(await readFile(join(MODEL_DIR, 'model.json'), 'utf-8'));
  const weightSpecs = [];
  const buffers = [];
  for (const group of modelJson.weightsManifest) {
    weightSpecs.push(...group.weights);
    for (const path of group.paths) buffers.push(await readFile(join(MODEL_DIR, path)));
  }
  const weightData = new Uint8Array(Buffer.concat(buffers)).buffer;
  return loadGraphModel({ load: async () => ({ ...modelJson, weightSpecs, weightData }) });
}

export async function loadSamples(): Promise<{ classes: string[]; samples: Sample[] }> {
  const meta: Meta = JSON.parse(await readFile(join(STROKES_DIR, 'meta.json'), 'utf-8'));
  const references = new Uint8Array(await readFile(join(STROKES_DIR, 'references.bin')));
  const splits = new Uint8Array(await readFile(join(STROKES_DIR, 'splits.bin')));
  const samples: Sample[] = [];
  for (const [label, name] of meta.classes.entries()) {
    const lines = (await readFile(join(STROKES_DIR, `${name}.ndjson`), 'utf-8')).trim().split('\n');
    lines.slice(0, meta.per_class).forEach((line, index) => {
      const drawing: number[][][] = JSON.parse(line).drawing;
      const position = label * meta.per_class + index;
      const reference = new Float32Array(PIXELS);
      for (let p = 0; p < PIXELS; p++) reference[p] = references[position * PIXELS + p] / 255;
      samples.push({
        label,
        strokes: drawing.map(([xs, ys]) => xs.map((x, i) => ({ x, y: ys[i] }))),
        reference,
        heldOut: splits[position] !== TRAIN && splits[position] !== VAL,
      });
    });
  }
  return { classes: meta.classes, samples };
}
