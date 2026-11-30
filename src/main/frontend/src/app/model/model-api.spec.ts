import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { firstValueFrom } from "rxjs";
import { ModelApi } from "./model-api";
import { DomainModel, EMPTY_DOMAIN_MODEL, ModelDependencyGroups, ModelDiagrams, ModelValidationResult, SqlTypeFit } from "./model.models";

describe('ModelApi', () => {
  let api: ModelApi;
  let http: HttpTestingController;

  const model: DomainModel = {
    ...EMPTY_DOMAIN_MODEL,
    entities: [
      {
        id: 'e-1',
        name: 'Cliente',
        tableName: null,
        resourcePath: null,
        sequenceName: null,
        superclassId: null,
        attributes: [],
        relations: [],
      },
    ],
  };
  const response: ModelValidationResult = { valid: true, issues: [], entities: [], superclasses: [], relations: [] };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ModelApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('valida con POST /api/v1/models/validate sin alterar el modelo y sin motor', async () => {
    const result = firstValueFrom(api.validate(model));

    const call = http.expectOne('/api/v1/models/validate');
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual(model);
    expect(call.request.params.has('engineId')).toBe(false);
    call.flush(response);

    expect(await result).toEqual(response);
  });

  it('con motor valida también los tipos SQL enviando su id', () => {
    api.validate(model, 'postgresql').subscribe();

    const call = http.expectOne((request) => request.url === '/api/v1/models/validate');
    expect(call.request.params.get('engineId')).toBe('postgresql');
    call.flush(response);
  });

  it('ajusta los tipos SQL con POST /api/v1/models/fit y el motor nuevo', async () => {
    const fitted: SqlTypeFit = { model, changes: [] };
    const result = firstValueFrom(api.fit(model, 'oracle'));

    const call = http.expectOne((request) => request.url === '/api/v1/models/fit');
    expect(call.request.method).toBe('POST');
    expect(call.request.params.get('engineId')).toBe('oracle');
    expect(call.request.body).toEqual(model);
    call.flush(fitted);

    expect(await result).toEqual(fitted);
  });

  it('sin motor el ajuste no envía el parámetro', () => {
    api.fit(model, null).subscribe();

    const call = http.expectOne('/api/v1/models/fit');
    expect(call.request.params.has('engineId')).toBe(false);
    call.flush({ model, changes: [] });
  });

  it('pide los diagramas con POST /api/v1/models/diagrams y el motor como parámetro', async () => {
    const diagrams: ModelDiagrams = {
      er: { source: 'erDiagram\n', nodes: [] },
      classes: { source: 'classDiagram\n', nodes: [] },
    };
    const result = firstValueFrom(api.diagrams(EMPTY_DOMAIN_MODEL, 'postgresql'));

    const call = http.expectOne((request) => request.url === '/api/v1/models/diagrams');
    expect(call.request.method).toBe('POST');
    expect(call.request.params.get('engineId')).toBe('postgresql');
    expect(call.request.body).toEqual(EMPTY_DOMAIN_MODEL);
    call.flush(diagrams);

    expect(await result).toEqual(diagrams);
  });

  it('sin motor pide los diagramas sin el parámetro', () => {
    api.diagrams(EMPTY_DOMAIN_MODEL, null).subscribe();

    const call = http.expectOne('/api/v1/models/diagrams');
    expect(call.request.params.has('engineId')).toBe(false);
    call.flush({ er: null, classes: { source: 'classDiagram\n', nodes: [] } });
  });

  it('pide los grupos del modelo con GET /api/v1/models/dependency-groups', async () => {
    const groups: ModelDependencyGroups = { persistenceGroupId: 'spring-data', validationGroupId: 'validation' };
    const result = firstValueFrom(api.dependencyGroups());

    const call = http.expectOne('/api/v1/models/dependency-groups');
    expect(call.request.method).toBe('GET');
    call.flush(groups);

    expect(await result).toEqual(groups);
  });
});