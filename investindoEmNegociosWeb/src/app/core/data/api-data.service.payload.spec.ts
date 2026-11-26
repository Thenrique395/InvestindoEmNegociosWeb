import { of } from 'rxjs';
import { ApiDataService, StoredExpense } from './api-data.service';
import { CreatePlanPayload } from '../plans.service';

/**
 * COR-1: compra parcelada é criada pelo valor TOTAL. O payload precisa levar `totalAmount`
 * só nesse caso; edição e despesa fixa por N meses continuam com o valor de cada parcela.
 * Instancia sem construtor (que dispara chamadas HTTP) para testar só a montagem do payload.
 */
describe('ApiDataService — payload de despesa', () => {
  const service = Object.create(ApiDataService.prototype) as ApiDataService;
  const toPayload = (e: Omit<StoredExpense, 'id'>): CreatePlanPayload =>
    (service as unknown as { toPlanPayloadFromExpense(x: Omit<StoredExpense, 'id'>): CreatePlanPayload })
      .toPlanPayloadFromExpense(e);
  const base: Omit<StoredExpense, 'id'> = { nome: 'TV', categoria: 'Casa', valor: 1200, vencimento: '10/01/2026' };

  it('criação parcelada envia o total e o valor-base', () => {
    const payload = toPayload({ ...base, valor: 100, parcelasTotal: 3, valorEhTotal: true });

    expect(payload.schedule).toBe('Installments');
    expect(payload.installmentsCount).toBe(3);
    expect(payload.totalAmount).toBe(100);
    expect(payload.amount).toBe(33.33);
  });

  it('edição de série parcelada continua mandando o valor da parcela, sem total', () => {
    const payload = toPayload({ ...base, valor: 400, parcelasTotal: 3 });

    expect(payload.amount).toBe(400);
    expect(payload.totalAmount).toBeUndefined();
  });

  it('despesa fixa por N meses não é dividida', () => {
    const payload = toPayload({ ...base, valor: 1500, fixa: true, fixaMeses: 12, valorEhTotal: true });

    expect(payload.schedule).toBe('Installments');
    expect(payload.amount).toBe(1500);
    expect(payload.totalAmount).toBeUndefined();
  });

  it('despesa à vista ignora a marcação de total', () => {
    const payload = toPayload({ ...base, valor: 80, valorEhTotal: true });

    expect(payload.schedule).toBe('OneTime');
    expect(payload.amount).toBe(80);
    expect(payload.totalAmount).toBeUndefined();
  });
});

describe('ApiDataService — pagamento (COR-2)', () => {
  it('marcar despesa como paga envia payRemaining para a API baixar só o saldo', () => {
    const pay = jasmine.createSpy('pay').and.returnValue({ pipe: () => ({}) });
    const service = Object.create(ApiDataService.prototype) as ApiDataService;
    (service as unknown as { installments: { pay: typeof pay } }).installments = { pay };

    service.markExpensePaid('inst-1', 1000, 'acc-1');

    expect(pay).toHaveBeenCalledWith('inst-1', jasmine.objectContaining({ paidAmount: 1000, payRemaining: true, accountId: 'acc-1' }));
  });

  it('marcar receita como recebida também quita pelo saldo', () => {
    const pay = jasmine.createSpy('pay').and.returnValue({ pipe: () => ({}) });
    const service = Object.create(ApiDataService.prototype) as ApiDataService;
    (service as unknown as { installments: { pay: typeof pay } }).installments = { pay };

    service.markIncomeReceived('inst-2', 5000, null);

    expect(pay).toHaveBeenCalledWith('inst-2', jasmine.objectContaining({ payRemaining: true }));
  });
});

/**
 * Depois de gravar uma receita a lista precisa recarregar mesmo dentro da janela de 1,5s da
 * carga da tela. Sem `force`, a receita recém-criada só aparecia ao recarregar a página
 * (achado pelos testes live). Despesas já faziam `refresh(true)`.
 */
describe('ApiDataService — recarga de receitas após escrita', () => {
  const novoServico = () => {
    const service = Object.create(ApiDataService.prototype) as ApiDataService;
    const refreshIncomes = jasmine.createSpy('refreshIncomes');
    Object.assign(service as unknown as Record<string, unknown>, {
      lastIncomeMonth: '2026-11',
      refreshIncomes,
      plans: { create: () => of(undefined), update: () => of(undefined), delete: () => of(undefined) },
      installments: { delete: () => of(undefined), pay: () => of(undefined) }
    });
    return { service, refreshIncomes };
  };
  const receita = { fonte: 'Salário', categoryId: 'cat-1', valor: 5000, recebimento: '05/11/2026' };

  it('criar, editar e excluir forçam a recarga do mês', () => {
    const { service, refreshIncomes } = novoServico();

    service.addIncome(receita).subscribe();
    service.updateIncome('plan-1', receita).subscribe();
    service.removeIncome('plan-1').subscribe();
    service.removeIncomeInstallment('inst-1').subscribe();

    expect(refreshIncomes).toHaveBeenCalledTimes(4);
    for (const call of refreshIncomes.calls.all()) expect(call.args).toEqual(['2026-11', true]);
  });

  it('marcar como recebida também força a recarga (totais do mês)', () => {
    const { service, refreshIncomes } = novoServico();
    (service as unknown as { setIncomeStatusLocal: () => void }).setIncomeStatusLocal = () => void 0;

    service.markIncomeReceived('inst-1', 5000).subscribe();

    expect(refreshIncomes).toHaveBeenCalledWith('2026-11', true);
  });
});
