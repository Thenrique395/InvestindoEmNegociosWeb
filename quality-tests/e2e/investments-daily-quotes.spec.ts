import { expect, test } from '@playwright/test';
import { setupAuthenticatedApp } from './support/authenticated-app';

for (const width of [1440, 1024, 390]) {
  test(`cotação diária mostra a data de referência e a fonte em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await setupAuthenticatedApp(page, { role: 'Advanced' });
    await page.route('**/api/v1/investments/positions*', async route => {
      await route.fulfill({ json: [{
        id: 'position-daily', type: 'ACOES', asset: 'PETR4', quantity: 10, avgPrice: 30,
        openedAt: '2026-01-01', account: 'Corretora', category: 'Ações', currency: 'BRL', movements: [],
        marketSymbol: 'PETR4', marketPrice: 35.5, marketAsOf: '2026-11-25',
        marketSource: 'B3 COTAHIST (fechamento sem ajustes)', marketProvider: 'Diário'
      }] });
    });
    await page.goto('/investimentos', { waitUntil: 'domcontentloaded' });
    const positions = page.locator('app-investment-assets-list');
    await expect(positions.getByText('25/11/2026', { exact: true }).first()).toBeVisible();
    await expect(positions.locator('[title="B3 COTAHIST (fechamento sem ajustes)"]').first()).toContainText('35,50');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await positions.screenshot({ path: `../docs/capturas-visuais/cotacoes-diarias-${width}.png` });
  });
}
