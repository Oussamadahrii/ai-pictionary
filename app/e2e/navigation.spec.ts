import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Navigation entre l'accueil et les activités : bouton « Accueil », confirmation avant de quitter
// une partie, fin de série dans « Apprends les mots ».

const homeButton = (page: Page) => page.getByRole('button', { name: 'Accueil', exact: true });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Coucou/ })).toBeVisible();
});

test("l'accueil résume la progression et y mène", async ({ page }) => {
  await expect(page.getByTestId('home-progress')).toContainText('record');

  await page.getByRole('link', { name: /Ma progression/ }).click();
  await expect(page.getByRole('heading', { name: 'Mes badges' })).toBeVisible();

  await homeButton(page).click();
  await expect(page.getByRole('heading', { name: /Coucou/ })).toBeVisible();
});

test('quitter une partie en cours demande confirmation et met le chrono en pause', async ({ page }) => {
  await page.getByRole('link', { name: /Devine mon dessin/ }).click();
  // Le bouton s'active une fois le modèle chargé.
  await page.getByRole('button', { name: /C'est parti/ }).click();
  await expect(page.getByTestId('time-left')).toBeVisible();

  await homeButton(page).click();
  const alert = page.getByRole('alertdialog');
  await expect(alert).toContainText('Tu veux arrêter la partie');
  const frozen = await page.getByTestId('time-left').textContent();
  await page.waitForTimeout(1_500);
  await expect(page.getByTestId('time-left')).toHaveText(frozen!);

  await alert.getByRole('button', { name: 'Je continue' }).click();
  await expect(alert).toBeHidden();
  await expect(page.getByTestId('time-left')).not.toHaveText(frozen!, { timeout: 3_000 });

  await homeButton(page).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Oui, arrêter' }).click();
  await expect(page.getByRole('heading', { name: /Coucou/ })).toBeVisible();
});

test('« Apprends les mots » se termine par un bilan après 5 mots', async ({ page }) => {
  await page.getByRole('link', { name: /Apprends les mots/ }).click();

  for (let word = 1; word <= 5; word++) {
    await expect(page.getByText(`Mot ${word} / 5`)).toBeVisible();
    await page.getByRole('button', { name: 'Passer ce mot' }).click();
  }

  await expect(page.getByTestId('practice-summary')).toContainText('On réessaie');
  await expect(page.getByRole('list', { name: 'Les mots de la série' }).getByRole('listitem')).toHaveCount(5);

  await page.getByRole('button', { name: 'Encore 5 mots' }).click();
  await expect(page.getByText('Mot 1 / 5')).toBeVisible();

  await homeButton(page).click();
  await expect(page.getByRole('heading', { name: /Coucou/ })).toBeVisible();
});
