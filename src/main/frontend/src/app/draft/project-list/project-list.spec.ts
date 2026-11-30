import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { ProjectList } from "./project-list";
import { toDraftFileJson } from "../draft-file";
import { ProjectDraft, ProjectDraftSummary } from "../project-draft.models";
import { projectForm, toProjectRequest } from "../../project/project-form";

describe('ProjectList', () => {
  let http: HttpTestingController;

  const ID = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';
  const OTHER = '9a1b2c3d-0000-4000-8000-000000000001';
  const request = toProjectRequest(projectForm());
  const rows: ProjectDraftSummary[] = [
    { id: ID, name: 'API Clientes', groupId: 'org.jers', artifactId: 'api-clientes', entityCount: 2, updatedAt: '2026-11-20T17:00:00Z' },
    { id: OTHER, name: 'Borrador', groupId: null, artifactId: null, entityCount: 0, updatedAt: '2026-11-19T10:00:00Z' },
  ];
  const draft: ProjectDraft = {
    id: ID, name: 'API Clientes', createdAt: rows[0].updatedAt, updatedAt: rows[0].updatedAt, request,
  };
  const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    Object.assign(URL, { createObjectURL: original.create, revokeObjectURL: original.revoke });
    vi.restoreAllMocks();
  });

  /** Deja terminar las microtareas y ejecuta effects y detección de cambios. */
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  /** Crea la página y responde la carga de la lista. */
  async function render(list: ProjectDraftSummary[] = rows) {
    const fixture = TestBed.createComponent(ProjectList);
    TestBed.tick();
    http.expectOne('/api/v1/projects').flush(list);
    await settle();
    return fixture;
  }

  /** Responde la recarga de la lista después de una acción. */
  async function flushReload(): Promise<void> {
    const reload = http.expectOne((req) => req.method === 'GET' && req.url === '/api/v1/projects');
    reload.flush(rows);
    await settle();
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const byTestId = (fixture: { nativeElement: unknown }, id: string) =>
    page(fixture).querySelector<HTMLElement>(`[data-testid="${id}"]`);

  it('lista los proyectos con sus coordenadas y entidades, y enlaza para abrirlos', async () => {
    const fixture = await render();

    expect(byTestId(fixture, `row-${ID}`)?.textContent).toContain('org.jers:api-clientes');
    expect(byTestId(fixture, `row-${ID}`)?.textContent).toContain('2');
    expect(byTestId(fixture, `row-${OTHER}`)?.textContent).toContain('—');
    expect(byTestId(fixture, `open-${ID}`)?.getAttribute('href')).toBe(`/projects/${ID}`);
  });

  it('sin proyectos invita a crear o importar uno', async () => {
    const fixture = await render([]);

    expect(byTestId(fixture, 'empty')?.textContent).toContain('Aún no hay proyectos guardados');
    expect(byTestId(fixture, 'new-project')?.getAttribute('href')).toBe('/projects/new');
  });

  it('duplica, avisa con el nombre de la copia y vuelve a cargar la lista', async () => {
    const fixture = await render();

    byTestId(fixture, `duplicate-${ID}`)!.click();
    const call = http.expectOne(`/api/v1/projects/${ID}/duplicate`);
    expect(call.request.method).toBe('POST');
    call.flush({ ...draft, id: OTHER, name: 'API Clientes (copia)' });
    await settle();
    await flushReload();

    expect(byTestId(fixture, 'notice')?.textContent).toContain('API Clientes (copia)');
  });

  it('pide confirmación antes de borrar', async () => {
    const fixture = await render();

    byTestId(fixture, `delete-${ID}`)!.click();
    await settle();
    http.expectNone(`/api/v1/projects/${ID}`);

    byTestId(fixture, 'confirm-delete')!.click();
    const call = http.expectOne(`/api/v1/projects/${ID}`);
    expect(call.request.method).toBe('DELETE');
    call.flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    await flushReload();

    expect(byTestId(fixture, 'notice')?.textContent).toContain('Se borró «API Clientes»');
  });

  it('exporta el borrador como archivo .apigen.json', async () => {
    const create = vi.fn((blob: Blob) => (blob.size > 0 ? 'blob:archivo' : ''));
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() });
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    const fixture = await render();

    byTestId(fixture, `export-${ID}`)!.click();
    http.expectOne(`/api/v1/projects/${ID}`).flush(draft);
    await settle();

    expect(names).toEqual(['api-clientes.apigen.json']);
    expect(JSON.parse(await create.mock.calls[0][0].text())).toMatchObject({ schemaVersion: 1, name: 'API Clientes' });
    expect(byTestId(fixture, 'notice')?.textContent).toContain('Se exportó');
  });

  /** Simula que el usuario elige un archivo en el campo de importación. */
  function chooseFile(fixture: { nativeElement: unknown }, content: string): void {
    const input = byTestId(fixture, 'import-input') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File([content], 'api.apigen.json')], configurable: true });
    input.dispatchEvent(new Event('change'));
  }

  it('importa un archivo válido como borrador nuevo', async () => {
    const fixture = await render();

    chooseFile(fixture, toDraftFileJson('Importado', request));
    await settle();

    const call = http.expectOne((req) => req.method === 'POST' && req.url === '/api/v1/projects');
    expect(call.request.body).toEqual({ name: 'Importado', request });
    call.flush({ ...draft, id: OTHER, name: 'Importado' });
    await settle();
    await flushReload();

    expect(byTestId(fixture, 'notice')?.textContent).toContain('Se importó «Importado»');
  });

  it('explica por qué un archivo no se puede importar y no llama al servidor', async () => {
    const fixture = await render();

    chooseFile(fixture, '{ no json');
    await settle();

    http.expectNone((req) => req.method === 'POST');
    expect(byTestId(fixture, 'action-error')?.textContent).toContain('no es un JSON válido');
  });
});