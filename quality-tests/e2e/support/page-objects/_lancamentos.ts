import { expect, type Locator, type Page } from '@playwright/test';

/** Data de hoje (DD/MM/AAAA): as listas de receitas e despesas abrem no mês corrente. */
export function hojeDDMMAAAA(): string {
  const hoje = new Date();
  return `${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`;
}

/** Aceita DDMMAAAA ou DD/MM/AAAA. */
export function normalizarData(valor: string): string {
  return /^\d{8}$/.test(valor) ? `${valor.slice(0, 2)}/${valor.slice(2, 4)}/${valor.slice(4)}` : valor;
}

/** A categoria é uma lista própria (combobox + listbox), não um <select>. */
export async function escolherCategoria(page: Page, combo: Locator, nome: string): Promise<void> {
  await combo.click();
  await page.getByRole('listbox').getByRole('option', { name: nome, exact: true }).click();
}

export async function expectCategoriaNaLista(page: Page, combo: Locator, nome: string): Promise<void> {
  await combo.click();
  await expect(page.getByRole('listbox').getByRole('option', { name: nome, exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
}

/** Diálogo único de exclusão (confirm-delete): avulsa, parcela/série ou recorrência. */
export async function confirmarExclusao(page: Page, escopo: 'single' | 'all' = 'single'): Promise<void> {
  const dialogo = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: /^Excluir/ }) }).last();
  await expect(dialogo).toBeVisible();
  if (escopo === 'all') await dialogo.getByRole('radio').nth(1).click();
  await dialogo.getByRole('button', { name: /^(Excluir|Excluir apenas esta|Excluir série|Encerrar recorrência)$/ }).click();
}
