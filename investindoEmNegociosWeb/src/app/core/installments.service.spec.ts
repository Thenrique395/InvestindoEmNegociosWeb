import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { InstallmentsService, isAlreadyPaidError } from './installments.service';

describe('InstallmentsService — pagamento idempotente (COR-2b)', () => {
  let service: InstallmentsService;
  let http: HttpTestingController;
  const payload = { paidAmount: 100, paidAt: '2026-01-10T00:00:00Z', payRemaining: true };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(InstallmentsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('envia uma chave de idempotência no pagamento', () => {
    service.pay('p1', payload).subscribe();

    const req = http.expectOne((r) => r.url.endsWith('/installments/p1/payments'));
    expect(typeof req.request.body.idempotencyKey).toBe('string');
    expect(req.request.body.idempotencyKey.length).toBeGreaterThan(0);
    expect(req.request.body.payRemaining).toBeTrue();
    req.flush({});
  });

  it('duplo clique durante o envio reaproveita a mesma chave', () => {
    service.pay('p1', payload).subscribe();
    service.pay('p1', payload).subscribe();

    const reqs = http.match((r) => r.url.endsWith('/installments/p1/payments'));
    expect(reqs.length).toBe(2);
    expect(reqs[1].request.body.idempotencyKey).toBe(reqs[0].request.body.idempotencyKey);
    reqs.forEach((r) => r.flush({}));
  });

  it('depois de terminar, um novo clique é uma nova intenção (nova chave)', () => {
    service.pay('p1', payload).subscribe();
    const primeira = http.expectOne((r) => r.url.endsWith('/installments/p1/payments'));
    const chave1 = primeira.request.body.idempotencyKey;
    primeira.flush({});

    service.pay('p1', payload).subscribe({ error: () => undefined });
    const segunda = http.expectOne((r) => r.url.endsWith('/installments/p1/payments'));
    expect(segunda.request.body.idempotencyKey).not.toBe(chave1);
    segunda.flush({}, { status: 409, statusText: 'Conflict' });
  });

  it('parcelas diferentes usam chaves diferentes', () => {
    service.pay('p1', payload).subscribe();
    service.pay('p2', payload).subscribe();

    const a = http.expectOne((r) => r.url.endsWith('/installments/p1/payments'));
    const b = http.expectOne((r) => r.url.endsWith('/installments/p2/payments'));
    expect(a.request.body.idempotencyKey).not.toBe(b.request.body.idempotencyKey);
    a.flush({});
    b.flush({});
  });

  it('libera a chave também quando o pagamento falha', () => {
    service.pay('p1', payload).subscribe({ error: () => undefined });
    const falha = http.expectOne((r) => r.url.endsWith('/installments/p1/payments'));
    const chave1 = falha.request.body.idempotencyKey;
    falha.flush({}, { status: 500, statusText: 'Server Error' });

    service.pay('p1', payload).subscribe();
    const nova = http.expectOne((r) => r.url.endsWith('/installments/p1/payments'));
    expect(nova.request.body.idempotencyKey).not.toBe(chave1);
    nova.flush({});
  });

  it('reconhece a resposta de parcela já paga', () => {
    expect(isAlreadyPaidError({ status: 409 })).toBeTrue();
    expect(isAlreadyPaidError({ status: 500 })).toBeFalse();
    expect(isAlreadyPaidError(null)).toBeFalse();
  });
});
