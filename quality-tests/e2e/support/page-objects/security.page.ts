import { expect, type Page } from '@playwright/test';

export class SecurityPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto('/seguranca', { waitUntil: 'domcontentloaded' });
    await expect(this.page.getByRole('heading', { level: 1, name: 'Sessões e login' })).toBeVisible();
  }

  async expectSummaryLoaded() {
    await expect(this.page.getByText('Sessões ativas', { exact: true })).toBeVisible();
    await expect(this.page.getByText('Tentativas inválidas', { exact: true })).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Revogar sessões ativas' })).toBeVisible();
  }

  async revokeSessions() {
    await this.page.getByRole('button', { name: 'Revogar sessões ativas' }).click();
    // A revogação pede confirmação antes de encerrar as sessões.
    await this.page.getByRole('dialog').last().getByRole('button', { name: 'Revogar sessões', exact: true }).click();
  }

  async expectActiveSessionsCount(value: string) {
    const card = this.page.locator('article').filter({ has: this.page.getByText('Sessões ativas', { exact: true }) }).first();
    await expect(card.getByText(value, { exact: true })).toBeVisible({ timeout: 15000 });
  }
}
