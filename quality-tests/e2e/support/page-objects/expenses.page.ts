import { selectOption } from '../select-option';
import { expect, type Locator, type Page } from '@playwright/test';
import { confirmarExclusao, escolherCategoria, expectCategoriaNaLista, hojeDDMMAAAA, normalizarData } from './_lancamentos';

export class ExpensesPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto('/despesas', { waitUntil: 'domcontentloaded' });
  }

  async expectLoaded() {
    await expect(this.page.getByRole('button', { name: 'Adicionar despesa' }).first()).toBeVisible();
  }

  async openCreateModal() {
    await this.page.getByRole('button', { name: 'Adicionar despesa' }).first().click();
    await expect(this.createForm()).toBeVisible();
  }

  createForm(): Locator {
    return this.page.getByRole('dialog', { name: 'Registrar uma saída' });
  }

  editForm(): Locator {
    return this.page.getByRole('dialog', { name: 'Atualize este lançamento' });
  }

  private categoria(form: Locator): Locator {
    return form.getByRole('combobox', { name: 'Categoria da despesa' });
  }

  /** Sem nenhuma categoria ativa (só acontece com dados simulados: todo usuário real recebe as do sistema). */
  async expectNoActiveCategories() {
    await expect(this.page.getByText('Crie uma categoria antes de continuar.')).toBeVisible();
    await expect(this.createForm().getByRole('button', { name: 'Salvar despesa' })).toBeDisabled();
  }

  async expectCategoryOptionVisible(name: string) {
    await expectCategoriaNaLista(this.page, this.categoria(this.createForm()), name);
  }

  async createExpense(name: string, categoryName: string, amount: string, dueDateDDMMYYYY = hojeDDMMAAAA()) {
    const form = this.createForm();
    await form.getByRole('textbox', { name: 'Descrição' }).fill(name);
    await form.getByRole('textbox', { name: /^Valor( |$)/ }).fill(amount);
    await form.getByRole('textbox', { name: 'Vencimento', exact: true }).fill(normalizarData(dueDateDDMMYYYY));
    await escolherCategoria(this.page, this.categoria(form), categoryName);
    const response = this.page.waitForResponse((res) => res.request().method() === 'POST' && res.url().includes('/plans'));
    await form.getByRole('button', { name: 'Salvar despesa' }).click();
    await expect.poll(async () => (await response).ok()).toBeTruthy();
  }

  rowByName(name: string) {
    return this.page.locator('tr').filter({ hasText: name }).first();
  }

  /** A lista é paginada: filtra pelo nome para o lançamento não cair numa página seguinte. */
  async search(name: string) {
    await this.page.getByRole('textbox', { name: 'Buscar' }).fill(name);
  }

  async reloadAndExpectRow(name: string) {
    await this.search(name);
    await expect(this.rowByName(name)).toBeVisible({ timeout: 20000 });
    await this.page.reload({ waitUntil: 'domcontentloaded' });
    await this.search(name);
    await expect(this.rowByName(name)).toBeVisible({ timeout: 20000 });
  }

  async markAsPaid(name: string) {
    const row = this.rowByName(name);
    await row.getByRole('checkbox', { name: 'Selecionar item' }).check();
    await this.page.getByRole('button', { name: 'Marcar como pago' }).click();
    await expect(row.getByText(/Pag[ao]/)).toBeVisible({ timeout: 20000 });
  }

  async expectStatus(name: string, status: string) {
    await expect(this.rowByName(name).getByText(status)).toBeVisible({ timeout: 20000 });
  }

  async openEdit(name: string) {
    await this.rowByName(name).getByRole('button', { name: 'Editar' }).click();
    await expect(this.editForm()).toBeVisible();
  }

  async saveExpenseEdit(name: string, amount: string) {
    const form = this.editForm();
    await form.getByRole('textbox', { name: 'Descrição' }).fill(name);
    await form.getByRole('textbox', { name: /^Valor( |$)/ }).fill(amount);
    const response = this.page.waitForResponse((res) => res.request().method() === 'PUT' && res.url().includes('/plans/'));
    await form.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect.poll(async () => (await response).ok()).toBeTruthy();
  }

  async deleteExpense(name: string) {
    const response = this.page.waitForResponse((res) => res.request().method() === 'DELETE');
    await this.rowByName(name).getByRole('button', { name: 'Excluir' }).click();
    await confirmarExclusao(this.page);
    await expect.poll(async () => (await response).ok()).toBeTruthy();
  }

  async openHistory(name: string) {
    await this.rowByName(name).getByRole('button', { name: 'Histórico' }).click();
    await expect(this.page.getByRole('heading', { name })).toBeVisible({ timeout: 20000 });
  }

  async reversePayment() {
    const response = this.page.waitForResponse((res) => res.request().method() === 'POST' && res.url().includes('/reversals'));
    await this.page.getByRole('button', { name: 'Estornar' }).first().click();
    // Pode pedir confirmação antes de estornar.
    const confirmar = this.page.getByRole('dialog').last().getByRole('button', { name: /^(Estornar|Confirmar)/ });
    if (await confirmar.waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false)) await confirmar.click();
    await expect.poll(async () => (await response).ok()).toBeTruthy();
  }

  async closeHistoryModal() {
    await this.page.getByRole('button', { name: 'Fechar histórico' }).click();
  }

  async expectInvoiceImportAvailable() {
    await expect(this.page.getByRole('button', { name: 'Importar fatura' })).toBeVisible();
  }

  async openInvoiceImport() {
    await this.page.getByRole('button', { name: 'Importar fatura' }).click();
    await expect(this.page.getByRole('heading', { level: 2, name: 'Importar fatura em PDF' })).toBeVisible();
  }

  async selectDefaultInvoiceCategory(name: string) {
    await selectOption(this.page.getByLabel('Categoria padrão'), { label: name });
  }

  async expectInvoiceImportDisabled() {
    await expect(this.page.getByRole('button', { name: 'Salvar fatura' })).toBeDisabled();
  }
}
