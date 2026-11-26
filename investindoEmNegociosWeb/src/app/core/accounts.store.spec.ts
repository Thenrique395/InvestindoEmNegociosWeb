import { throwError } from 'rxjs';
import { AccountsStore } from './accounts.store';
import { AccountsService } from './accounts.service';

/** COR-6: falha ao salvar precisa chegar em quem chamou, senão a tela fica em "Salvando...". */
describe('AccountsStore — falha ao salvar', () => {
  const payload = { name: 'Conta', type: 'Checking', initialBalance: 0, isActive: true, currency: 'BRL' } as never;

  function storeQueFalha(): AccountsStore {
    const service = jasmine.createSpyObj<AccountsService>('AccountsService', ['create', 'update']);
    service.create.and.returnValue(throwError(() => ({ status: 500 })));
    service.update.and.returnValue(throwError(() => ({ status: 500 })));
    return new AccountsStore(service);
  }

  it('create chama onError e não chama onSuccess', () => {
    const ok = jasmine.createSpy('ok');
    const fail = jasmine.createSpy('fail');

    storeQueFalha().create(payload, ok, fail);

    expect(fail).toHaveBeenCalled();
    expect(ok).not.toHaveBeenCalled();
  });

  it('update chama onError e registra o erro no estado', () => {
    const store = storeQueFalha();
    const fail = jasmine.createSpy('fail');

    store.update('a1', payload, undefined, fail);

    expect(fail).toHaveBeenCalled();
    expect(store.error()).toBe('Falha ao salvar conta.');
  });
});
