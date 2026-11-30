import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Le test le plus complet de l'app : une partie entière de « Devine mon dessin », gagnée.
//
// Pour chaque manche, le test lit le mot imposé, puis rejoue à la souris un vrai dessin
// Quick, Draw! de ce mot (e2e/fixtures/drawings.json, choisis par scripts/build-e2e-drawings.ts
// parmi des dessins jamais vus à l'entraînement). Toute la chaîne est donc vérifiée :
// Pointer Events → canvas → prétraitement → modèle TF.js → logique du jeu → écran de fin.
//
// Les dessins Quick, Draw! sont publiés par Google sous licence CC BY 4.0.

type Drawing = number[][][]; // un trait = [abscisses, ordonnées], coordonnées de 0 à 255

interface Label {
  id: string;
  fr: string;
  article: string;
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf-8')) as T;
const DRAWINGS = readJson<Record<string, Drawing>>('./fixtures/drawings.json');
const LABELS = readJson<Label[]>('../public/model/labels.json');
const ROUNDS = 6;
/** Part du canvas occupée par le dessin rejoué. */
const DRAWING_SCALE = 0.8;

/** « une chaise » → « chair ». */
function labelIdFor(word: string): string {
  const label = LABELS.find((candidate) => `${candidate.article} ${candidate.fr}` === word);
  if (!label) throw new Error(`Mot inconnu : « ${word} »`);
  return label.id;
}

/** Rejoue un dessin à la souris, centré dans le canvas. */
async function replay(page: Page, drawing: Drawing): Promise<void> {
  const box = await page.getByTestId('drawing-canvas').boundingBox();
  if (!box) throw new Error('Canvas introuvable');
  const scale = (Math.min(box.width, box.height) * DRAWING_SCALE) / 255;
  const left = box.x + (box.width - 255 * scale) / 2;
  const top = box.y + (box.height - 255 * scale) / 2;

  for (const [xs, ys] of drawing) {
    await page.mouse.move(left + xs[0] * scale, top + ys[0] * scale);
    await page.mouse.down();
    for (let i = 1; i < xs.length; i++) await page.mouse.move(left + xs[i] * scale, top + ys[i] * scale);
    await page.mouse.up();
  }
}

test('une partie entière est gagnée en rejouant de vrais dessins', async ({ page }) => {
  // 6 manches de 20 secondes au maximum, plus le chargement du modèle.
  test.setTimeout(180_000);

  await page.goto('/jeu');
  // Le bouton s'active une fois le modèle chargé.
  await page.getByRole('button', { name: /C'est parti/ }).click();

  for (let round = 1; round <= ROUNDS; round++) {
    await expect(page.getByText(`Manche ${round} / ${ROUNDS}`)).toBeVisible();
    const word = (await page.getByTestId('target-word').textContent())!.trim();
    await replay(page, DRAWINGS[labelIdFor(word)]);

    // Manche gagnée : l'IA félicite, et le bouton pour continuer apparaît.
    await expect(page.getByText(/^Bravo/)).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: round < ROUNDS ? 'Manche suivante' : 'Voir mes résultats' }).click();
  }

  await expect(page.getByTestId('final-score')).toBeVisible();
  const recap = page.getByRole('list', { name: 'Tes dessins' }).getByRole('listitem');
  await expect(recap).toHaveCount(ROUNDS);
  await expect(recap.filter({ hasText: '✅' })).toHaveCount(ROUNDS);
  const score = Number((await page.getByTestId('final-score').textContent())!.split('/')[0]);
  expect(score).toBeGreaterThan(0);

  // La partie est enregistrée dans la progression : le record apparaît sur l'accueil.
  await page.getByRole('button', { name: "Retour à l'accueil" }).click();
  await expect(page.getByTestId('home-progress')).toContainText(`${score} record`);
});
