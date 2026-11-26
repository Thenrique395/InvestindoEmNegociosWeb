import { baseInstallmentAmount, installmentValueLabel, splitInstallments } from './installment-split';

describe('installment-split', () => {
  const fmt = (v: number) => v.toFixed(2).replace('.', ',');

  it('divide igualmente quando não há sobra de centavos', () => {
    expect(splitInstallments(1200, 3)).toEqual([400, 400, 400]);
  });

  it('coloca a diferença de centavos na 1ª parcela e mantém o total exato', () => {
    const values = splitInstallments(100, 3);
    expect(values).toEqual([33.34, 33.33, 33.33]);
    expect(Math.round(values.reduce((a, b) => a + b, 0) * 100)).toBe(10000);
  });

  it('bate com o backend em 1000 em 12x', () => {
    const values = splitInstallments(1000, 12);
    expect(values[0]).toBe(83.37);
    expect(values.slice(1).every((v) => v === 83.33)).toBeTrue();
  });

  it('não divide valores inválidos', () => {
    expect(splitInstallments(0, 3)).toEqual([]);
    expect(splitInstallments(0.02, 3)).toEqual([]);
    expect(splitInstallments(100, 0)).toEqual([]);
  });

  it('mostra um valor só quando as parcelas são iguais', () => {
    expect(installmentValueLabel(1200, 3, fmt)).toBe('400,00');
  });

  it('explicita a 1ª parcela quando ela absorve centavos', () => {
    expect(installmentValueLabel(100, 3, fmt)).toBe('1ª 33,34 · demais 33,33');
  });

  it('envia como valor-base a menor parcela', () => {
    expect(baseInstallmentAmount(100, 3)).toBe(33.33);
    expect(baseInstallmentAmount(1200, 3)).toBe(400);
  });
});
