import { expect, type Page } from '@playwright/test';

export class ProfilePage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto('/perfil', { waitUntil: 'domcontentloaded' });
    await expect(this.page.getByRole('heading', { level: 2, name: 'Dados do usuário' })).toBeVisible();
  }

  /** O nome é o do cadastro (único por execução); cidade/UF/país vêm do onboarding. */
  async expectDefaultProfileData(name = 'Codex Live Usuario') {
    await expect(this.page.getByLabel('Nome')).toHaveValue(name);
    await expect(this.page.getByLabel('Cidade')).toHaveValue('Recife');
    await expect(this.page.getByLabel('Estado')).toHaveValue('PE');
    await expect(this.page.getByLabel('País')).toHaveValue('Brasil');
    await expect(this.page.getByLabel('Modo de inteligência')).toHaveValue('B');
  }
}
