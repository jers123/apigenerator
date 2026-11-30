import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { EngineAdmin } from "./engine-admin";
import { ANSI_COLUMN_TYPES } from "../column-types.testing";
import { DatabaseEngine, SqlType } from "../database.models";
import { GroupDefinition } from "../../catalog/catalog.models";

describe('EngineAdmin', () => {
  let http: HttpTestingController;

  /** Tipos de PostgreSQL ya en orden alfabético, como los envía el servidor. */
  const postgresqlTypes: SqlType[] = [
    { template: 'bigint', javaType: 'LONG', defaultType: true, idCapable: true },
    { template: 'text', javaType: 'STRING', defaultType: false, idCapable: false },
    { template: 'uuid', javaType: 'UUID', defaultType: true, idCapable: true },
    { template: 'varchar({length})', javaType: 'STRING', defaultType: true, idCapable: true },
  ];
  const postgresql: DatabaseEngine = {
    id: 'postgresql', label: 'PostgreSQL', driverGroupId: 'postgresql-driver', embedded: false, defaultPort: 5432,
    defaultUsername: 'postgres', jdbcUrlTemplate: 'jdbc:postgresql://{host}:{port}/{database}',
    kind: 'RELATIONAL', supportsSequences: true, columnTypes: { ...ANSI_COLUMN_TYPES, UUID: 'uuid' },
    sqlTypes: postgresqlTypes, testcontainersModule: 'org.testcontainers:testcontainers-postgresql',
    exampleUrl: 'jdbc:postgresql://localhost:5432/mi_base',
  };
  const driver: GroupDefinition = {
    id: 'postgresql-driver', name: 'PostgreSQL Driver', category: 'DATABASE', selectedByDefault: false, requiresDatabase: false,
    dependencies: [{ name: 'PostgreSQL JDBC', groupId: 'org.postgresql', artifactId: 'postgresql', version: null,
      kind: 'LIBRARY', mavenScope: 'RUNTIME', gradleScope: 'RUNTIME_ONLY', includedByDefault: true, reactive: false }],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Deja terminar las microtareas de los resource y ejecuta effects y detección de cambios. */
  async function settle(times = 3): Promise<void> {
    for (let i = 0; i < times; i++) {
      await new Promise((resolve) => setTimeout(resolve));
      TestBed.tick();
    }
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const byTestId = <T extends HTMLElement = HTMLElement>(fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<T>(`[data-testid="${testId}"]`);
  const click = (fixture: { nativeElement: unknown }, testId: string) => byTestId(fixture, testId)!.click();

  /** Responde todas las consultas de versiones que haya hecho el editor del driver. */
  function flushVersions(): void {
    for (const call of http.match('/api/v1/versions')) {
      call.flush({ artifacts: [] });
    }
  }

  /** Crea la pantalla y responde la lista de motores y los tipos ANSI. */
  async function render() {
    const fixture = TestBed.createComponent(EngineAdmin);
    TestBed.tick();
    http.expectOne('/api/v1/databases').flush([postgresql]);
    http.expectOne('/api/v1/databases/default-column-types').flush(ANSI_COLUMN_TYPES);
    await settle();
    return fixture;
  }

  /** Abre PostgreSQL y responde la carga de su driver. */
  async function openPostgresql(fixture: { nativeElement: unknown }) {
    click(fixture, 'edit-postgresql');
    await settle();
    http.expectOne('/api/v1/catalog/groups/postgresql-driver').flush(driver);
    await settle();
    flushVersions();
    await settle();
  }

  /** Abre un motor nuevo. */
  async function openNew(fixture: { nativeElement: unknown }) {
    click(fixture, 'new-engine');
    await settle();
    flushVersions();
    await settle();
  }

  /**
   * Escribe en un campo como lo haría el usuario.
   * @param input campo
   * @param value texto
   */
  function type(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  it('lista los motores con su URL de ejemplo', async () => {
    const fixture = await render();

    expect(byTestId(fixture, 'edit-postgresql')?.textContent).toContain('jdbc:postgresql://localhost:5432/mi_base');
  });

  it('abrir un motor no pide sugerencias de tipos SQL', async () => {
    const fixture = await render();
    await openPostgresql(fixture);

    http.expectNone((req) => req.url.includes('sql-type-options'));
  });

  it('edita un motor y lo guarda con PUT junto con su driver, tipo, secuencias, tabla de tipos SQL y módulo', async () => {
    const fixture = await render();
    await openPostgresql(fixture);

    click(fixture, 'save');
    await settle(1);

    const call = http.expectOne('/api/v1/databases/postgresql');
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual({
      id: 'postgresql', label: 'PostgreSQL', embedded: false, defaultPort: 5432, defaultUsername: 'postgres',
      jdbcUrlTemplate: 'jdbc:postgresql://{host}:{port}/{database}', driverGroup: driver,
      kind: 'RELATIONAL', supportsSequences: true, sqlTypes: postgresqlTypes,
      testcontainersModule: 'org.testcontainers:testcontainers-postgresql',
    });
    call.flush(postgresql);
    await settle();
    http.expectOne('/api/v1/databases').flush([postgresql]);
    await settle();

    expect(byTestId(fixture, 'notice')?.textContent).toContain('guardado');
  });

  it('muestra el módulo de Testcontainers; un módulo inválido no se envía', async () => {
    const fixture = await render();
    await openPostgresql(fixture);
    const input = byTestId<HTMLInputElement>(fixture, 'engine-testcontainers')!;
    expect(input.value).toBe('org.testcontainers:testcontainers-postgresql');

    type(input, 'testcontainers-postgresql');
    click(fixture, 'save');
    await settle();

    http.expectNone('/api/v1/databases/postgresql');
    expect(byTestId(fixture, 'save-error')?.textContent).toContain('Revisa');
  });

  it('muestra la casilla de secuencias marcada según el motor', async () => {
    const fixture = await render();
    await openPostgresql(fixture);

    expect(byTestId(fixture, 'engine-sequences')!.querySelector('input')!.checked).toBe(true);
  });

  it('ofrece el tipo de documentos deshabilitado', async () => {
    const fixture = await render();
    await openNew(fixture);

    document.querySelector<HTMLElement>('[data-testid="engine-kind"] .mat-mdc-select-trigger')!.click();
    await settle();
    const options = [...document.querySelectorAll<HTMLElement>('mat-option')];

    expect(options.map((o) => o.textContent?.trim())).toEqual(['Relacional (SQL)', 'Documentos (NoSQL) (próximamente)']);
    expect(options[1].getAttribute('aria-disabled')).toBe('true');
  });

  it('el id del motor y el de su driver quedan fijos al editar, y la categoría es DATABASE', async () => {
    const fixture = await render();
    await openPostgresql(fixture);

    expect(byTestId<HTMLInputElement>(fixture, 'engine-id')!.readOnly).toBe(true);
    expect(byTestId<HTMLInputElement>(fixture, 'group-id')!.readOnly).toBe(true);
    expect(byTestId(fixture, 'group-category-fixed')?.textContent).toContain('Database');
  });

  it('muestra el detalle cuando el servidor rechaza el cambio', async () => {
    const fixture = await render();
    await openPostgresql(fixture);

    click(fixture, 'save');
    await settle(1);
    http.expectOne('/api/v1/databases/postgresql').flush(
      { title: 'Datos inválidos', status: 400, detail: "El grupo 'postgresql-driver' ya es el driver del motor 'otro'" },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle();

    expect(byTestId(fixture, 'save-error')?.textContent).toContain('ya es el driver');
  });

  it('no envía un motor nuevo incompleto', async () => {
    const fixture = await render();
    await openNew(fixture);

    click(fixture, 'save');
    await settle();

    http.expectNone('/api/v1/databases');
    expect(byTestId(fixture, 'save-error')?.textContent).toContain('Revisa');
  });

  it('un motor embebido no pide puerto ni módulo de Testcontainers', async () => {
    const fixture = await render();
    await openNew(fixture);
    expect(byTestId(fixture, 'engine-port')).not.toBeNull();
    expect(byTestId(fixture, 'engine-testcontainers')).not.toBeNull();

    byTestId(fixture, 'engine-embedded')!.querySelector('input')!.click();
    await settle();

    expect(byTestId(fixture, 'engine-port')).toBeNull();
    expect(byTestId(fixture, 'engine-testcontainers')).toBeNull();
  });

  it('muestra la tabla de tipos SQL del motor en orden alfabético, con un ejemplo armado', async () => {
    const fixture = await render();
    await openPostgresql(fixture);

    expect(byTestId<HTMLInputElement>(fixture, 'sql-type-template-0')!.value).toBe('bigint');
    expect(byTestId<HTMLInputElement>(fixture, 'sql-type-template-2')!.value).toBe('uuid');
    expect(byTestId(fixture, 'sql-type-example-3')?.textContent).toContain('varchar(255)');
  });

  it('un motor nuevo arranca con la tabla vacía y "Cargar tipos ANSI" la llena en orden alfabético', async () => {
    const fixture = await render();
    await openNew(fixture);
    expect(byTestId(fixture, 'no-sql-types')).not.toBeNull();

    click(fixture, 'load-ansi');
    await settle();

    expect(byTestId<HTMLInputElement>(fixture, 'sql-type-template-0')!.value).toBe('bigint');
    expect(byTestId<HTMLInputElement>(fixture, 'sql-type-template-21')!.value).toBe('varchar({length})');
    expect(byTestId(fixture, 'sql-type-template-22')).toBeNull();
  });

  it('"Cargar tipos ANSI" reemplaza la tabla de un motor', async () => {
    const fixture = await render();
    await openPostgresql(fixture);

    click(fixture, 'load-ansi');
    await settle();

    expect(byTestId<HTMLInputElement>(fixture, 'sql-type-template-1')!.value).toBe('boolean');
    expect(byTestId<HTMLInputElement>(fixture, 'sql-type-template-20')!.value).toBe('varbinary({length})');
  });

  it('un tipo SQL con un marcador desconocido no se envía y explica cuál es', async () => {
    const fixture = await render();
    await openPostgresql(fixture);

    type(byTestId<HTMLInputElement>(fixture, 'sql-type-template-3')!, 'varchar({size})');
    click(fixture, 'save');
    await settle();

    http.expectNone('/api/v1/databases/postgresql');
    expect(byTestId(fixture, 'save-error')?.textContent).toContain('Revisa');
    expect(byTestId(fixture, 'sql-type-error-3')?.textContent).toContain('{size}');
  });

  it('enlaza la tabla de equivalencias con formato, en una pestaña nueva', async () => {
    const fixture = await render();
    await openPostgresql(fixture);

    const link = byTestId(fixture, 'types-doc')!;
    expect(link.getAttribute('href')).toBe('/docs/tipos-datos-sql-java');
    expect(link.getAttribute('target')).toBe('_blank');
  });
});