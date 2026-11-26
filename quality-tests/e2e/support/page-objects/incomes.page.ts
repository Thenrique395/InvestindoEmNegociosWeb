import { expect, type Locator, type Page } from '@playwright/test';
import { confirmarExclusao, escolherCategoria, expectCategoriaNaLista, hojeDDMMAAAA, normalizarData } from './_lancamentos';

export class IncomesPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto('/receitas', { waitUntil: 'domcontentloaded' });
    await expect(this.page.getByRole('heading', { level: 2, name: /Receitas de/i })).toBeVisible();
  }

  async openCreateModal() {
    await this.page.getByRole('button', { name: 'Adicionar receita' }).first().click();
    await expect(this.createForm()).toBeVisible();
  }

  createForm(): Locator {
    return this.page.getByRole('dialog', { name: 'Registrar uma entrada' });
  }

  editForm(): Locator {
    return this.page.getByRole('dialog', { name: 'Atualize este recebimento' });
  }

  private categoria(form: Locator): Locator {
    return form.getByRole('combobox', { name: 'Categoria da receita' });
  }

  /** Sem nenhuma categoria ativa (só acontece com dados simulados: todo usuário real recebe as do sistema). */
  async expectNoActiveCategories() {
    await expect(this.page.getByText('Crie uma categoria antes de continuar.')).toBeVisible();
    await expect(this.createForm().getByRole('button', { name: 'Salvar receita' })).toBeDisabled();
  }

  async expectCategoryOptionVisible(name: string) {
    await expectCategoriaNaLista(this.page, this.categoria(this.createForm()), name);
  }

  async createIncome(name: string, categoryName: string, amount: string, recurring = false, receivedDateDDMMYYYY = hojeDDMMAAAA()) {
    const form = this.createForm();
    await form.getByRole('textbox', { name: 'Fonte', exact: true }).fill(name);
    await form.getByRole('textbox', { name: /^Valor( |$)/ }).fill(amount);
    await form.getByRole('textbox', { name: 'Previsão de recebimento' }).fill(normalizarData(receivedDateDDMMYYYY));
    await escolherCategoria(this.page, this.categoria(form), categoryName);
    if (recurring) {
      // O input real é escondido (a UI usa um switch próprio).
      await form.getByRole('checkbox', { name: /^Receita recorrente/ }).check({ force: true });
    }
    const response = this.page.waitForResponse((res) => res.request().method() === 'POST' && res.url().includes('/plans'));
    await form.getByRole('button', { name: 'Salvar receita' }).click();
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

  async markAsReceived(name: string) {
    const row = this.rowByName(name);
    await row.getByRole('checkbox', { name: 'Selecionar item' }).check();
    await this.page.getByRole('button', { name: 'Marcar como recebida' }).click();
    await expect(row.getByText(/Recebid[ao]/)).toBeVisible({ timeout: 20000 });
  }

  async expectStatus(name: string, status: string) {
    await expect(this.rowByName(name).getByText(status)).toBeVisible({ timeout: 20000 });
  }

  /** A lista não tem mais filtro por tipo: ordena pela coluna Tipo (recorrentes e avulsas juntas). */
  async filterRecurring() {
    await this.page.getByRole('columnheader', { name: 'Tipo' }).getByRole('button').click();
  }

  async openEdit(name: string) {
    await this.rowByName(name).getByRole('button', { name: 'Editar' }).click();
    await expect(this.editForm()).toBeVisible();
  }

  async saveIncomeEdit(name: string, amount: string) {
    const form = this.editForm();
    await form.getByRole('textbox', { name: 'Fonte', exact: true }).fill(name);
    await form.getByRole('textbox', { name: /^Valor( |$)/ }).fill(amount);
    const response = this.page.waitForResponse((res) => res.request().method() === 'PUT' && res.url().includes('/plans/'));
    await form.getByRole('button', { name: 'Salvar alterações' }).click();
    // Recorrente: a fonte é do plano, então a mudança vale para toda a recorrência.
    const todaRecorrencia = this.page.getByRole('button', { name: 'Toda a recorrência' });
    if (await todaRecorrencia.waitFor({ state: 'visible', timeout: 2000 }).then(() => true, () => false)) await todaRecorrencia.click();
    await expect.poll(async () => (await response).ok(), { timeout: 15000 }).toBeTruthy();
  }

  async deleteIncome(name: string, recurring = false) {
    const response = this.page.waitForResponse((res) => res.request().method() === 'DELETE');
    await this.rowByName(name).getByRole('button', { name: 'Excluir' }).click();
    await confirmarExclusao(this.page, recurring ? 'all' : 'single');
    await expect.poll(async () => (await response).ok()).toBeTruthy();
  }
}
