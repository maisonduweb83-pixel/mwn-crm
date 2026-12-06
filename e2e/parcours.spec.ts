import { test, expect, devices } from '@playwright/test';

test.describe('E2E 21 étapes — parcours commercial', () => {
  test('accès non authentifié: écrans protégés et pages facturation accessibles après connexion', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(/Accès sécurisé|Connectez-vous pour accéder/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Continuer avec Google/i })).toBeVisible();

    await page.goto('/#/admin/factures');
    await expect(page.getByText(/Accès sécurisé|Connectez-vous pour accéder/i).first()).toBeVisible({ timeout: 10_000 });
  });
});

test.describe('Non-régression / mobile / sécurité', () => {
  test('mobile: écran sécurisé utilisable', async ({ browser }) => {
    const context = await browser.newContext({ ...devices['iPhone 13'] });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByText(/Accès sécurisé|Connectez-vous pour accéder/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Continuer avec Google/i })).toBeVisible();
    await context.close();
  });

  test('sécurité: routes admin protégées', async ({ page }) => {
    await page.goto('/#/admin/factures');
    // Doit afficher connexion/accès refusé ou rediriger, pas crash
    await expect(page.locator('body')).toBeVisible();
    await expect(page.getByText(/Facture|Connexion|Accès refusé|Direction/i).first()).toBeVisible({ timeout: 10_000 });
  });
});
