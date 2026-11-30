import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { firstValueFrom } from "rxjs";
import { ProjectDraftApi } from "./project-draft-api";
import { ProjectDraft, ProjectDraftRequest, ProjectDraftSummary } from "./project-draft.models";
import { projectForm, toProjectRequest } from "../project/project-form";

describe('ProjectDraftApi', () => {
  let api: ProjectDraftApi;
  let http: HttpTestingController;

  const ID = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';
  const body: ProjectDraftRequest = { name: 'API Clientes', request: toProjectRequest(projectForm()) };
  const draft: ProjectDraft = {
    id: ID,
    name: 'API Clientes',
    createdAt: '2026-11-20T17:00:00Z',
    updatedAt: '2026-11-20T17:00:00Z',
    request: body.request,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ProjectDraftApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista con GET /api/v1/projects', async () => {
    const rows: ProjectDraftSummary[] = [
      { id: ID, name: 'API', groupId: 'org.jers', artifactId: 'api', entityCount: 2, updatedAt: draft.updatedAt },
    ];
    const result = firstValueFrom(api.list());

    const call = http.expectOne('/api/v1/projects');
    expect(call.request.method).toBe('GET');
    call.flush(rows);

    expect(await result).toEqual(rows);
  });

  it('abre con GET /api/v1/projects/{id}', async () => {
    const result = firstValueFrom(api.get(ID));

    const call = http.expectOne(`/api/v1/projects/${ID}`);
    expect(call.request.method).toBe('GET');
    call.flush(draft);

    expect(await result).toEqual(draft);
  });

  it('crea con POST y guarda con PUT sin alterar el cuerpo', () => {
    api.create(body).subscribe();
    const created = http.expectOne('/api/v1/projects');
    expect(created.request.method).toBe('POST');
    expect(created.request.body).toEqual(body);
    created.flush(draft);

    api.update(ID, body).subscribe();
    const updated = http.expectOne(`/api/v1/projects/${ID}`);
    expect(updated.request.method).toBe('PUT');
    expect(updated.request.body).toEqual(body);
    updated.flush(draft);
  });

  it('duplica con POST /{id}/duplicate y borra con DELETE', async () => {
    api.duplicate(ID).subscribe();
    const duplicated = http.expectOne(`/api/v1/projects/${ID}/duplicate`);
    expect(duplicated.request.method).toBe('POST');
    duplicated.flush({ ...draft, name: 'API Clientes (copia)' });

    const removed = firstValueFrom(api.remove(ID), { defaultValue: undefined });
    const call = http.expectOne(`/api/v1/projects/${ID}`);
    expect(call.request.method).toBe('DELETE');
    call.flush(null, { status: 204, statusText: 'No Content' });
    await removed;
  });
});