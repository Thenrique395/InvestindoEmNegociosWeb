import { expect, type Page } from '@playwright/test';

export class GoalsPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto('/metas', { waitUntil: 'domcontentloaded' });
    await expect(this.page.getByRole('heading', { level: 1, name: 'Metas' })).toBeVisible();
  }

  async createGoal(name: string) {
    const createResponse = this.page.waitForResponse((response) =>
      response.request().method() === 'POST' && response.url().includes('/goals')
    );
    await this.page.getByRole('button', { name: 'Nova meta' }).click();
    const dialog = this.page.getByRole('dialog', { name: 'Nova meta' });
    await dialog.getByRole('textbox', { name: 'Nome', exact: true }).fill(name);
    await dialog.getByRole('spinbutton', { name: /^Limite|^Valor/ }).fill('1200');
    await dialog.getByRole('button', { name: 'Criar meta' }).click();
    await expect.poll(async () => (await createResponse).ok()).toBeTruthy();
  }

  async expectGoalVisible(name: string) {
    await expect(this.page.getByText(name)).toBeVisible({ timeout: 20000 });
  }

  async reloadAndExpectGoalVisible(name: string) {
    await this.page.reload({ waitUntil: 'domcontentloaded' });
    await this.expectGoalVisible(name);
  }
}
