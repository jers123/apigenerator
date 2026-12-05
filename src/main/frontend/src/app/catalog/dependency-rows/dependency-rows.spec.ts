import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { FormArray } from "@angular/forms";
import { DependencyDefinition } from "../catalog.models";
import { dependencyForm, DependencyForm } from "../group-editor/group-form";
import { DependencyRows } from "./dependency-rows";

describe('DependencyRows', () => {
  let http: HttpTestingController;

  const starter: DependencyDefinition = {
    name: 'Spring Security', groupId: 'org.springframework.boot', artifactId: 'spring-boot-starter-security',
    version: null, kind: 'LIBRARY', mavenScope: 'COMPILE', gradleScope: 'IMPLEMENTATION',
    includedByDefault: true, reactive: false,
  };
  const plugin: DependencyDefinition = {
    name: 'Dependency Management Plugin', groupId: 'io.spring.gradle', artifactId: 'dependency-management-plugin',
    version: null, kind: 'PLUGIN', mavenScope: null, gradleScope: null, gradlePluginId: null,
    includedByDefault: true, reactive: false,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  async function render(rows: FormArray<DependencyForm>, allowEmpty = false, pluginIdRequired = false) {
    const fixture = TestBed.createComponent(DependencyRows);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('allowEmpty', allowEmpty);
    fixture.componentRef.setInput('pluginIdRequired', pluginIdRequired);
    TestBed.tick();
    await settle();
    return fixture;
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;

  it('pinta una fila por dependencia y consulta sus versiones', async () => {
    const rows = new FormArray([dependencyForm(starter)]);
    const fixture = await render(rows);

    const call = http.expectOne('/api/v1/versions');
    expect(call.request.body).toEqual({
      artifacts: [{ groupId: 'org.springframework.boot', artifactId: 'spring-boot-starter-security' }],
    });
    call.flush({ artifacts: [] });
    await settle();

    expect(page(fixture).querySelectorAll('[data-testid^="dependency-"]').length).toBe(1);
  });

  it('agrega filas en la lista recibida y no deja quitar la última', async () => {
    const rows = new FormArray([dependencyForm()]);
    const fixture = await render(rows);
    const remove = () => page(fixture).querySelector<HTMLButtonElement>('[data-testid="remove-0"]')!;

    expect(remove().disabled).toBe(true);

    page(fixture).querySelector<HTMLButtonElement>('[data-testid="add-dependency"]')!.click();
    await settle();

    expect(rows.length).toBe(2);
    expect(remove().disabled).toBe(false);
  });

  it('con allowEmpty deja quitar la última y muestra que no hay dependencias', async () => {
    const rows = new FormArray([dependencyForm()]);
    const fixture = await render(rows, true);

    page(fixture).querySelector<HTMLButtonElement>('[data-testid="remove-0"]')!.click();
    await settle();

    expect(rows.length).toBe(0);
    expect(page(fixture).querySelector('[data-testid="no-dependencies"]')).not.toBeNull();
  });

  it('el campo de id de Gradle solo aparece en los plugins', async () => {
    const rows = new FormArray([dependencyForm(starter), dependencyForm(plugin)]);
    const fixture = await render(rows);
    http.expectOne('/api/v1/versions').flush({ artifacts: [] });
    await settle();

    expect(page(fixture).querySelector('[data-testid="gradle-plugin-id-0"]')).toBeNull();
    expect(page(fixture).querySelector('[data-testid="gradle-plugin-id-1"]')).not.toBeNull();
  });

  it('avisa del plugin sin id solo cuando se exige', async () => {
    const rows = new FormArray([dependencyForm(plugin)]);
    const fixture = await render(rows, false, true);
    http.expectOne('/api/v1/versions').flush({ artifacts: [] });
    await settle();

    expect(page(fixture).querySelector('[data-testid="plugin-id-required-0"]')).not.toBeNull();

    fixture.componentRef.setInput('pluginIdRequired', false);
    await settle();

    expect(page(fixture).querySelector('[data-testid="plugin-id-required-0"]')).toBeNull();
  });

  it('un id con formato inválido muestra el error de la fila', async () => {
    const rows = new FormArray([dependencyForm({ ...plugin, gradlePluginId: 'io..spring' })]);
    const fixture = await render(rows);
    http.expectOne('/api/v1/versions').flush({ artifacts: [] });
    await settle();

    expect(page(fixture).querySelector('[data-testid="plugin-id-error-0"]')).not.toBeNull();
  });
});