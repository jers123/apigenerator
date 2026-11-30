import { TestBed } from "@angular/core/testing";
import { ConnectionFields } from "./connection-fields";
import { ConnectionForm, projectForm, setConnectionEnabled } from "../project-form";
import { DatabaseEngine } from "../../database/database.models";
import { DriverSupport } from "../../database/driver-support";

describe('ConnectionFields', () => {
  const postgresql: DatabaseEngine = {
    id: 'postgresql', label: 'PostgreSQL', driverGroupId: 'postgresql-driver', embedded: false, defaultPort: 5432,
    defaultUsername: 'postgres', jdbcUrlTemplate: 'jdbc:postgresql://{host}:{port}/{database}',
    kind: 'RELATIONAL', supportsSequences: true, exampleUrl: 'jdbc:postgresql://localhost:5432/mi_base',
  };
  const h2: DatabaseEngine = {
    id: 'h2', label: 'H2', driverGroupId: 'h2-database', embedded: true, defaultPort: null,
    defaultUsername: 'sa', jdbcUrlTemplate: 'jdbc:h2:mem:{database}',
    kind: 'RELATIONAL', supportsSequences: true, exampleUrl: 'jdbc:h2:mem:mi_base',
  };

  /** Conexión de desarrollo habilitada y sin motor, como la deja el paso al activarla. */
  function enabledConnection(): ConnectionForm {
    const connection = projectForm().controls.databases.controls.database;
    setConnectionEnabled(connection, true, undefined);
    return connection;
  }

  /** Crea el componente con sus tres inputs obligatorios y, si se dan, el modo y los drivers. */
  async function render(connection: ConnectionForm, reactive = false,
                        supports: ReadonlyMap<string, DriverSupport> | null = null) {
    const fixture = TestBed.createComponent(ConnectionFields);
    fixture.componentRef.setInput('connection', connection);
    fixture.componentRef.setInput('engines', [postgresql, h2]);
    fixture.componentRef.setInput('testIdPrefix', 'database');
    fixture.componentRef.setInput('reactive', reactive);
    fixture.componentRef.setInput('supports', supports);
    await fixture.whenStable();
    return fixture;
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;

  async function openEngines(fixture: { whenStable(): Promise<unknown> }): Promise<string[]> {
    document.querySelector<HTMLElement>('[data-testid="database-engine"] .mat-mdc-select-trigger')!.click();
    await fixture.whenStable();
    return [...document.querySelectorAll('mat-option')].map((o) => o.textContent?.trim() ?? '');
  }

  async function chooseEngine(fixture: { whenStable(): Promise<unknown> }, label: string): Promise<void> {
    await openEngines(fixture);
    [...document.querySelectorAll<HTMLElement>('mat-option')].find((o) => o.textContent?.includes(label))!.click();
    await fixture.whenStable();
  }

  it('sin motor elegido no muestra URL JDBC', async () => {
    const fixture = await render(enabledConnection());

    expect(page(fixture).querySelector('[data-testid="database-url"]')).toBeNull();
  });

  it('al elegir un motor con servidor copia sus valores y muestra la URL', async () => {
    const connection = enabledConnection();
    const fixture = await render(connection);

    await chooseEngine(fixture, 'PostgreSQL');

    expect(connection.getRawValue()).toMatchObject({ engineId: 'postgresql', port: 5432, username: 'postgres' });
    expect(page(fixture).querySelector('[data-testid="database-host"]')).not.toBeNull();
    expect(page(fixture).querySelector('[data-testid="database-url"]')?.textContent)
      .toContain('jdbc:postgresql://localhost:5432/app');
  });

  it('al elegir un motor embebido oculta servidor y puerto', async () => {
    const connection = enabledConnection();
    const fixture = await render(connection);

    await chooseEngine(fixture, 'H2');

    expect(page(fixture).querySelector('[data-testid="database-host"]')).toBeNull();
    expect(page(fixture).querySelector('[data-testid="database-port"]')).toBeNull();
    expect(page(fixture).querySelector('[data-testid="database-url"]')?.textContent).toContain('jdbc:h2:mem:app');
  });

  it('marca embebido en el nombre del motor dentro del selector', async () => {
    const fixture = await render(enabledConnection());

    expect(await openEngines(fixture)).toEqual(['PostgreSQL', 'H2 (embebida)']);
  });

  it('indica en el selector lo que le falta al driver de cada motor para el proyecto', async () => {
    const supports = new Map<string, DriverSupport>([
      ['postgresql', { jdbc: true, r2dbc: false }],
      ['h2', { jdbc: true, r2dbc: true }],
    ]);

    const reactive = await render(enabledConnection(), true, supports);
    expect(await openEngines(reactive)).toEqual(['PostgreSQL · sin R2DBC', 'H2 (embebida)']);
  });

  it('en un proyecto no reactivo solo marca los motores sin JDBC', async () => {
    const supports = new Map<string, DriverSupport>([
      ['postgresql', { jdbc: true, r2dbc: false }],
      ['h2', { jdbc: false, r2dbc: true }],
    ]);

    const fixture = await render(enabledConnection(), false, supports);
    expect(await openEngines(fixture)).toEqual(['PostgreSQL', 'H2 (embebida) · sin JDBC']);
  });
});