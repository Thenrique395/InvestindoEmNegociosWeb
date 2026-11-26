import { expect, test } from '@playwright/test';

test.describe('commercial checkout', () => {
  test('leva da pagina de planos ao cadastro com o plano selecionado', async ({ page }) => {
    await page.goto('/planos', { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { level: 1, name: /comece com clareza/i })).toBeVisible();

    await page.getByRole('button', { name: 'Quero fazer parte', exact: true }).click();

    await expect(page).toHaveURL(/\/register\?plano=intermediate/);
    await expect(page.getByRole('heading', { level: 1, name: 'Vamos começar' })).toBeVisible();
  });

  test('finaliza o retorno do checkout pago com status real vindo do backend', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('user_role', 'Basic');
      localStorage.setItem('access_expires_at', new Date(Date.now() + 60 * 60 * 1000).toISOString());
    });

    await page.route('**/api/v1/billing/checkout', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          checkoutId: '11111111-1111-1111-1111-111111111111',
          provider: 'mercado_pago',
          status: 'Pending',
          // O Mercado Pago volta para a tela de sucesso com ?checkout_id= (DEC-2).
          checkoutUrl: 'http://127.0.0.1:4300/checkout/sucesso?checkout_id=11111111-1111-1111-1111-111111111111',
          planCode: 'advanced',
          billingCycle: 'Yearly',
          amount: 599,
          currency: 'BRL',
          expiresAt: null
        })
      });
    });

    await page.route('**/api/v1/billing/checkout-status/11111111-1111-1111-1111-111111111111', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          checkoutId: '11111111-1111-1111-1111-111111111111',
          provider: 'mercado_pago',
          status: 'Paid',
          planCode: 'advanced',
          billingCycle: 'Yearly',
          amount: 599,
          currency: 'BRL',
          providerCheckoutId: 'preapproval_123',
          providerSubscriptionId: 'preapproval_123',
          providerPaymentStatus: 'paid',
          requiresLogin: false,
          canRetry: false,
          canOpenPortal: true,
          subscriptionActive: true,
          autoRenew: true,
          expiresAt: null,
          completedAt: '2026-03-15T10:00:00Z',
          renewsAt: '2027-03-15T10:00:00Z',
          cancelledAt: null,
          refundedAt: null,
          failureReason: null
        })
      });
    });

    await page.route('**/api/v1/auth/refresh', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          userId: 'user-1',
          name: 'Cliente Teste',
          email: 'cliente@teste.com',
          role: 'Advanced',
          token: 'new.fake.jwt.token',
          refreshToken: 'new-refresh-token',
          expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString()
        })
      });
    });

    await page.route('**/api/v1/profile', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          userId: 'user-1',
          fullName: 'Cliente Teste',
          document: '12345678901',
          phone: '81999999999',
          financialGoal: 'Organizar',
          carryOverDay: 5,
          intelligenceMode: 'B',
          currency: 'BRL',
          locales: ['pt-BR']
        })
      });
    });

    await page.route('**/api/v1/notifications**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([])
      });
    });

    await page.goto('/checkout?plan=advanced&cycle=Yearly', { waitUntil: 'domcontentloaded' });

    // Passo 1: page carregou no passo 1, avança direto
    await page.getByRole('button', { name: /^Continuar$/i }).first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: /^Continuar$/i }).first().click({ force: true });

    // Passo 2: aguarda "Conta confirmada" (usuário logado via localStorage) antes de avançar
    await page.getByRole('heading', { level: 2, name: /Conta confirmada/i }).first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: /^Continuar$/i }).first().click({ force: true });

    // Passo 3: aguarda seção de pagamento antes de avançar
    await page.getByRole('heading', { level: 2, name: /Pagamento com cartão/i }).first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: /^Continuar$/i }).first().click({ force: true });

    // Passo 4: confirmação — clica em "Ir para pagamento"
    await page.getByRole('button', { name: /Ir para pagamento/i }).waitFor({ state: 'visible' });
    await page.getByRole('button', { name: /Ir para pagamento/i }).click({ force: true });

    await expect(page).toHaveURL(/\/checkout\/sucesso/);
    await expect(page.getByRole('heading', { level: 1, name: /Patrimônio ativado com sucesso/i })).toBeVisible();
    await expect(page.getByText(/status real do pagamento/i)).toBeVisible();
  });

  test('exibe tela de falha com motivo e opcao de retry quando checkout retornar Failed', async ({ page }) => {
    const checkoutId = '22222222-2222-2222-2222-222222222222';

    await page.route(`**/api/v1/billing/checkout-status/${checkoutId}`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          checkoutId,
          provider: 'mercado_pago',
          status: 'Failed',
          planCode: 'intermediate',
          billingCycle: 'Monthly',
          amount: 2990,
          currency: 'BRL',
          requiresLogin: false,
          canRetry: true,
          canOpenPortal: false,
          subscriptionActive: false,
          autoRenew: false,
          failureReason: 'Cartão recusado pela operadora.',
          expiresAt: null, completedAt: null, renewsAt: null, cancelledAt: null, refundedAt: null
        })
      });
    });

    await page.goto(`/checkout/falha?checkout_id=${checkoutId}&plan=intermediate&cycle=Monthly`, { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { level: 1, name: /Não foi possível ativar/i })).toBeVisible();
    await expect(page.getByText(/Cartão recusado pela operadora/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /Tentar novamente/i })).toBeVisible();
  });

  test('exibe tela pendente aguardando confirmacao do gateway', async ({ page }) => {
    const checkoutId = '33333333-3333-3333-3333-333333333333';

    await page.route(`**/api/v1/billing/checkout-status/${checkoutId}`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          checkoutId,
          provider: 'mercado_pago',
          status: 'Pending',
          planCode: 'intermediate',
          billingCycle: 'Monthly',
          amount: 2990,
          currency: 'BRL',
          requiresLogin: false,
          canRetry: false,
          canOpenPortal: false,
          subscriptionActive: false,
          autoRenew: false,
          failureReason: null,
          expiresAt: null, completedAt: null, renewsAt: null, cancelledAt: null, refundedAt: null
        })
      });
    });

    await page.goto(`/checkout/pendente?checkout_id=${checkoutId}&plan=intermediate&cycle=Monthly`, { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { level: 1, name: /Falta concluir a ativação/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Entrar para concluir/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Voltar ao checkout/i })).toBeVisible();
  });

  test('exibe opcao de portal de cobranca na tela de falha quando pagamento for recusado pelo gateway', async ({ page }) => {
    const checkoutId = '44444444-4444-4444-4444-444444444444';

    await page.route(`**/api/v1/billing/checkout-status/${checkoutId}`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          checkoutId,
          provider: 'mercado_pago',
          status: 'Failed',
          planCode: 'advanced',
          billingCycle: 'Yearly',
          amount: 59900,
          currency: 'BRL',
          requiresLogin: false,
          canRetry: false,
          canOpenPortal: true,
          subscriptionActive: false,
          autoRenew: false,
          failureReason: 'Fundos insuficientes.',
          expiresAt: null, completedAt: null, renewsAt: null, cancelledAt: null, refundedAt: null
        })
      });
    });

    await page.goto(`/checkout/falha?checkout_id=${checkoutId}&plan=advanced&cycle=Yearly`, { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { level: 1, name: /Não foi possível ativar/i })).toBeVisible();
    await expect(page.getByText(/Pagamento recusado/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Abrir portal de cobrança/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Tentar novamente/i })).not.toBeVisible();
  });
});
