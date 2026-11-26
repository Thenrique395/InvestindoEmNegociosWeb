import { expect, test } from '@playwright/test';
import { DashboardPage } from './support/page-objects/dashboard.page';
import { IncomesPage } from './support/page-objects/incomes.page';
import { completeLiveOnboarding } from './support/live-auth';
import { ExpensesPage } from './support/page-objects/expenses.page';

test.describe('live access flow', () => {
  test.skip(!process.env['RUN_LIVE_SERVER_E2E'], 'Live server E2E roda apenas sob demanda.');

  test('abre a receita real e lista as categorias do sistema', async ({ page }, testInfo) => {
    test.setTimeout(120000);
    await completeLiveOnboarding(page, testInfo.workerIndex, testInfo.retry);
    const incomesPage = new IncomesPage(page);

    await incomesPage.goto();
    await incomesPage.openCreateModal();
    await incomesPage.createForm().getByRole('textbox', { name: 'Fonte', exact: true }).fill('Freela live');
    await incomesPage.expectCategoryOptionVisible('Salário');
  });

  test('abre a despesa real e lista as categorias do sistema', async ({ page }, testInfo) => {
    test.setTimeout(120000);
    await completeLiveOnboarding(page, testInfo.workerIndex, testInfo.retry);
    const expensesPage = new ExpensesPage(page);

    await expensesPage.goto();
    await expensesPage.expectLoaded();
    await expensesPage.openCreateModal();
    await expensesPage.createForm().getByRole('textbox', { name: 'Descrição' }).fill('Despesa live');
    await expensesPage.expectCategoryOptionVisible('Alimentação');
  });

  test('abre categorias por rota direta para usuario Basic', async ({ page }, testInfo) => {
    test.setTimeout(120000);
    await completeLiveOnboarding(page, testInfo.workerIndex, testInfo.retry);

    await page.goto('/categorias', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Categorias' })).toBeVisible();
    // O Essencial usa as categorias do sistema; criar as próprias é do plano Controle (a API responde 403).
    await expect(page.getByRole('row', { name: /^Alimentação Sistema/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Nova categoria/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Criar categorias próprias no plano Controle' })).toBeVisible();
  });

  test('permite usuario Basic abrir calendario', async ({ page }, testInfo) => {
    test.setTimeout(120000);
    await completeLiveOnboarding(page, testInfo.workerIndex, testInfo.retry);

    await page.goto('/calendario', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/calendario$/i, { timeout: 20000 });
    await expect(page.getByRole('heading', { level: 1, name: 'Calendário Financeiro' })).toBeVisible();
  });

  test('redireciona usuario Basic ao tentar abrir investimentos', async ({ page }, testInfo) => {
    test.setTimeout(120000);
    await completeLiveOnboarding(page, testInfo.workerIndex, testInfo.retry);
    const dashboardPage = new DashboardPage(page);

    await page.goto('/investimentos', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/dashboard$/i, { timeout: 20000 });
    await dashboardPage.expectBasicSummaryVisible();
  });

  test('redireciona usuario Basic ao tentar abrir admin parametros', async ({ page }, testInfo) => {
    test.setTimeout(120000);
    await completeLiveOnboarding(page, testInfo.workerIndex, testInfo.retry);
    const dashboardPage = new DashboardPage(page);

    await page.goto('/admin/parametros', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/dashboard$/i, { timeout: 20000 });
    await dashboardPage.expectBasicSummaryVisible();
  });
});
