import { test, expect } from '@playwright/test';

test.describe('Parcours guidé Maison du Web Numérique', () => {
  test('accueil : 4 boutons maximum', async ({ page }) => {
    await page.goto('/');
    const buttons = page.locator('main button');
    const count = await buttons.count();
    expect(count).toBe(4);
    await expect(page.getByRole('button', { name: /Nouvelle simulation client/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Mes simulations/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Mes prospects/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Mon activité/i })).toBeVisible();
  });

  test('parcours complet : client → logement → solution → simulation → prix → finaliser', async ({ page }) => {
    await page.goto('/');

    // Étape 1 : création du dossier
    await page.getByRole('button', { name: /Nouvelle simulation client/i }).click();
    await expect(page.getByText(/ÉTAPE 1 \/ 6/)).toBeVisible();

    // Remplissage client
    await page.getByPlaceholder('Dupont').fill('Martin');
    await page.getByPlaceholder('Antoine').fill('Léa');
    await page.getByPlaceholder('06 12 34 56 78').fill('0612345678');
    await page.getByPlaceholder('83000').fill('75001');
    await page.getByPlaceholder('Toulon').fill('Paris');

    const continuer = page.getByRole('button', { name: /Continuer/i });
    await expect(continuer).toBeEnabled();
    await continuer.click();
    await expect(page.getByText(/ÉTAPE 2 \/ 6/)).toBeVisible();

    // Étape 2 : surface déjà à 120 (>0) → continuer
    await page.getByRole('button', { name: /Continuer/i }).click();
    await expect(page.getByText(/ÉTAPE 3 \/ 6/)).toBeVisible();

    // Étape 3 : choisir Panneaux solaires
    await page.getByRole('button', { name: /Panneaux solaires/i }).click();
    await page.getByRole('button', { name: /Continuer/i }).click();
    await expect(page.getByText(/ÉTAPE 4 \/ 6/)).toBeVisible();

    // Étape 4 : lancer la simulation
    await page.getByRole('button', { name: /LANCER LA SIMULATION/i }).first().click();
    await expect(page.getByText(/Résultats de simulation/i)).toBeVisible();
    await page.getByRole('button', { name: /VOICI LA SOLUTION POUR VOTRE MAISON/i }).click();
    await expect(page.getByText(/ÉTAPE 5 \/ 6/)).toBeVisible();

    // Étape 5 : prix affiché
    await expect(page.getByText(/VOICI LA SOLUTION POUR VOTRE MAISON/i)).toBeVisible();
    await page.getByRole('button', { name: /Continuer/i }).click();
    await expect(page.getByText(/ÉTAPE 6 \/ 6/)).toBeVisible();

    // Étape 6 : enregistrer → confirmation
    await page.getByRole('button', { name: /^ENREGISTRER$/i }).click();
    await expect(page.getByText(/SIMULATION ENREGISTRÉE AVEC SUCCÈS/i)).toBeVisible();
  });
});
