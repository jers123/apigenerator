import { HttpErrorResponse, provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { Component, input } from "@angular/core";
import { By } from "@angular/platform-browser";
import { TestBed } from "@angular/core/testing";
import { provideRouter, Router } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { of, throwError } from "rxjs";

import { ProjectWizard } from "../project-wizard/project-wizard";
import { projectForm, ProjectForm, toProjectRequest } from "../project-form";
import { OpeningCatalogs, openProject, ProjectOpener } from "../../draft/project-opener";
import { ProjectDraft } from "../../draft/project-draft.models";
import { AUTOSAVE_DELAY_MS, LEAVE_MESSAGE, ProjectEditor } from "./project-editor";
import { unsavedChangesGuard } from "../../shared/unsaved-changes.guard";


/** Asistente falso: solo recibe el formulario. */
@Component({ selector: 'app-project-wizard', template: '' })
class FakeWizard {
  /** Formulario que le pasa el editor. */
  readonly form = input.required<ProjectForm>();
}

/** Página vacía para la ruta de la lista. */
@Component({ template: '' })
class EmptyPage {}

describe('ProjectEditor', () => {
  let http: HttpTestingController;
  let open: ReturnType<typeof vi.fn>;

  const ID = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';
  const catalogs: OpeningCatalogs = { catalog: { groups: [] }, engines: [], mechanisms: [], providers: [] };
  const saved: ProjectDraft = {
    id: ID,
    name: 'API Clientes',
    createdAt: '2026-11-20T17:00:00Z',
    updatedAt: '2026-11-20T17:00:00Z',
    request: toProjectRequest(projectForm()),
  };

  beforeEach(() => {
    open = vi.fn((id: string | null) => of(openProject(id === null ? null : saved, catalogs)));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'projects', component: EmptyPage },
          { path: 'projects/:id', component: ProjectEditor, canDeactivate: [unsavedChangesGuard] },
        ]),
        { provide: ProjectOpener, useValue: { open } },
        { provide: AUTOSAVE_DELAY_MS, useValue: 20 },
      ],
    });
    TestBed.overrideComponent(ProjectEditor, { remove: { imports: [ProjectWizard] }, add: { imports: [FakeWizard] } });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  /**
   * Espera un rato y ejecuta effects y detección de cambios.
   * @param ms milisegundos a esperar
   */
  async function wait(ms = 0): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
    TestBed.tick();
  }

  /**
   * Navega a una URL del editor y espera a que abra el proyecto.
   * @param url ruta
   */
  async function render(url: string) {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await wait();
    return harness;
  }

  const page = (harness: RouterTestingHarness) => harness.routeNativeElement as HTMLElement;
  const byTestId = (harness: RouterTestingHarness, id: string) =>
    page(harness).querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const wizardForm = (harness: RouterTestingHarness) =>
    (harness.fixture.debugElement.query(By.directive(FakeWizard)).componentInstance as FakeWizard).form();

  it('un proyecto nuevo arranca con nombre por defecto y sin cambios', async () => {
    const harness = await render('/projects/new');

    expect(open).toHaveBeenCalledWith(null);
    expect((byTestId(harness, 'draft-name') as HTMLInputElement).value).toBe('Nuevo proyecto');
    expect(byTestId(harness, 'status')?.textContent).toContain('aún sin guardar');
  });

  it('guardar un proyecto nuevo lo crea y cambia la URL sin volver a abrirlo', async () => {
    const harness = await render('/projects/new');
    wizardForm(harness).controls.basics.controls.name.setValue('Clientes');
    await wait();

    byTestId(harness, 'save')!.click();
    const call = http.expectOne('/api/v1/projects');
    expect(call.request.method).toBe('POST');
    expect(call.request.body.name).toBe('Nuevo proyecto');
    expect(call.request.body.request.metadata.name).toBe('Clientes');
    call.flush(saved);
    await wait();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe(`/projects/${ID}`);
    expect(open).toHaveBeenCalledTimes(1);
    expect(byTestId(harness, 'status')?.textContent).toContain('Guardado');
  });

  it('abre un borrador y avisa lo que se descartó', async () => {
    open.mockReturnValue(of(openProject(
      { ...saved, request: { ...saved.request, dependencyGroupIds: ['lombok'] } },
      catalogs,
    )));
    const harness = await render(`/projects/${ID}`);

    expect(open).toHaveBeenCalledWith(ID);
    expect((byTestId(harness, 'draft-name') as HTMLInputElement).value).toBe('API Clientes');
    expect(byTestId(harness, 'status')?.textContent).toContain('Guardado');
    expect(byTestId(harness, 'discarded')?.textContent).toContain('lombok');

    byTestId(harness, 'discarded-ok')!.click();
    await wait();
    expect(byTestId(harness, 'discarded')).toBeNull();
  });

  it('autoguarda un borrador poco después de cada cambio', async () => {
    const harness = await render(`/projects/${ID}`);

    wizardForm(harness).controls.basics.controls.name.setValue('Otro');
    await wait();
    expect(byTestId(harness, 'status')?.textContent).toContain('Cambios sin guardar');

    await wait(50);
    const call = http.expectOne(`/api/v1/projects/${ID}`);
    expect(call.request.method).toBe('PUT');
    expect(call.request.body.request.metadata.name).toBe('Otro');
    call.flush(saved);
    await wait();

    expect(byTestId(harness, 'status')?.textContent).toContain('Guardado');
  });

  it('un proyecto nuevo no se autoguarda', async () => {
    const harness = await render('/projects/new');

    wizardForm(harness).controls.basics.controls.name.setValue('Otro');
    await wait(50);

    http.expectNone('/api/v1/projects');
    expect(byTestId(harness, 'status')?.textContent).toContain('Cambios sin guardar');
  });

  it('sin nombre no guarda y lo explica', async () => {
    const harness = await render('/projects/new');
    const name = byTestId(harness, 'draft-name') as HTMLInputElement;
    name.value = '  ';
    name.dispatchEvent(new Event('input'));
    await wait();

    byTestId(harness, 'save')!.click();
    await wait();

    http.expectNone('/api/v1/projects');
    expect(byTestId(harness, 'save-error')?.textContent).toContain('Escribe un nombre');
  });

  it('con cambios sin guardar pide confirmación antes de salir', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const harness = await render('/projects/new');
    wizardForm(harness).controls.basics.controls.name.setValue('Otro');
    await wait();

    await harness.navigateByUrl('/projects');
    expect(confirm).toHaveBeenCalledWith(LEAVE_MESSAGE);
    expect(TestBed.inject(Router).url).toBe('/projects/new');

    confirm.mockReturnValue(true);
    await harness.navigateByUrl('/projects');
    expect(TestBed.inject(Router).url).toBe('/projects');
  });

  it('muestra el error si el borrador no existe', async () => {
    open.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 404,
      error: { title: 'No encontrado', status: 404, detail: 'Proyecto guardado no encontrado' },
    })));
    const harness = await render(`/projects/${ID}`);

    expect(byTestId(harness, 'load-error')?.textContent).toContain('Proyecto guardado no encontrado');
  });
});