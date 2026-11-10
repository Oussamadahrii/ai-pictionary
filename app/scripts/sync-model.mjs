// Copie le modèle retenu (uint8) et labels.json depuis ml/models/tfjs/ vers public/model/.
// ml/ reste la source de vérité ; un test Vitest vérifie que les deux copies sont identiques.
// Usage : npm run sync-model

import { copyFile, mkdir, readdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIR = join(APP_DIR, '..', 'ml', 'models', 'tfjs');
const TARGET_DIR = join(APP_DIR, 'public', 'model');
const VARIANT = 'uint8';

await rm(TARGET_DIR, { recursive: true, force: true });
await mkdir(TARGET_DIR, { recursive: true });
for (const file of await readdir(join(SOURCE_DIR, VARIANT))) {
  await copyFile(join(SOURCE_DIR, VARIANT, file), join(TARGET_DIR, file));
}
await copyFile(join(SOURCE_DIR, 'labels.json'), join(TARGET_DIR, 'labels.json'));
console.log(`Modèle ${VARIANT} copié dans ${TARGET_DIR}`);
