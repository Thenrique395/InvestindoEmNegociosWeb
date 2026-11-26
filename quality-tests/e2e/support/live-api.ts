import { test, type Page } from '@playwright/test';

// Sem servidor remoto (VPS canceladas em nov/2026): por padrão a API é a da mesma origem do front,
// que é o que os cookies httpOnly exigem. LIVE_API_BASE_URL aponta para outro ambiente quando houver.
export const LIVE_API_BASE_URL =
  process.env['LIVE_API_BASE_URL'] || `${process.env['APP_BASE_URL'] || 'http://localhost:4300'}/api/v1`;

type ApiOptions = {
  method?: string;
  body?: unknown;
};

export async function liveEndpointAvailable(path: string): Promise<boolean> {
  try {
    const response = await fetch(`${LIVE_API_BASE_URL}${path}`, { method: 'GET' });
    return response.status !== 404;
  } catch {
    return false;
  }
}

// access_token/refresh_token agora são cookies httpOnly — page.request compartilha o
// cookie jar do contexto do browser, então a sessão é enviada automaticamente sem
// precisar extrair/anexar o token manualmente (que nem é mais legível via JS).
export async function liveApi<T>(page: Page, path: string, options: ApiOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  // Escrita com sessão de navegador exige o cabeçalho anti-CSRF com o valor do cookie XSRF-TOKEN.
  if (method !== 'GET') {
    const xsrf = (await page.context().cookies()).find((cookie) => cookie.name === 'XSRF-TOKEN')?.value;
    if (xsrf) headers['X-XSRF-TOKEN'] = decodeURIComponent(xsrf);
  }
  const response = await page.request.fetch(`${LIVE_API_BASE_URL}${path}`, {
    method,
    headers,
    data: options.body === undefined ? undefined : options.body
  });
  if (!response.ok()) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Live API ${options.method ?? 'GET'} ${path} falhou com ${response.status()}: ${detail}`);
  }
  if (response.status() === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export async function createExpenseCategory(page: Page, name: string) {
  return liveApi<{ id: string; name: string }>(page, '/categories', {
    method: 'POST',
    body: {
      name,
      appliesTo: 'Expense'
    }
  });
}

export async function createCard(page: Page, holderName: string, last4: string) {
  return liveApi<{ id: string }>(page, '/cards', {
    method: 'POST',
    body: {
      brandId: 1,
      holderName,
      nickname: holderName,
      last4,
      bank: 'Banco Live',
      creditLimit: 8500,
      statementCloseDay: 12,
      dueDay: 20
    }
  });
}

/** Features efetivas do usuário logado (plano + overrides − módulos desligados no servidor). */
export async function liveFeatures(page: Page): Promise<Set<string>> {
  const response = await page.request.fetch(`${LIVE_API_BASE_URL}/me/features`);
  if (!response.ok()) return new Set();
  const body = (await response.json()) as { features?: string[] };
  return new Set(body.features ?? []);
}

/**
 * Pula o teste quando o módulo está desligado no servidor (`Modules:Disabled`, DEC-1). No
 * lançamento, Investimentos, Empréstimos, Assistente, Simulador, Histórico mensal e Orçamento
 * ficam desligados; o teste volta a rodar sozinho quando o módulo for religado.
 */
export async function skipIfModuleDisabled(page: Page, feature: string, modulo: string): Promise<void> {
  const enabled = (await liveFeatures(page)).has(feature);
  test.skip(!enabled, `Módulo ${modulo} desligado no servidor (Modules:Disabled).`);
}
