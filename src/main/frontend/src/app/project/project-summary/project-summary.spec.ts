import { HttpRequest, provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { NO_CONSTRAINTS } from "../../model/model-form";
import { DEFAULT_ERROR_RESPONSE, EMPTY_DOMAIN_MODEL, ModelDiagrams } from "../../model/model.models";
import { MermaidRenderer } from "../../shared/mermaid-renderer";
import { ProjectPlan, ProjectRequest } from "../project.models";
import { ProjectSummary } from './project-summary';

describe('ProjectSummary', () => {
  let http: HttpTestingController;

  const request: ProjectRequest = {
    metadata: { groupId: 'org.jers', artifactId: 'api', name: 'API', description: '' },
    build: { buildTool: 'GRADLE', javaVersion: 21, packaging: 'JAR', reactive: true, serverPort: 9090, container: 'DOCKER' },
    architecture: { style: 'HEXAGONAL', layout: 'SINGLE_MODULE', patterns: ['CQRS'] },
    options: {
      javadoc: true, unitTests: true, configFormat: 'PROPERTIES', diagrams: ['ENTITY_RELATIONSHIP', 'CLASS'],
      postman: { enabled: true, withEnvironment: false, statusChecks: true },
    },
    dependencyGroupIds: ['spring-web', 'springdoc', 'lombok'],
    database: { engineId: 'postgresql', host: 'localhost', port: 5432, databaseName: 'app', username: 'postgres', password: 'x' },
    testDatabase: null,
    versions: {},
    security: {
      apiAuthenticationId: 'oauth2-resource-server', browserLoginId: null, addOnIds: ['cors'],
      issuer: { type: 'OWN_SERVER', providerId: null, values: {} },
    },
    model: {
      ...EMPTY_DOMAIN_MODEL,
      audit: { createdAt: true, updatedAt: false },
      entities: [{
        id: 'e-1', name: 'Cliente', tableName: null, resourcePath: null, sequenceName: null, superclassId: null,
        attributes: [{
          id: 'a-1', name: 'nombre', columnName: null, type: { scalar: 'STRING', enumId: null },
          required: true, unique: false, constraints: NO_CONSTRAINTS,
        }],
        relations: [],
      }],
    },
  };

  const plan: ProjectPlan = {
    groupId: 'org.jers',
    artifactId: 'api',
    basePackage: 'org.jers.api',
    springBootVersion: '4.1.2',
    architecture: { style: 'HEXAGONAL', layout: 'SINGLE_MODULE', patterns: ['ADAPTER', 'CQRS'] },
    options: {
      javadoc: true, unitTests: true, configFormat: 'PROPERTIES', diagrams: ['ENTITY_RELATIONSHIP', 'CLASS'],
      postman: { enabled: true, withEnvironment: false, statusChecks: true },
    },
    container: 'DOCKER',
    persistence: 'DATABASE',
    testPersistence: 'IN_MEMORY',
    dependencies: [
      { name: 'Lombok', groupId: 'org.projectlombok', artifactId: 'lombok', kind: 'LIBRARY', mavenScope: 'PROVIDED',
        gradleScope: 'COMPILE_ONLY', version: null, managed: true },
      { name: 'Swagger UI', groupId: 'org.springdoc', artifactId: 'springdoc-openapi-starter-webmvc-ui', kind: 'LIBRARY',
        mavenScope: 'COMPILE', gradleScope: 'IMPLEMENTATION', version: '3.2.0', managed: false },
    ],
    database: { engineId: 'postgresql', jdbcUrl: 'jdbc:postgresql://localhost:5432/app', username: 'postgres' },
    testDatabase: null,
    security: {
      apiAuthentication: 'OAuth2 Resource Server', browserLogin: null, addOns: ['CORS'], issuerType: 'OWN_SERVER',
      providerName: null, issuerUri: 'http://localhost:9000', managesUsers: false,
      authorizationServerArtifactId: 'api-auth-server', authorizationServerPort: 9000,
    },
    testDatabaseChanges: [],
  };

  const diagrams: ModelDiagrams = {
    er: { source: 'erDiagram\n', nodes: [{ name: 'cliente', elementId: 'e-1' }] },
    classes: { source: 'classDiagram\n', nodes: [{ name: 'Cliente', elementId: 'e-1' }] },
  };

  /** Peticiones de diagramas, que pide la tarjeta del diagrama. */
  const isDiagrams = (call: HttpRequest<unknown>) => call.url === '/api/v1/models/diagrams';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: MermaidRenderer,
          useValue: { render: () => Promise.resolve('<svg viewBox="0 0 10 10"><g class="node" id="classId-Cliente-0"></g></svg>') },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.match(isDiagrams);
    http.verify();
  });

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  async function render(sent: ProjectRequest | null) {
    const fixture = TestBed.createComponent(ProjectSummary);
    fixture.componentRef.setInput('request', sent);
    TestBed.tick();
    await settle();
    return fixture;
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const text = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector(`[data-testid="${testId}"]`)?.textContent ?? '';

  it('antes de llegar al paso no pide el plan', async () => {
    const fixture = await render(null);

    http.expectNone('/api/v1/projects/plan');
    expect(text(fixture, 'summary-empty')).toContain('al llegar a este paso');
  });

  it('envía la petición tal cual y muestra el plan por secciones', async () => {
    const fixture = await render(request);

    const call = http.expectOne('/api/v1/projects/plan');
    expect(call.request.body).toEqual(request);
    call.flush(plan);
    await settle();

    expect(text(fixture, 'summary-project')).toContain('org.jers.api');
    expect(text(fixture, 'summary-project')).toContain('4.1.2');
    expect(text(fixture, 'summary-project')).toContain('Gradle · Java 21');
    expect(text(fixture, 'summary-architecture')).toContain('ADAPTER');
    expect(text(fixture, 'summary-data')).toContain('Base de datos');
    expect(text(fixture, 'summary-data')).toContain('En memoria (RAM)');
    expect(text(fixture, 'summary-data')).toContain('jdbc:postgresql://localhost:5432/app');
    expect(text(fixture, 'summary-options')).toContain('application.properties');
    expect(text(fixture, 'summary-dependencies')).toContain('gestionada');
    expect(text(fixture, 'summary-dependencies')).toContain('3.2.0');
    expect(text(fixture, 'summary-security')).toContain('OAuth2 Resource Server');
    expect(text(fixture, 'summary-security')).toContain('http://localhost:9000');
    expect(text(fixture, 'summary-auth-server')).toContain('api-auth-server');
    expect(page(fixture).querySelector('[data-testid="summary-test-changes"]')).toBeNull();
    expect(page(fixture).querySelector('[data-testid="summary-architecture-warnings"]')).toBeNull();
    expect(page(fixture).querySelector('[data-testid="summary-code-style"]')).toBeNull();
    expect(page(fixture).querySelector<HTMLButtonElement>('[data-testid="generate"]')!.disabled).toBe(true);
  });

  it('lista los tipos SQL que cambian en la base de pruebas', async () => {
    const fixture = await render(request);
    http.expectOne('/api/v1/projects/plan').flush({
      ...plan,
      testDatabaseChanges: [{
        severity: 'WARNING', elementId: 'a-1', location: 'Cliente › nombre',
        message: '«citext» no existe en H2 para String: se cambió por «varchar({length})»',
      }],
    });
    await settle();

    expect(text(fixture, 'summary-test-changes')).toContain('Cliente › nombre: «citext» no existe en H2');
  });

  it('muestra los avisos de la arquitectura frente al modelo', async () => {
    const fixture = await render(request);
    http.expectOne('/api/v1/projects/plan').flush({
      ...plan,
      architectureWarnings: [{
        severity: 'WARNING', elementId: null, location: 'Arquitectura',
        message: 'HEXAGONAL con 1 entidad: los puertos y adaptadores pesan más que el dominio',
      }],
    });
    await settle();

    const warnings = text(fixture, 'summary-architecture-warnings');
    expect(warnings).toContain('HEXAGONAL con 1 entidad');
    expect(text(fixture, 'summary-architecture')).toContain(warnings);
  });

  it('muestra el estilo del código del plan; con Lombok en el proyecto, las clases lo usan', async () => {
    const fixture = await render(request);
    http.expectOne('/api/v1/projects/plan').flush({
      ...plan,
      options: { ...plan.options, codeStyle: { dataClasses: 'CLASS', features: ['TEXT_BLOCKS', 'VIRTUAL_THREADS'] } },
    });
    await settle();

    expect(text(fixture, 'summary-code-style')).toContain('Clase con Lombok · text blocks, virtual threads');
  });

  it('sin Lombok las clases llevan sus métodos escritos', async () => {
    const fixture = await render(request);
    http.expectOne('/api/v1/projects/plan').flush({
      ...plan,
      dependencies: plan.dependencies.filter((dependency) => dependency.artifactId !== 'lombok'),
      options: { ...plan.options, codeStyle: { dataClasses: 'CLASS', features: [] } },
    });
    await settle();

    expect(text(fixture, 'summary-code-style')).toContain('Clase con métodos escritos · sin opciones');
  });

  it('con records muestra las características en el orden del backend', async () => {
    const fixture = await render(request);
    http.expectOne('/api/v1/projects/plan').flush({
      ...plan,
      options: { ...plan.options, codeStyle: { dataClasses: 'RECORD', features: ['MARKDOWN_JAVADOC', 'SEALED_EXCEPTIONS'] } },
    });
    await settle();

    expect(text(fixture, 'summary-code-style')).toContain('record · sealed, Javadoc ///');
  });

  it('muestra el contenedor, los diagramas y la colección Postman', async () => {
    const fixture = await render(request);
    http.expectOne('/api/v1/projects/plan').flush(plan);
    await settle();

    expect(text(fixture, 'summary-container')).toContain('Docker · Dockerfile y compose.yaml');
    expect(text(fixture, 'summary-diagrams')).toContain('Entidad‑relación, Clases');
    expect(text(fixture, 'summary-postman')).toContain('Sí · solo colección · verifica los códigos de estado');
  });

  it('muestra la forma de exponer las APIs enviada; sin ella, REST', async () => {
    const withoutStyle = await render(request);
    http.expectOne('/api/v1/projects/plan').flush(plan);
    await settle();
    expect(text(withoutStyle, 'summary-api-style').trim()).toBe('REST');

    const withBoth = await render({ ...request, build: { ...request.build, reactive: false, apiStyle: 'REST_AND_SOAP' } });
    http.expectOne('/api/v1/projects/plan').flush(plan);
    await settle();
    expect(text(withBoth, 'summary-api-style').trim()).toBe('REST y SOAP');
  });

  it('sin contenedor, diagramas ni Postman lo dice así', async () => {
    const fixture = await render(request);
    http.expectOne('/api/v1/projects/plan').flush({
      ...plan,
      container: 'NONE',
      options: { ...plan.options, diagrams: [], postman: { enabled: false, withEnvironment: true, statusChecks: true } },
    });
    await settle();

    expect(text(fixture, 'summary-container')).toContain('Sin contenedores');
    expect(text(fixture, 'summary-diagrams')).toContain('Ninguno');
    expect(text(fixture, 'summary-postman')).toContain('No');
  });

  it('resume el modelo: entidades, atributos, id, auditoría, rutas y errores de fábrica; sin enums no los menciona', async () => {
    const fixture = await render(request);
    http.expectOne('/api/v1/projects/plan').flush(plan);
    await settle();

    const model = text(fixture, 'summary-model');
    expect(model).toContain('1 · 1 atributos · 0 relaciones');
    expect(model).toContain('Long · Autoincremento (IDENTITY)');
    expect(model).toContain('En cada entidad');
    expect(model).toContain('createdAt');
    expect(text(fixture, 'summary-routes')).toContain('5 rutas (5 operaciones)');
    expect(text(fixture, 'summary-errors')).toContain('ErrorResponse · 6 campos · 8 casos activos');
    expect(text(fixture, 'summary-errors')).not.toContain('excepción');
    expect(page(fixture).querySelector('[data-testid="summary-enums"]')).toBeNull();
  });

  it('cuenta búsquedas, sub‑recursos, casos apagados y excepciones propias', async () => {
    const [entity] = request.model.entities;
    const fixture = await render({
      ...request,
      model: {
        ...request.model,
        entities: [{
          ...entity,
          attributes: [{ ...entity.attributes[0], unique: true }],
          relations: [{
            id: 'r-1', name: 'referidos', targetEntityId: 'e-1', cardinality: 'ONE_TO_MANY', required: false,
            inverseName: null, joinColumn: null, joinTable: null, subresource: true,
          }],
          api: { operations: ['LIST', 'GET'], listing: 'PAGED', lookupAttributeIds: ['a-1'] },
        }],
        errorResponse: {
          ...DEFAULT_ERROR_RESPONSE,
          className: 'ApiError',
          handlers: [
            ...DEFAULT_ERROR_RESPONSE.handlers.map((h) => (h.kind === 'NOT_FOUND' ? { ...h, enabled: false } : h)),
            {
              id: 'h-1', kind: 'CUSTOM', enabled: true, status: 422, message: 'Saldo insuficiente',
              exceptionClass: 'SaldoInsuficienteException',
            },
          ],
        },
      },
    });
    http.expectOne('/api/v1/projects/plan').flush(plan);
    await settle();

    expect(text(fixture, 'summary-routes')).toContain('4 rutas (2 operaciones, 1 búsqueda, 1 sub‑recurso)');
    expect(text(fixture, 'summary-errors')).toContain('ApiError · 6 campos · 8 casos activos · 1 excepción propia');
  });

  it('con ProblemDetail muestra el formato y las propiedades extra en lugar de la clase', async () => {
    const fixture = await render({
      ...request,
      model: { ...request.model, errorResponse: { ...DEFAULT_ERROR_RESPONSE, format: 'PROBLEM_DETAIL' } },
    });
    http.expectOne('/api/v1/projects/plan').flush(plan);
    await settle();

    const errors = text(fixture, 'summary-errors');
    expect(errors).toContain('ProblemDetail (RFC 9457) · 2 propiedades extra · 8 casos activos');
    expect(errors).not.toContain('ErrorResponse');
  });

  it('lista los enums con su número de valores', async () => {
    const fixture = await render({
      ...request,
      model: {
        ...request.model,
        enums: [
          {
            id: 'n-1', name: 'EstadoPedido', values: [
              { id: 'v-1', name: 'PENDIENTE', label: null },
              { id: 'v-2', name: 'PAGADO', label: 'Pago recibido' },
            ],
          },
          { id: 'n-2', name: 'Area', values: [{ id: 'v-3', name: 'VENTAS', label: null }] },
        ],
      },
    });
    http.expectOne('/api/v1/projects/plan').flush(plan);
    await settle();

    expect(text(fixture, 'summary-enums')).toContain('EstadoPedido (2 valores), Area (1 valor)');
  });

  it('con un tipo SQL elegido para el id lo muestra junto al tipo Java', async () => {
    const fixture = await render({
      ...request,
      model: { ...request.model, idSettings: { ...request.model.idSettings, sqlType: 'bigint' } },
    });
    http.expectOne('/api/v1/projects/plan').flush(plan);
    await settle();

    expect(text(fixture, 'summary-model')).toContain('Long (bigint) · Autoincremento (IDENTITY)');
  });

  it('muestra el diagrama con los tipos de la base de desarrollo, solo para ver', async () => {
    const fixture = await render(request);
    http.expectOne('/api/v1/projects/plan').flush(plan);
    await settle();
    await settle();

    const call = http.expectOne(isDiagrams);
    expect(call.request.params.get('engineId')).toBe('postgresql');
    call.flush(diagrams);
    await settle();
    await settle();

    const card = page(fixture).querySelector('[data-testid="summary-diagram"]')!;
    expect(card.querySelector('svg')).not.toBeNull();
    expect(card.querySelector('[data-testid="zoom-in"]')).not.toBeNull();
    expect(card.querySelector('[data-testid="copy-mermaid"]')).toBeNull();
    expect(card.querySelector('[data-testid="download-svg"]')).toBeNull();
  });

  it('sin entidades indica que el proyecto no tendrá CRUD y no muestra diagrama', async () => {
    const fixture = await render({ ...request, model: EMPTY_DOMAIN_MODEL });
    http.expectOne('/api/v1/projects/plan').flush(plan);
    await settle();

    expect(text(fixture, 'summary-model')).toContain('sin CRUD');
    expect(page(fixture).querySelector('[data-testid="summary-diagram"]')).toBeNull();
    http.expectNone(isDiagrams);
  });

  it('muestra el motivo cuando el servidor rechaza el proyecto', async () => {
    const fixture = await render(request);

    http.expectOne('/api/v1/projects/plan').flush(
      { title: 'Datos inválidos', status: 400, detail: 'Estos grupos necesitan una base de datos de desarrollo: [Spring Data]' },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle();

    expect(text(fixture, 'summary-error')).toContain('Spring Data');
  });

  it('vuelve a pedir el plan cuando llega una petición nueva', async () => {
    const fixture = await render(request);
    http.expectOne('/api/v1/projects/plan').flush(plan);
    await settle();

    fixture.componentRef.setInput('request', { ...request, versions: { 'org.projectlombok:lombok': '1.18.42' } });
    await settle();

    const call = http.expectOne('/api/v1/projects/plan');
    expect(call.request.body.versions).toEqual({ 'org.projectlombok:lombok': '1.18.42' });
    call.flush(plan);
    await settle();
  });

  it('muestra las opciones de estilo de las pruebas en el orden del backend', async () => {
    const fixture = await render(request);
    http.expectOne('/api/v1/projects/plan').flush({
      ...plan,
      options: { ...plan.options, testStyle: { features: ['COVERAGE', 'NESTED', 'DISPLAY_NAME'] } },
    });
    await settle();

    expect(text(fixture, 'summary-tests')).toContain('Sí · @DisplayName, @Nested, JaCoCo');
  });

  it('con pruebas y sin opciones de estilo lo dice así', async () => {
    const fixture = await render(request);
    http.expectOne('/api/v1/projects/plan').flush(plan);
    await settle();

    expect(text(fixture, 'summary-tests')).toContain('Sí · sin opciones');
  });

  it('sin pruebas muestra No aunque el plan traiga un estilo', async () => {
    const fixture = await render(request);
    http.expectOne('/api/v1/projects/plan').flush({
      ...plan,
      options: { ...plan.options, unitTests: false, testStyle: { features: ['DISPLAY_NAME'] } },
    });
    await settle();

    expect(text(fixture, 'summary-tests').trim()).toBe('No');
  });
});