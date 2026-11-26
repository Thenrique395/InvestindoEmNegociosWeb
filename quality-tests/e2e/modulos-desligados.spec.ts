import { expect, test, type Page } from '@playwright/test';
import { setupAuthenticatedApp } from './support/authenticated-app';

/**
 * DEC-1: o servidor desliga módulos inteiros (`Modules:Disabled`) e devolve as features efetivas em
 * `GET /api/v1/me/features`. O front tem de seguir essa lista, não a matriz do plano: módulo
 * desligado some do menu e a URL direta não abre a tela.
 */

// Plano Controle com os módulos extras desligados, como no appsettings do lançamento.
const FEATURES_DO_LANCAMENTO = [
  'dashboard.access',
  'expenses.manage',
  'incomes.manage',
  'goals.manage',
  'calendar.access',
  'profile.manage',
  'accounts.read',
  'accounts.manage',
  'accounts.import',
  'cards.read',
  'cards.create-update',
  'cards.delete',
  'cards.statements',
  'categories.read',
  'categories.manage',
  'invoice-import.access',
  'reports.access'
];

const MODULOS_DESLIGADOS = [
  { menu: 'Investimentos', rota: '/investimentos' },
  { menu: 'Empréstimos', rota: '/emprestimos' },
  { menu: 'Orçamento', rota: '/orcamento' },
  { menu: 'Assistente', rota: '/assistente' }
];

async function abrirComFeatures(page: Page, features: string[] | null): Promise<void> {
  await setupAuthenticatedApp(page, { role: 'Intermediate' });
  // Registrada depois do mock geral, esta rota tem prioridade sobre ele.
  await page.route('**/api/v1/me/features', (route) =>
    features
      ? route.fulfill({ json: { role: 'Intermediate', features } })
      : route.fulfill({ status: 503, json: { detail: 'indisponível' } })
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
}

async function textoDoMenu(page: Page): Promise<string> {
  return (await page.locator('app-sidebar, nav').allInnerTexts()).join(' ');
}

test.describe('Módulos desligados pelo servidor', () => {
  test('somem do menu quando /me/features não os lista', async ({ page }) => {
    await abrirComFeatures(page, FEATURES_DO_LANCAMENTO);
    const respostaFeatures = page.waitForResponse('**/api/v1/me/features');
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    await respostaFeatures;
    await page.waitForTimeout(500);

    const menu = await textoDoMenu(page);
    for (const { menu: item } of MODULOS_DESLIGADOS) expect(menu, `menu sem "${item}"`).not.toContain(item);
    for (const item of ['Despesas', 'Receitas', 'Cartões', 'Contas', 'Metas', 'Relatórios']) {
      expect(menu, `menu com "${item}"`).toContain(item);
    }
  });

  for (const { rota } of MODULOS_DESLIGADOS) {
    test(`URL direta ${rota} não abre a tela`, async ({ page }) => {
      await abrirComFeatures(page, FEATURES_DO_LANCAMENTO);
      // Primeiro carrega o app para a lista efetiva chegar; depois tenta a URL direta.
      const respostaFeatures = page.waitForResponse('**/api/v1/me/features');
      await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
      await respostaFeatures;
      await page.waitForTimeout(300);

      await page.goto(rota, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(800);
      expect(new URL(page.url()).pathname).not.toBe(rota);
    });
  }

  test('sem resposta de /me/features, o menu usa a matriz do plano', async ({ page }) => {
    await abrirComFeatures(page, null);
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(800);

    // A API continua barrando (403); a interface só não tem a lista para esconder o módulo.
    const menu = await textoDoMenu(page);
    expect(menu).toContain('Despesas');
    expect(menu).toContain('Empréstimos');
  });
});
