import { findMarketingPlan, findSellablePlan, MARKETING_PLANS, RETIRED_PLANS } from './marketing-plans';
import { planLabelForRole } from './plan-labels';

/** DEC-4: site e checkout vendem só Essencial (Grátis) e Controle (Pago). */
describe('planos à venda', () => {
  it('vende só dois planos', () => {
    expect(MARKETING_PLANS.map((p) => p.code)).toEqual(['basic', 'intermediate']);
    expect(RETIRED_PLANS.map((p) => p.code)).toEqual(['advanced']);
  });

  it('checkout com ?plan=advanced cai no plano recomendado', () => {
    expect(findSellablePlan('advanced').code).toBe('intermediate');
    expect(findSellablePlan('basic').code).toBe('basic');
  });

  it('quem já tem Patrimônio continua vendo o nome do próprio plano', () => {
    expect(findMarketingPlan('advanced').name).toBe('Patrimônio');
    expect(planLabelForRole('Advanced')).toBe('Plano Patrimônio');
    expect(planLabelForRole('Intermediate')).toBe('Plano Controle');
  });
});
