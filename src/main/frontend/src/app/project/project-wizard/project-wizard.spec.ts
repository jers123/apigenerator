import { HttpRequest, provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { Dependency, DependencyGroup } from "../../catalog/catalog.models";
import { DatabaseEngine } from "../../database/database.models";
import { addAttribute, addEntity } from "../../model/model-form";
import { DomainModel, ModelValidationResult } from "../../model/model.models";
import { VALIDATION_DELAY_MS } from "../model-step/model-step";
import { applyEngine, projectForm, ProjectForm, setConnectionEnabled } from "../project-form";
import { ProjectWizard } from './project-wizard';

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

  /** Grupo con el parent de Spring Boot en la versión indicada. */
  const springBoot = (version: string): DependencyGroup => {
    const parent: Dependency = {
      name: 'Spring Boot Starter Parent', groupId: 'org.springframework.boot', artifactId: 'spring-boot-starter-parent',
      version, kind: 'PARENT', mavenScope: null, gradleScope: null, includedByDefault: true, reactive: false,
      followsSpringBoot: false,
    };
    return {
      id: 'spring-boot', name: 'Spring Boot', category: 'SPRING', categoryLabel: 'Spring', selectedByDefault: true,
      requiresDatabase: false, standardDependencies: [parent], reactiveDependencies: [parent],
    };
  };

  /** Grupo del plugin de JaCoCo, que agrega la opción de cobertura. */
  const jacoco = (): DependencyGroup => {
    const plugin: Dependency = {
      name: 'JaCoCo Maven Plugin', groupId: 'org.jacoco', artifactId: 'jacoco-maven-plugin', version: '0.8.15',
      kind: 'PLUGIN', mavenScope: null, gradleScope: null, includedByDefault: true, reactive: false,
      followsSpringBoot: false,
    };
    return {
      id: 'jacoco', name: 'JaCoCo', category: 'OTHER', categoryLabel: 'Otros', selectedByDefault: false,
      requiresDatabase: false, standardDependencies: [plugin], reactiveDependencies: [plugin],
    };
  };

  /** Grupo de Spring Web Services, que agrega la API SOAP. */
  const springWebServices = (): DependencyGroup => {
    const starter: Dependency = {
      name: 'Spring Web Services', groupId: 'org.springframework.boot', artifactId: 'spring-boot-starter-webservices',
      version: null, kind: 'LIBRARY', mavenScope: 'COMPILE', gradleScope: 'IMPLEMENTATION', includedByDefault: true,
      reactive: false, followsSpringBoot: true,
    };
    return {
      id: 'spring-web-services', name: 'Spring Web Services', category: 'SPRING', categoryLabel: 'Spring',
      selectedByDefault: false, requiresDatabase: false, standardDependencies: [starter], reactiveDependencies: [starter],
    };
  };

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
   * modelo, de contenedores, de pruebas y de la API, catálogo, la primera resolución y
   * la primera validación del modelo. Hasta responderlas, la aplicación no
   * está estable y `whenStable()` no termina.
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
    flushAll('/api/v1/projects/test-groups', { suiteGroupId: 'junit-platform-suite', coverageGroupId: 'jacoco' });
    flushAll('/api/v1/projects/api-groups', { soapGroupId: 'spring-web-services', openApiGroupId: 'springdoc-openapi' });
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

  /** Proyecto con una entidad con un atributo obligatorio de fecha. */
  function withDatedEntity(): ProjectForm {
    const form = projectForm();
    const client = addEntity(form.controls.model);
    client.controls.name.setValue('Cliente');
    const birth = addAttribute(client.controls.attributes);
    birth.patchValue({ name: 'nacimiento', required: true });
    birth.controls.type.setValue('LOCAL_DATE');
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

  describe('forma de exponer las APIs', () => {
    const button = (fixture: { nativeElement: unknown }, style: string) =>
      page(fixture).querySelector<HTMLButtonElement>(`[data-testid="api-style-${style}"] button`)!;

    it('en Construcción ofrece REST, SOAP y REST y SOAP, y explica qué genera cada una', async () => {
      const form = projectForm();
      const fixture = await render(form);

      const options = [...page(fixture).querySelectorAll('[data-testid="api-style"] mat-button-toggle')]
        .map((option) => option.textContent?.trim());
      expect(options).toEqual(['REST', 'SOAP', 'REST y SOAP']);
      expect(page(fixture).querySelector('[data-testid="api-style-hint"]')?.textContent).toContain('@RestController');
      expect(page(fixture).querySelector('[data-testid="api-style-reactive-locked"]')).toBeNull();

      button(fixture, 'SOAP').click();
      await flushPending();

      expect(form.controls.basics.controls.apiStyle.value).toBe('SOAP');
      expect(page(fixture).querySelector('[data-testid="api-style-hint"]')?.textContent).toContain('WSDL');
    });

    it('en un proyecto reactivo bloquea SOAP y REST y SOAP, y explica por qué', async () => {
      const form = projectForm();
      form.controls.basics.controls.reactive.setValue(true);
      const fixture = await render(form);

      expect(button(fixture, 'REST').disabled).toBe(false);
      expect(button(fixture, 'SOAP').disabled).toBe(true);
      expect(button(fixture, 'REST_AND_SOAP').disabled).toBe(true);
      expect(page(fixture).querySelector('[data-testid="api-style-reactive-locked"]')?.textContent)
        .toContain('Spring Web Services');
    });

    it('al activar Reactivo con SOAP vuelve a REST y lo avisa; al desactivarlo quita el aviso', async () => {
      const form = projectForm();
      form.controls.basics.controls.apiStyle.setValue('REST_AND_SOAP');
      const fixture = await render(form);
      expect(page(fixture).querySelector('[data-testid="api-style-notice"]')).toBeNull();

      toggle(fixture, 'reactive').click();
      await flushPending();

      expect(form.controls.basics.controls.reactive.value).toBe(true);
      expect(form.controls.basics.controls.apiStyle.value).toBe('REST');
      expect(page(fixture).querySelector('[data-testid="api-style-notice"]')?.textContent).toContain('Se cambió a REST');

      toggle(fixture, 'reactive').click();
      await flushPending();

      expect(page(fixture).querySelector('[data-testid="api-style-notice"]')).toBeNull();
      expect(button(fixture, 'SOAP').disabled).toBe(false);
    });

    it('con SOAP, Dependencias muestra Spring Web Services incluido y bloqueado', async () => {
      const form = projectForm();
      form.controls.basics.controls.apiStyle.setValue('SOAP');
      const fixture = await render(form, [], [springWebServices()]);

      expect(checkbox(fixture, 'group-spring-web-services').checked).toBe(true);
      expect(checkbox(fixture, 'group-spring-web-services').disabled).toBe(true);
      expect(page(fixture).querySelector('[data-testid="group-spring-web-services"]')?.textContent)
        .toContain('Incluido por la API SOAP');
    });

    it('activar Reactivo con REST no cambia nada ni avisa', async () => {
      const form = projectForm();
      const fixture = await render(form);

      toggle(fixture, 'reactive').click();
      await flushPending();

      expect(form.controls.basics.controls.apiStyle.value).toBe('REST');
      expect(page(fixture).querySelector('[data-testid="api-style-notice"]')).toBeNull();
    });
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

  describe('estilo del código Java', () => {
    it('se elige en el paso Proyecto, con las novedades de la versión elegida', async () => {
      const fixture = await render();

      expect(page(fixture).querySelector('[data-testid="java-version-doc"]')?.textContent).toContain('Java 25');
      expect(checkbox(fixture, 'feature-SWITCH_PATTERNS').checked).toBe(true);
    });

    it('al bajar la versión de Java desmarca y bloquea lo que ya no aplica, y lo avisa', async () => {
      const form = projectForm();
      const fixture = await render(form);

      form.controls.basics.controls.javaVersion.setValue(17);
      await flushPending();

      expect(form.controls.options.controls.codeStyle.controls.features.value)
        .toEqual(['SEALED_EXCEPTIONS', 'TEXT_BLOCKS', 'LOCAL_VAR']);
      expect(checkbox(fixture, 'feature-SWITCH_PATTERNS').disabled).toBe(true);
      expect(page(fixture).querySelector('[data-testid="code-style-notice"]')?.textContent).toContain('Se desmarcaron');
      expect(page(fixture).querySelector('[data-testid="java-version-doc"]')?.textContent).toContain('Java 17');
    });

    it('al apagar el Javadoc en Opciones desmarca el Javadoc en Markdown', async () => {
      const form = projectForm();
      await render(form);

      form.controls.options.controls.javadoc.setValue(false);
      await flushPending();

      expect(form.controls.options.controls.codeStyle.controls.features.value).not.toContain('MARKDOWN_JAVADOC');
    });
  });

  describe('estilo de las pruebas', () => {
    it('se elige en Opciones con las pruebas activadas; sin entidades bloquea las que las necesitan', async () => {
      const fixture = await render();

      expect(checkbox(fixture, 'test-feature-DISPLAY_NAME').checked).toBe(true);
      expect(checkbox(fixture, 'test-feature-NESTED').disabled).toBe(true);
      expect(page(fixture).querySelector('[data-testid="test-feature-reason-NESTED"]')?.textContent)
        .toContain('entidad');
    });

    it('al apagar las pruebas desaparece el bloque', async () => {
      const form = projectForm();
      const fixture = await render(form);

      toggle(fixture, 'option-tests').click();
      await flushPending();

      expect(form.controls.options.controls.unitTests.value).toBe(false);
      expect(page(fixture).querySelector('[data-testid="test-feature-DISPLAY_NAME"]')).toBeNull();
    });

    it('con una entidad con obligatorios marca las recomendadas', async () => {
      const fixture = await render(withDatedEntity());

      expect(checkbox(fixture, 'test-feature-NESTED').checked).toBe(true);
      expect(checkbox(fixture, 'test-feature-PARAMETERIZED').checked).toBe(true);
      expect(checkbox(fixture, 'test-feature-ARGUMENT_CAPTOR').checked).toBe(true);
      expect(checkbox(fixture, 'test-feature-ORDERED_INTEGRATION').disabled).toBe(true);
    });

    it('con el parent del catálogo en Spring Boot 4.1 bloquea la zona horaria', async () => {
      const fixture = await render(withDatedEntity(), [], [springBoot('4.1.2')]);

      expect(checkbox(fixture, 'test-feature-DEFAULT_TIME_ZONE').disabled).toBe(true);
      expect(page(fixture).querySelector('[data-testid="test-feature-reason-DEFAULT_TIME_ZONE"]')?.textContent)
        .toContain('Spring Boot 4.2');
    });

    it('si se elige Spring Boot 4.2 en Dependencias la zona horaria se puede marcar', async () => {
      const form = withDatedEntity();
      const fixture = await render(form, [], [springBoot('4.1.2')]);

      form.controls.dependencies.controls.versions
        .setValue({ 'org.springframework.boot:spring-boot-starter-parent': '4.2.0' });
      await flushPending();

      expect(checkbox(fixture, 'test-feature-DEFAULT_TIME_ZONE').disabled).toBe(false);
    });

    it('con la cobertura marcada, Dependencias muestra JaCoCo incluido y bloqueado', async () => {
      const form = projectForm();
      form.controls.options.controls.testStyle.controls.features.setValue(['DISPLAY_NAME', 'COVERAGE']);
      const fixture = await render(form, [], [jacoco()]);

      expect(checkbox(fixture, 'group-jacoco').checked).toBe(true);
      expect(checkbox(fixture, 'group-jacoco').disabled).toBe(true);
      expect(page(fixture).querySelector('[data-testid="group-jacoco"]')?.textContent)
        .toContain('Incluido por «Cobertura con JaCoCo»');
    });

    it('al apagar las pruebas JaCoCo deja de estar incluido', async () => {
      const form = projectForm();
      form.controls.options.controls.testStyle.controls.features.setValue(['COVERAGE']);
      const fixture = await render(form, [], [jacoco()]);

      toggle(fixture, 'option-tests').click();
      await flushPending();

      expect(checkbox(fixture, 'group-jacoco').checked).toBe(false);
      expect(checkbox(fixture, 'group-jacoco').disabled).toBe(true);
      expect(form.controls.options.controls.testStyle.controls.features.value).toEqual(['COVERAGE']);
    });
  });
});