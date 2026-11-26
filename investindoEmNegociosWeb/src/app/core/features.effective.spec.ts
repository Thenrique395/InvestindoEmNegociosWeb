import { APP_FEATURE_KEYS, clearEffectiveFeatures, hasEffectiveFeatures, hasFeatureForRole, setEffectiveFeatures } from './features';
import { canShowItem, NAV_SECTIONS } from './navigation';

/** COR-4: menu e guards seguem as features efetivas (plano + overrides do admin), como a API. */
describe('features efetivas', () => {
  afterEach(() => clearEffectiveFeatures());

  it('sem lista carregada, usa a matriz do plano', () => {
    expect(hasEffectiveFeatures()).toBeFalse();
    expect(hasFeatureForRole('Basic', APP_FEATURE_KEYS.investmentsAccess)).toBeFalse();
    expect(hasFeatureForRole('Advanced', APP_FEATURE_KEYS.investmentsAccess)).toBeTrue();
  });

  it('Basic com feature liberada pelo admin passa a ter acesso (chaves da API, sem prefixo)', () => {
    setEffectiveFeatures('Basic', ['investments.access', 'plans.manage']);

    expect(hasFeatureForRole('Basic', APP_FEATURE_KEYS.investmentsAccess)).toBeTrue();
  });

  it('Advanced com feature negada pelo admin perde o acesso', () => {
    setEffectiveFeatures('Advanced', ['reports.access']);

    expect(hasFeatureForRole('Advanced', APP_FEATURE_KEYS.investmentsAccess)).toBeFalse();
    expect(hasFeatureForRole('Advanced', APP_FEATURE_KEYS.reportsAccess)).toBeTrue();
  });

  it('lista carregada para outro papel é ignorada (papel mudou, vale a matriz até recarregar)', () => {
    setEffectiveFeatures('Basic', ['investments.access']);

    expect(hasFeatureForRole('Advanced', APP_FEATURE_KEYS.investmentsAccess)).toBeTrue();
  });

  it('o menu mostra Investimentos para Basic liberado e esconde para Advanced negado', () => {
    const investimentos = NAV_SECTIONS.flatMap((s) => s.items).find((i) => i.path === '/investimentos')!;

    setEffectiveFeatures('Basic', ['investments.access']);
    expect(canShowItem('Basic', investimentos)).toBeTrue();

    setEffectiveFeatures('Advanced', []);
    expect(canShowItem('Advanced', investimentos)).toBeFalse();
  });

  it('logout limpa a lista', () => {
    setEffectiveFeatures('Basic', ['investments.access']);
    clearEffectiveFeatures();

    expect(hasFeatureForRole('Basic', APP_FEATURE_KEYS.investmentsAccess)).toBeFalse();
  });
});
