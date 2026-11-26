import { selectOption } from './select-option';
import { expect, type Page } from '@playwright/test';
import { LoginPage } from './page-objects/login.page';
import { UserMenuComponent } from './page-objects/user-menu.component';

export type LiveProfile = 'intermediate' | 'advanced' | 'admin';

export type LiveCredential = {
  email: string;
  password: string;
  fullName?: string;
};

const PROFILE_ENV_MAP: Record<LiveProfile, { email: string; password: string }> = {
  intermediate: {
    email: 'LIVE_INTERMEDIATE_EMAIL',
    password: 'LIVE_INTERMEDIATE_PASSWORD'
  },
  advanced: {
    email: 'LIVE_ADVANCED_EMAIL',
    password: 'LIVE_ADVANCED_PASSWORD'
  },
  admin: {
    email: 'LIVE_ADMIN_EMAIL',
    password: 'LIVE_ADMIN_PASSWORD'
  }
};

function calculateCpfVerifier(base: string, startWeight: number): number {
  const sum = base
    .split('')
    .reduce((acc, digit, index) => acc + Number(digit) * (startWeight - index), 0);
  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

function buildValidCpf(seed: string): string {
  let base = seed.replace(/\D/g, '').padEnd(9, '0').slice(-9);
  if (/^(\d)\1{8}$/.test(base)) {
    base = `1${base.slice(1)}`;
  }
  const firstVerifier = calculateCpfVerifier(base, 10);
  const secondVerifier = calculateCpfVerifier(`${base}${firstVerifier}`, 11);
  return `${base}${firstVerifier}${secondVerifier}`;
}

export function buildLiveUser(workerIndex: number, retry: number) {
  const uniqueSuffix = `${Date.now()}${workerIndex}${retry}`;
  return {
    email: `codex.live.${uniqueSuffix}@example.com`,
    password: `Codex@${uniqueSuffix.slice(-8)}`,
    fullName: `Codex Live ${uniqueSuffix.slice(-6)}`,
    cpf: buildValidCpf(uniqueSuffix)
  };
}

export function getSeededLiveCredential(profile: LiveProfile): LiveCredential | null {
  const map: Record<LiveProfile, { email: string; password: string; fullName: string }> = {
    intermediate: {
      email: process.env['LIVE_INTERMEDIATE_EMAIL'] ?? '',
      password: process.env['LIVE_INTERMEDIATE_PASSWORD'] ?? '',
      fullName: 'Codex Intermediate'
    },
    advanced: {
      email: process.env['LIVE_ADVANCED_EMAIL'] ?? '',
      password: process.env['LIVE_ADVANCED_PASSWORD'] ?? '',
      fullName: 'Codex Advanced'
    },
    admin: {
      email: process.env['LIVE_ADMIN_EMAIL'] ?? '',
      password: process.env['LIVE_ADMIN_PASSWORD'] ?? '',
      fullName: 'Codex Admin'
    }
  };

  const credential = map[profile];
  if (!credential.email || !credential.password) {
    return null;
  }

  return credential;
}

export function getMissingLiveCredentialEnv(profile: LiveProfile) {
  const required = PROFILE_ENV_MAP[profile];
  return [required.email, required.password].filter((envName) => !process.env[envName]);
}

export function getMissingLiveCredentialReason(profile: LiveProfile) {
  const missing = getMissingLiveCredentialEnv(profile);
  if (missing.length === 0) {
    return null;
  }

  return `Credenciais ${profile} nao configuradas. Defina: ${missing.join(', ')}.`;
}

export async function loginWithLiveCredential(page: Page, credential: LiveCredential) {
  const loginPage = new LoginPage(page);
  await loginPage.goto();

  let loggedIn = false;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await loginPage.login(credential.email, credential.password);
    loggedIn = await page
      .waitForURL(/\/(onboarding|dashboard)$/i, { timeout: 10000 })
      .then(() => true)
      .catch(() => false);
    if (loggedIn) break;
    await expect(page.locator('form').getByRole('button', { name: /Entrar no dashboard/i })).toBeVisible({ timeout: 10000 });
  }

  await expect(page).toHaveURL(/\/(onboarding|dashboard)$/i, { timeout: 30000 });
  // access_token agora é cookie httpOnly — não dá para ler via page.evaluate(); confirmamos
  // via API de automação do Playwright, que tem acesso ao cookie jar do browser.
  await expect.poll(async () => {
    const cookies = await page.context().cookies();
    return cookies.some((cookie) => cookie.name === 'access_token');
  }).toBeTruthy();
}

export async function loginWithSeededProfile(page: Page, profile: LiveProfile) {
  const credential = getSeededLiveCredential(profile);
  if (!credential) {
    throw new Error(`Credenciais live ausentes para o perfil ${profile}.`);
  }

  await loginWithLiveCredential(page, credential);
  return credential;
}

export async function signUpAndLogin(page: Page, workerIndex: number, retry: number) {
  const user = buildLiveUser(workerIndex, retry);

  await page.goto('/register', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: 'Vamos começar' })).toBeVisible();

  await page.getByLabel('Nome completo').fill(user.fullName);
  await page.getByLabel('E-mail').fill(user.email);
  await page.getByLabel('CPF').fill(user.cpf);
  await page.getByRole('textbox', { name: 'Senha', exact: true }).fill(user.password);
  await page.getByRole('textbox', { name: 'Confirmar senha', exact: true }).fill(user.password);
  await page.getByLabel('Li e aceito os termos de uso e a política de privacidade.').check();

  let signedUp = false;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
    signedUp = await page
      .waitForURL(/\/login$/i, { timeout: 10000 })
      .then(() => true)
      .catch(() => false);
    if (signedUp) break;
    await expect(page.getByRole('button', { name: 'Criar conta', exact: true })).toBeEnabled({ timeout: 10000 });
  }

  await expect(page).toHaveURL(/\/login$/i, { timeout: 30000 });

  await loginWithLiveCredential(page, user);

  return user;
}

export async function completeLiveOnboarding(page: Page, workerIndex: number, retry: number) {
  const user = await signUpAndLogin(page, workerIndex, retry);

  await expect(page).toHaveURL(/\/onboarding$/i, { timeout: 30000 });

  // Passos 1 e 2: foco e preferências (cards animados: clique forçado).
  await page.getByText('Melhorar vida financeira').click({ force: true });
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await page.getByText('Balanceado').click({ force: true });
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();

  // Passo 3: dados básicos. Usuário real chega com o perfil em branco (o CPF vem do cadastro).
  await expect(page.getByRole('heading', { level: 2, name: 'Dados básicos' })).toBeVisible();
  const cpfField = page.getByLabel('CPF');
  if ((await cpfField.getAttribute('readonly')) === null && !(await cpfField.inputValue())) {
    await cpfField.fill(user.cpf);
  }
  await page.getByLabel('Telefone').fill('81995257823');
  await page.getByLabel('Data de nascimento').fill('20/05/1991');
  await page.getByLabel('Cidade').fill('Recife');
  await page.getByLabel('Estado (UF)').fill('PE');
  await page.getByLabel('País').fill('Brasil');
  await page.getByRole('button', { name: 'Salvar e continuar', exact: true }).click();

  // Passo 4: conta principal (criada no cadastro) e primeiros lançamentos.
  await expect(page.getByRole('heading', { level: 2, name: 'Ative sua conta e seus primeiros movimentos' })).toBeVisible({ timeout: 20000 });
  await expect(page.getByText('Conta principal criada. Agora você já pode registrar os primeiros lançamentos.')).toBeVisible({ timeout: 20000 });

  await page.getByRole('button', { name: 'Adicionar receita' }).click();
  const incomeDialog = page.getByRole('dialog', { name: 'Registrar uma entrada' });
  await incomeDialog.getByRole('textbox', { name: 'Fonte' }).fill('Salario teste live');
  await incomeDialog.getByRole('combobox', { name: 'Categoria da receita' }).click();
  await page.getByRole('option').first().click();
  await incomeDialog.getByRole('textbox', { name: /^Valor/ }).fill('500000');
  await incomeDialog.getByRole('button', { name: 'Salvar receita' }).click();
  await expect(incomeDialog).toHaveCount(0, { timeout: 20000 });

  await page.getByRole('button', { name: 'Adicionar despesa' }).click();
  const expenseDialog = page.getByRole('dialog', { name: 'Registrar uma saída' });
  await expenseDialog.getByRole('textbox', { name: 'Descrição' }).fill('Mercado teste live');
  await expenseDialog.getByRole('combobox', { name: 'Categoria da despesa' }).click();
  await page.getByRole('option').first().click();
  await expenseDialog.getByRole('textbox', { name: /^Valor/ }).fill('9000');
  await expenseDialog.getByRole('button', { name: 'Salvar despesa' }).click();
  await expect(expenseDialog).toHaveCount(0, { timeout: 20000 });

  await page.getByRole('button', { name: 'Concluir', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/i, { timeout: 30000 });
  await expect(page.getByRole('heading', { level: 1, name: /^(Bom dia|Boa tarde|Boa noite),/ })).toBeVisible();

  return user;
}

export async function openUserMenu(page: Page) {
  await new UserMenuComponent(page).open();
}
