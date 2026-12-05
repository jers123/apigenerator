import { TestBed } from "@angular/core/testing";
import { EntityApiEditor, LookupCandidate } from "./entity-api-editor";
import { ApiRoute, DEFAULT_ENTITY_API, EntityApi } from "../../model/model.models";
import { entityApiForm } from "../../model/model-form";

describe('EntityApiEditor', () => {
  /** email único, nombre no único y clave única pero de solo escritura. */
  const candidates: readonly LookupCandidate[] = [
    { id: 'a-email', name: 'email', unique: true, writeOnly: false },
    { id: 'a-nombre', name: 'nombre', unique: false, writeOnly: false },
    { id: 'a-clave', name: 'clave', unique: true, writeOnly: true },
  ];

  const routes: readonly ApiRoute[] = [
    { httpMethod: 'GET', path: '/clientes', successStatus: 200, description: 'Listar', sourceId: null },
    { httpMethod: 'POST', path: '/clientes', successStatus: 201, description: 'Crear', sourceId: null },
  ];

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  async function render(
    api: EntityApi = DEFAULT_ENTITY_API,
    withCandidates: readonly LookupCandidate[] = candidates,
    withRoutes: readonly ApiRoute[] = [],
  ) {
    const form = entityApiForm(api);
    const fixture = TestBed.createComponent(EntityApiEditor);
    fixture.componentRef.setInput('api', form);
    fixture.componentRef.setInput('candidates', withCandidates);
    fixture.componentRef.setInput('routes', withRoutes);
    await settle();
    return { fixture, form };
  }

  const byTestId = <T extends HTMLElement = HTMLElement>(fixture: { nativeElement: unknown }, testId: string) =>
    (fixture.nativeElement as HTMLElement).querySelector<T>(`[data-testid="${testId}"]`);

  /** Casilla nativa de un `mat-checkbox`. */
  const checkbox = (fixture: { nativeElement: unknown }, testId: string) =>
    byTestId(fixture, testId)!.querySelector<HTMLInputElement>('input')!;

  async function toggle(fixture: { nativeElement: unknown }, testId: string): Promise<void> {
    checkbox(fixture, testId).click();
    await settle();
  }

  it('una entidad nueva tiene todas las operaciones menos PATCH', async () => {
    const { fixture, form } = await render();

    expect(checkbox(fixture, 'operation-LIST').checked).toBe(true);
    expect(checkbox(fixture, 'operation-DELETE').checked).toBe(true);
    expect(checkbox(fixture, 'operation-UPDATE').checked).toBe(false);
    expect(byTestId(fixture, 'operation-UPDATE')?.textContent).toContain('PATCH /{id}');

    await toggle(fixture, 'operation-UPDATE');

    expect(form.controls.operations.value).toContain('UPDATE');
  });

  it('sin Listar no se puede elegir la forma del listado', async () => {
    const { fixture, form } = await render();

    await toggle(fixture, 'operation-LIST');

    expect(form.controls.operations.value).not.toContain('LIST');
    expect(byTestId(fixture, 'listing')!.querySelector<HTMLButtonElement>('button')!.disabled).toBe(true);
    expect(byTestId(fixture, 'listing-off')).not.toBeNull();
  });

  it('elegir paginado lo guarda', async () => {
    const { fixture, form } = await render();
    const paged = [...byTestId(fixture, 'listing')!.querySelectorAll<HTMLButtonElement>('button')]
      .find((button) => button.textContent?.includes('Paginado'))!;

    paged.click();
    await settle();

    expect(form.controls.listing.value).toBe('PAGED');
  });

  it('solo ofrece búsquedas para atributos únicos que salen en las respuestas', async () => {
    const { fixture, form } = await render();
    expect(byTestId(fixture, 'lookup-a-nombre')).toBeNull();
    expect(byTestId(fixture, 'lookup-a-clave')).toBeNull();

    await toggle(fixture, 'lookup-a-email');
    expect(form.controls.lookupAttributeIds.value).toEqual(['a-email']);

    await toggle(fixture, 'lookup-a-email');
    expect(form.controls.lookupAttributeIds.value).toEqual([]);
  });

  it('una búsqueda que ya no aplica se muestra marcada para quitarla', async () => {
    const { fixture, form } = await render({ ...DEFAULT_ENTITY_API, lookupAttributeIds: ['a-nombre', 'a-nada'] });

    expect(byTestId(fixture, 'lookup-a-nombre')?.textContent).toContain('ya no admite búsqueda');
    expect(byTestId(fixture, 'lookup-a-nada')?.textContent).toContain('(atributo borrado)');

    await toggle(fixture, 'lookup-a-nombre');

    expect(form.controls.lookupAttributeIds.value).toEqual(['a-nada']);
  });

  it('sin atributos únicos explica cómo tener búsquedas', async () => {
    const { fixture } = await render(DEFAULT_ENTITY_API, []);

    expect(byTestId(fixture, 'no-lookups')).not.toBeNull();
  });

  it('muestra las rutas del servidor y, sin rutas, que no hay controlador', async () => {
    const withRoutes = await render(DEFAULT_ENTITY_API, candidates, routes);
    const first = byTestId(withRoutes.fixture, 'route-0')?.textContent ?? '';
    expect(first).toContain('GET');
    expect(first).toContain('/clientes');
    expect(byTestId(withRoutes.fixture, 'route-1')?.textContent).toContain('201');

    const without = await render();
    expect(byTestId(without.fixture, 'no-routes')).not.toBeNull();
  });
});