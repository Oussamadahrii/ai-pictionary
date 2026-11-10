import { expect, test } from '@playwright/test';

// Test de fumée : la page d'accueil s'affiche et mène au dessin libre.
// Le test E2E complet (dessiner sur le canvas, déroulé d'une partie) arrive en Phase 6.
test("l'accueil mène au dessin libre", async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Coucou/ })).toBeVisible();

  await page.getByRole('link', { name: /Dessin libre/ }).click();
  await expect(page.getByTestId('drawing-canvas')).toBeVisible();
});
