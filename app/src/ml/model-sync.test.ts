import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Le modèle de l'app est une copie de ml/models/tfjs/ (npm run sync-model).
// Ce test échoue si on réexporte le modèle sans recopier, ou si on modifie la copie à la main.
const ML_EXPORT = join(import.meta.dirname, '..', '..', '..', 'ml', 'models', 'tfjs');
const APP_MODEL = join(import.meta.dirname, '..', '..', 'public', 'model');

describe("modèle embarqué dans l'app", () => {
  it.each(readdirSync(join(ML_EXPORT, 'uint8')))('%s est identique à ml/models/tfjs/uint8', (file) => {
    expect(readFileSync(join(APP_MODEL, file)).equals(readFileSync(join(ML_EXPORT, 'uint8', file)))).toBe(true);
  });

  it('labels.json est identique à ml/models/tfjs/labels.json', () => {
    expect(readFileSync(join(APP_MODEL, 'labels.json')).equals(readFileSync(join(ML_EXPORT, 'labels.json')))).toBe(
      true,
    );
  });
});
