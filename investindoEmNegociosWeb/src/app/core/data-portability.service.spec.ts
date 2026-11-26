import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from './api.config';
import { DataPortabilityService } from './data-portability.service';

/**
 * A API publica /api/v1/data-portability (com hífen). O front chamava /dataportability e a
 * exportação de dados respondia 404 — achado pelos testes live.
 */
describe('DataPortabilityService', () => {
  let service: DataPortabilityService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DataPortabilityService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('exporta pela rota da API com hífen', () => {
    service.exportData().subscribe();
    const req = httpMock.expectOne(`${API_BASE_URL}/data-portability/export`);
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['{}']));
  });

  it('importa pela mesma rota', () => {
    service.importData(new File(['{}'], 'dados.json'), false).subscribe();
    const req = httpMock.expectOne(`${API_BASE_URL}/data-portability/import`);
    expect(req.request.method).toBe('POST');
    req.flush({ importedRecords: 0 });
  });
});
