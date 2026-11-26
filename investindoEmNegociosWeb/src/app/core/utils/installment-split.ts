/**
 * Compra parcelada é cadastrada pelo valor TOTAL; a API divide em parcelas com centavos
 * exatos (InstallmentSplitter no backend). Esta é a mesma regra, para a tela mostrar
 * exatamente o que vai ser gravado: a diferença de arredondamento fica na 1ª parcela.
 *
 *   100,00 em 3x → [33,34, 33,33, 33,33]
 */
export function splitInstallments(total: number, installments: number): number[] {
  const count = Math.trunc(installments);
  if (!Number.isFinite(total) || total <= 0 || count < 1) return [];

  const totalCents = Math.round(total * 100);
  if (totalCents < count) return [];

  const baseCents = Math.floor(totalCents / count);
  const remainderCents = totalCents - baseCents * count;
  const result = Array.from({ length: count }, () => baseCents / 100);
  result[0] = (baseCents + remainderCents) / 100;
  return result;
}

/**
 * Texto do campo "Valor de cada". Quando as parcelas são iguais, mostra só o valor;
 * quando a 1ª absorve centavos, deixa isso explícito para o total bater com a fatura.
 */
export function installmentValueLabel(
  total: number,
  installments: number,
  format: (value: number) => string
): string {
  const values = splitInstallments(total, installments);
  if (values.length === 0) return '';
  const [first, rest] = [values[0], values[values.length - 1]];
  if (values.length === 1 || first === rest) return format(rest);
  return `1ª ${format(first)} · demais ${format(rest)}`;
}

/** Valor-base enviado em `amount` junto com `totalAmount` (a API recalcula a partir do total). */
export function baseInstallmentAmount(total: number, installments: number): number {
  const values = splitInstallments(total, installments);
  return values.length ? values[values.length - 1] : total;
}
