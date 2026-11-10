// Benchmark des modèles TF.js exportés, exécutés par le vrai moteur TensorFlow.js.
//
// Pour chaque variante (float32, float16, uint8) : taille, accuracy top-1/top-3, concordance du
// top-1 avec le modèle Keras d'origine, et latence d'une prédiction (batch de 1, comme dans le jeu).
//
// Prérequis : python ml/src/export.py (modèles + ml/data/benchmark/), puis npm install ici.
// Usage : npm run benchmark [-- --backend cpu]

import { readFile, readdir, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import * as tf from "@tensorflow/tfjs";
import { setWasmPaths } from "@tensorflow/tfjs-backend-wasm";

const ML_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const MODELS_DIR = join(ML_DIR, "models", "tfjs");
const DATA_DIR = join(ML_DIR, "data", "benchmark");
const REPORT_PATH = join(ML_DIR, "reports", "export_benchmark.json");
const VARIANTS = ["float32", "float16", "uint8"];
const BATCH_SIZE = 500;
const LATENCY_RUNS = 200;
const WARMUP_RUNS = 20;

/** IOHandler qui lit un graph model sur le disque (tf.loadGraphModel ne gère que des URL). */
function fileSystemHandler(modelDir) {
  return {
    async load() {
      const modelJson = JSON.parse(await readFile(join(modelDir, "model.json"), "utf-8"));
      const weightSpecs = [];
      const buffers = [];
      for (const group of modelJson.weightsManifest) {
        weightSpecs.push(...group.weights);
        for (const path of group.paths) buffers.push(await readFile(join(modelDir, path)));
      }
      const weightData = new Uint8Array(Buffer.concat(buffers)).buffer;
      return { ...modelJson, weightSpecs, weightData };
    },
  };
}

async function directorySize(dir) {
  const files = await readdir(dir);
  const sizes = await Promise.all(files.map(async (file) => (await stat(join(dir, file))).size));
  return sizes.reduce((total, size) => total + size, 0);
}

async function loadTestData() {
  const { count, size } = JSON.parse(await readFile(join(DATA_DIR, "meta.json"), "utf-8"));
  const read = async (name) => new Uint8Array(await readFile(join(DATA_DIR, name)));
  return {
    count,
    size,
    images: await read("images.bin"),
    labels: await read("labels.bin"),
    kerasTop1: await read("keras_top1.bin"),
  };
}

/** uint8 (N × 784) → float32 (N, 28, 28, 1) dans [0, 1] : la même mise à l'échelle qu'en Python. */
function toInput(images, start, end, size) {
  const pixels = images.subarray(start * size * size, end * size * size);
  return tf.tidy(() => tf.tensor4d(pixels, [end - start, size, size, 1], "int32").div(255));
}

async function evaluate(model, data) {
  let top1 = 0;
  let top3 = 0;
  let agreement = 0;
  for (let start = 0; start < data.count; start += BATCH_SIZE) {
    const end = Math.min(start + BATCH_SIZE, data.count);
    const input = toInput(data.images, start, end, data.size);
    const probabilities = model.predict(input);
    const { indices } = tf.topk(probabilities, 3);
    const best = await indices.array();
    tf.dispose([input, probabilities, indices]);

    best.forEach((classes, offset) => {
      const label = data.labels[start + offset];
      if (classes[0] === label) top1 += 1;
      if (classes.includes(label)) top3 += 1;
      if (classes[0] === data.kerasTop1[start + offset]) agreement += 1;
    });
  }
  return { top1: top1 / data.count, top3: top3 / data.count, agreement: agreement / data.count };
}

/** Latence d'une prédiction sur un seul dessin, comme pendant une partie. Médiane en ms. */
async function measureLatency(model, data) {
  const input = toInput(data.images, 0, 1, data.size);
  const timings = [];
  for (let run = 0; run < WARMUP_RUNS + LATENCY_RUNS; run += 1) {
    const begin = performance.now();
    const output = model.predict(input);
    await output.data(); // attend la fin réelle du calcul
    output.dispose();
    if (run >= WARMUP_RUNS) timings.push(performance.now() - begin);
  }
  input.dispose();
  timings.sort((a, b) => a - b);
  return timings[Math.floor(timings.length / 2)];
}

async function main() {
  const backendIndex = process.argv.indexOf("--backend");
  const backend = backendIndex > 0 ? process.argv[backendIndex + 1] : "wasm";
  if (backend === "wasm") {
    const wasmDir = dirname(createRequire(import.meta.url).resolve("@tensorflow/tfjs-backend-wasm"));
    setWasmPaths(pathToFileURL(wasmDir).href + "/");
  }
  await tf.setBackend(backend);
  await tf.ready();
  console.log(`TensorFlow.js ${tf.version.tfjs}, backend ${tf.getBackend()}`);

  const data = await loadTestData();
  const results = [];
  for (const variant of VARIANTS) {
    const dir = join(MODELS_DIR, variant);
    const model = await tf.loadGraphModel(fileSystemHandler(dir));
    const metrics = await evaluate(model, data);
    const latencyMs = await measureLatency(model, data);
    model.dispose();

    const result = { variant, sizeKb: Math.round((await directorySize(dir)) / 1024), ...metrics, latencyMs };
    results.push(result);
    console.log(
      `${variant.padStart(8)} : ${String(result.sizeKb).padStart(5)} Ko | ` +
        `top-1 ${(metrics.top1 * 100).toFixed(2)} % | top-3 ${(metrics.top3 * 100).toFixed(2)} % | ` +
        `concordance Keras ${(metrics.agreement * 100).toFixed(2)} % | ${latencyMs.toFixed(2)} ms`,
    );
  }

  const report = { tfjs: tf.version.tfjs, backend, samples: data.count, results };
  await writeFile(REPORT_PATH, JSON.stringify(report, null, 2) + "\n", "utf-8");
  console.log(`Rapport : ${REPORT_PATH}`);
}

await main();
