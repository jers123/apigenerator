import { HttpRequest, provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { ProjectWizard } from './project-wizard';
import { VALIDATION_DELAY_MS } from "../model-step/model-step";
import { applyEngine, projectForm, ProjectForm, setConnectionEnabled } from "../project-form";
import { Dependency, DependencyGroup } from "../../catalog/catalog.models";
import { DatabaseEngine } from "../../database/database.models";
import { addAttribute, addEntity } from "../../model/model-form";
import { DomainModel, ModelValidationResult } from "../../model/model.models";

describe('ProjectWizard', () => {
  let http: HttpTestingController;

  const postgresql: DatabaseEngine = {
    id: 'postgresql', label: 'PostgreSQL', driverGroupId: 'postgresql-driver', embedded: false, defaultPort: 5432,
    defaultUsername: 'postgres', jdbcUrlTemplate: 'jdbc:postgresql://{host}:{port}/{database}',
    kind: 'RELATIONAL', supportsSequences: true, exampleUrl: 'jdbc:postgresql://localhost:5432/mi_base',
  };

  const mysql: DatabaseEngine = {
    ...postgresql, id: 'mysql', label: 'MySQL', driverGroupId: 'mysql-driver', defaultPort: 3306,
    defaultUsername: 'root', jdbcUrlTemplate: 'jdbc:mysql://{host}:{port}/{database}', supportsSequences: false,
  };

  const valid: ModelValidationResult = { valid: true, issues: [], entities: [], superclasses: [], relations: [] };

  const driver = (artifactId: string, reactive: boolean): Dependency => ({
    name: artifactId, groupId: 'org.postgresql', artifactId, version: null, kind: 'LIBRARY', mavenScope: 'RUNTIME',
    gradleScope: 'RUNTIME_ONLY', includedByDefault: !reactive, reactive, followsSpringBoot: false,
  });

  /** Grupo de driver de PostgreSQL con JDBC y, si se pide, R2DBC. */
  const postgresqlDriver = (withR2dbc: boolean): DependencyGroup => ({
    id: 'postgresql-driver', name: 'PostgreSQL Driver', category: 'DATABASE', categoryLabel: 'Database',
    selectedByDefault: false, requiresDatabase: false,
    standardDependencies: [driver('postgresql', false)],
    reactiveDependencies: [driver('postgresql', false), ...(withR2dbc ? [driver('r2dbc-postgresql', true)] : [])],
  });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Deja terminar las microtareas de los resource y ejecuta effects y detección de cambios. */
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  /**
   * Responde las peticiones pendientes a una ruta. Las que un `rxResource`
   * canceló al pedir otra se descartan: ya no se pueden responder.
   * @param url ruta sin parámetros
   * @param body respuesta
   */
  function flushAll(url: string, body: object): void {
    for (const call of http.match((request: HttpRequest<unknown>) => request.url === url)) {
      if (!call.cancelled) {
        call.flush(body);
      }
    }
  }

  /** Responde las validaciones del modelo, con o sin motor. */
  function flushValidations(): void {
    flushAll('/api/v1/models/validate', valid);
  }

  /** Espera la pausa de validación y responde lo que piden los pasos tras un cambio. */
  async function flushPending(): Promise<void> {
    await settle();
    flushAll('/api/v1/catalog/resolve', { groupIds: [], dependencies: [] });
    flushAll('/api/v1/versions', { artifacts: [] });
    await new Promise((resolve) => setTimeout(resolve, VALIDATION_DELAY_MS + 50));
    TestBed.tick();
    flushValidations();
    await settle();
  }

  /**
   * Crea el asistente con un formulario y responde las cargas que piden los
   * pasos al construirse: arquitecturas, motores, seguridad, grupos del
   * modelo y de contenedores, catálogo, la primera resolución y la primera
   * validación del modelo. Hasta responderlas, la aplicación no está
   * estable y `whenStable()` no termina.
   * @param form formulario a editar; por defecto, uno nuevo
   * @param engines motores registrados
   * @param groups grupos del catálogo
   */
  async function render(form: ProjectForm = projectForm(), engines: readonly DatabaseEngine[] = [],
                        groups: readonly DependencyGroup[] = []) {
    const fixture = TestBed.createComponent(ProjectWizard);
    fixture.componentRef.setInput('form', form);
    TestBed.tick();
    await settle();
    flushAll('/api/v1/architectures', { styles: [], layouts: [], patterns: [] });
    for (const call of http.match('/api/v1/databases')) {
      call.flush(engines);
    }
    for (const call of http.match('/api/v1/security/mechanisms')) {
      call.flush([]);
    }
    for (const call of http.match('/api/v1/security/identity-providers')) {
      call.flush([]);
    }
    flushAll('/api/v1/security/base', { dependencies: [] });
    flushAll('/api/v1/models/dependency-groups', { persistenceGroupId: 'spring-data', validationGroupId: 'validation' });
    flushAll('/api/v1/projects/container-groups',
      { dockerComposeGroupId: 'docker-compose', testcontainersGroupId: 'testcontainers' });
    flushAll('/api/v1/catalog', { groups });
    await settle();
    flushAll('/api/v1/catalog/resolve', { groupIds: [], dependencies: [] });
    flushAll('/api/v1/versions', { artifacts: [] });
    await new Promise((resolve) => setTimeout(resolve, VALIDATION_DELAY_MS + 50));
    TestBed.tick();
    flushValidations();
    await settle();
    return fixture;
  }

  /** Proyecto con PostgreSQL de desarrollo, reactivo o no. */
  function withPostgresql(reactive: boolean): ProjectForm {
    const form = projectForm();
    const databases = form.controls.databases.controls;
    databases.useDatabase.setValue(true);
    setConnectionEnabled(databases.database, true, undefined);
    applyEngine(databases.database, postgresql);
    databases.database.controls.username.setValue('postgres');
    form.controls.basics.controls.reactive.setValue(reactive);
    return form;
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const selectedStep = (fixture: { nativeElement: unknown }) =>
    page(fixture).querySelector('.mat-step-header[aria-selected="true"]')?.textContent ?? '';
  const checkbox = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<HTMLInputElement>(`[data-testid="${testId}"] input[type="checkbox"]`)!;
  const toggle = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<HTMLButtonElement>(`[data-testid="${testId}"] button[role="switch"]`)!;

  /**
   * Escribe en un campo como lo haría el usuario.
   * @param input campo
   * @param value texto
   */
  function type(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  it('empieza en el paso Proyecto y muestra el paso Arquitectura', async () => {
    const fixture = await render();

    expect(selectedStep(fixture)).toContain('Proyecto');
    expect(page(fixture).textContent).toContain('Arquitectura');
  });

  it('muestra lo que trae el formulario recibido, como un borrador', async () => {
    const form = projectForm();
    form.controls.basics.patchValue({ groupId: 'org.jers', artifactId: 'api-ventas' });

    const fixture = await render(form);

    expect(page(fixture).querySelector<HTMLInputElement>('[data-testid="group-id"]')!.value).toBe('org.jers');
    expect(page(fixture).querySelector('[data-testid="base-package"]')?.textContent).toContain('org.jers.apiventas');
  });

  it('muestra el paquete base y lo actualiza al escribir', async () => {
    const fixture = await render();
    expect(page(fixture).querySelector('[data-testid="base-package"]')?.textContent).toContain('com.example.demo');

    type(page(fixture).querySelector<HTMLInputElement>('[data-testid="artifact-id"]')!, 'api-clientes');
    await fixture.whenStable();

    expect(page(fixture).querySelector('[data-testid="base-package"]')?.textContent)
      .toContain('com.example.apiclientes');
  });

  it('no avanza mientras el paso Proyecto tenga errores', async () => {
    const fixture = await render();
    type(page(fixture).querySelector<HTMLInputElement>('[data-testid="group-id"]')!, 'Org.Jers');
    await fixture.whenStable();

    page(fixture).querySelector<HTMLButtonElement>('[data-testid="next-basics"]')!.click();
    await fixture.whenStable();

    expect(selectedStep(fixture)).toContain('Proyecto');
  });

  it('avanza a Arquitectura con el paso Proyecto válido', async () => {
    const fixture = await render();

    page(fixture).querySelector<HTMLButtonElement>('[data-testid="next-basics"]')!.click();
    await fixture.whenStable();

    expect(selectedStep(fixture)).toContain('Arquitectura');
  });

  it('tiene los ocho pasos en orden, con Modelo entre Seguridad y Dependencias', async () => {
    const fixture = await render();

    const labels = [...page(fixture).querySelectorAll('.mat-step-label')].map((label) => label.textContent?.trim());
    expect(labels).toEqual([
      'Proyecto', 'Arquitectura', 'Bases de datos', 'Seguridad', 'Modelo', 'Dependencias', 'Opciones', 'Resumen',
    ]);
  });

  it('con un modelo válido no muestra el aviso de errores', async () => {
    const fixture = await render();

    expect(page(fixture).querySelector('[data-testid="model-invalid"]')).toBeNull();
  });

  it('en un proyecto reactivo avisa en el paso Proyecto si el driver de la base no tiene R2DBC', async () => {
    const fixture = await render(withPostgresql(true), [postgresql], [postgresqlDriver(false)]);

    const warning = page(fixture).querySelector('[data-testid="reactive-driver-warning"]')?.textContent ?? '';
    expect(warning).toContain('Base de desarrollo');
    expect(warning).toContain('PostgreSQL');
    expect(warning).toContain('R2DBC');
  });

  it('con JDBC y R2DBC el proyecto reactivo no tiene aviso', async () => {
    const fixture = await render(withPostgresql(true), [postgresql], [postgresqlDriver(true)]);

    expect(page(fixture).querySelector('[data-testid="reactive-driver-warning"]')).toBeNull();
  });

  it('un proyecto no reactivo solo necesita JDBC', async () => {
    const fixture = await render(withPostgresql(false), [postgresql], [postgresqlDriver(false)]);

    expect(page(fixture).querySelector('[data-testid="reactive-driver-warning"]')).toBeNull();
  });

  it('en Construcción ofrece Ninguno, Docker y Podman, y al elegir uno anuncia sus archivos', async () => {
    const form = projectForm();
    const fixture = await render(form);

    const options = [...page(fixture).querySelectorAll('[data-testid="container"] mat-button-toggle')]
      .map((option) => option.textContent?.trim());
    expect(options).toEqual(['Ninguno', 'Docker', 'Podman']);
    expect(page(fixture).querySelector('[data-testid="container-hint"]')).toBeNull();

    page(fixture).querySelector<HTMLButtonElement>('[data-testid="container-PODMAN"] button')!.click();
    await settle();

    expect(form.controls.basics.controls.container.value).toBe('PODMAN');
    expect(page(fixture).querySelector('[data-testid="container-hint"]')?.textContent).toContain('Containerfile');
  });

  it('sin base de desarrollo deshabilita el diagrama entidad‑relación y lo explica', async () => {
    const fixture = await render();

    expect(checkbox(fixture, 'diagram-ENTITY_RELATIONSHIP').disabled).toBe(true);
    expect(checkbox(fixture, 'diagram-ENTITY_RELATIONSHIP').checked).toBe(false);
    expect(checkbox(fixture, 'diagram-CLASS').checked).toBe(true);
    expect(checkbox(fixture, 'diagram-SEQUENCE').checked).toBe(false);
    expect(page(fixture).querySelector('[data-testid="diagram-er-locked"]')).not.toBeNull();
  });

  it('con base de desarrollo el entidad‑relación viene marcado y se puede desmarcar', async () => {
    const form = withPostgresql(false);
    const fixture = await render(form, [postgresql], [postgresqlDriver(false)]);

    expect(checkbox(fixture, 'diagram-ENTITY_RELATIONSHIP').disabled).toBe(false);
    expect(checkbox(fixture, 'diagram-ENTITY_RELATIONSHIP').checked).toBe(true);

    checkbox(fixture, 'diagram-ENTITY_RELATIONSHIP').click();
    checkbox(fixture, 'diagram-PACKAGE').click();
    await settle();

    expect(form.controls.options.controls.diagrams.value).toEqual(['CLASS', 'PACKAGE']);
  });

  it('sin entidades deshabilita la colección Postman y lo explica', async () => {
    const fixture = await render();

    expect(toggle(fixture, 'option-postman').disabled).toBe(true);
    expect(page(fixture).querySelector('[data-testid="option-postman-locked"]')).not.toBeNull();
    expect(page(fixture).querySelector('[data-testid="postman-options"]')).toBeNull();
  });

  it('con entidades activa Postman y muestra sus opciones', async () => {
    const form = projectForm();
    addEntity(form.controls.model).controls.name.setValue('Cliente');
    const fixture = await render(form);

    toggle(fixture, 'option-postman').click();
    await settle();

    expect(form.controls.options.controls.postman.controls.enabled.value).toBe(true);
    expect(page(fixture).querySelector('[data-testid="postman-options"]')).not.toBeNull();

    page(fixture).querySelector<HTMLButtonElement>('[data-testid="postman-collection-only"] button')!.click();
    await settle();

    expect(form.controls.options.controls.postman.controls.withEnvironment.value).toBe(false);
  });

  it('al cambiar el motor de desarrollo ajusta los tipos SQL elegidos y lo avisa en el paso Modelo', async () => {
    const form = withPostgresql(false);
    const entity = addEntity(form.controls.model);
    entity.controls.name.setValue('Cliente');
    const bio = addAttribute(entity.controls.attributes);
    bio.controls.name.setValue('bio');
    bio.controls.sqlType.setValue('text');
    const fixture = await render(form, [postgresql, mysql], [postgresqlDriver(false)]);

    applyEngine(form.controls.databases.controls.database, mysql);
    await settle();

    const call = http.expectOne((request) => request.url === '/api/v1/models/fit');
    expect(call.request.params.get('engineId')).toBe('mysql');
    const sent = call.request.body as DomainModel;
    call.flush({
      model: {
        ...sent,
        entities: sent.entities.map((e) => ({ ...e, attributes: e.attributes.map((a) => ({ ...a, sqlType: 'longtext' })) })),
      },
      changes: [{
        severity: 'WARNING', elementId: bio.controls.id.value, location: 'Cliente › bio',
        message: '«text» no existe en MySQL para String: se cambió por «longtext»',
      }],
    });
    await settle();

    expect(bio.controls.sqlType.value).toBe('longtext');
    expect(page(fixture).querySelector('[data-testid="sql-type-changes"]')?.textContent).toContain('«longtext»');
    await flushPending();
  });

  it('sin tipos SQL elegidos, cambiar el motor de desarrollo no pide el ajuste', async () => {
    const form = withPostgresql(false);
    await render(form, [postgresql, mysql], [postgresqlDriver(false)]);

    applyEngine(form.controls.databases.controls.database, mysql);
    await settle();

    http.expectNone((request) => request.url === '/api/v1/models/fit');
    await flushPending();
  });
});