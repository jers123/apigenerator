import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { ModelStep, VALIDATION_DELAY_MS } from "./model-step";
import { DatabaseEngine } from "../../database/database.models";
import { modelForm, NO_CONSTRAINTS } from "../../model/model-form";
import { Attribute, DomainModel, EMPTY_DOMAIN_MODEL, Entity, ModelDiagrams, ModelIssue, ModelValidationResult } from "../../model/model.models";
import { MermaidRenderer } from "../../shared/mermaid-renderer";

describe('ModelStep', () => {
  let http: HttpTestingController;

  const attribute = (id: string, name: string): Attribute => ({
    id,
    name,
    columnName: null,
    type: { scalar: 'STRING', enumId: null },
    required: true,
    unique: false,
    constraints: NO_CONSTRAINTS,
  });

  const entity = (id: string, name: string, extra: Partial<Entity> = {}): Entity => ({
    id,
    name,
    tableName: null,
    resourcePath: null,
    sequenceName: null,
    superclassId: null,
    attributes: [],
    relations: [],
    ...extra,
  });

  /** Cliente y Pedido, con Pedido N‑1 Cliente; Auditable (activo) ← Documento. */
  const model: DomainModel = {
    ...EMPTY_DOMAIN_MODEL,
    superclasses: [
      { id: 's-auditable', name: 'Auditable', parentId: null, attributes: [attribute('a-activo', 'activo')] },
      { id: 's-documento', name: 'Documento', parentId: 's-auditable', attributes: [] },
    ],
    entities: [
      entity('e-cliente', 'Cliente', { attributes: [attribute('a-nombre', 'nombre')] }),
      entity('e-pedido', 'Pedido', {
        superclassId: 's-documento',
        relations: [
          {
            id: 'r-cliente',
            name: 'cliente',
            targetEntityId: 'e-cliente',
            cardinality: 'MANY_TO_ONE',
            required: true,
            inverseName: null,
            joinColumn: null,
            joinTable: null,
          },
        ],
      }),
    ],
  };

  /** El mismo modelo con el enum Estado, usado por Cliente › estado. */
  const withEnum: DomainModel = {
    ...model,
    entities: [
      entity('e-cliente', 'Cliente', {
        attributes: [
          attribute('a-nombre', 'nombre'),
          { ...attribute('a-estado', 'estado'), type: { scalar: null, enumId: 'n-estado' } },
        ],
      }),
      model.entities[1],
    ],
    enums: [{ id: 'n-estado', name: 'Estado', values: [{ id: 'v-activo', name: 'ACTIVO', label: null }] }],
  };

  /** PostgreSQL: dos textos y un entero sirven como id; text y numeric(19,0) no. */
  const postgresql: DatabaseEngine = {
    id: 'postgresql', label: 'PostgreSQL', driverGroupId: 'postgresql-driver', embedded: false, defaultPort: 5432,
    defaultUsername: 'postgres', jdbcUrlTemplate: '', kind: 'RELATIONAL', supportsSequences: true, exampleUrl: '',
    sqlTypes: [
      { template: 'bigint', javaType: 'LONG', defaultType: true, idCapable: true },
      { template: 'char({length})', javaType: 'STRING', defaultType: false, idCapable: true },
      { template: 'numeric(19,0)', javaType: 'LONG', defaultType: false, idCapable: false },
      { template: 'text', javaType: 'STRING', defaultType: false, idCapable: false },
      { template: 'varchar({length})', javaType: 'STRING', defaultType: true, idCapable: true },
    ],
  };

  const valid: ModelValidationResult = { valid: true, issues: [], entities: [], superclasses: [], relations: [] };

  const withNameError: ModelValidationResult = {
    ...valid,
    valid: false,
    issues: [{ severity: 'ERROR', elementId: 'a-nombre', location: 'Cliente › nombre', message: 'Nombre repetido' }],
  };

  const diagrams: ModelDiagrams = {
    er: { source: 'erDiagram\n', nodes: [{ name: 'cliente', elementId: 'e-cliente' }] },
    classes: {
      source: 'classDiagram\n',
      nodes: [{ name: 'Cliente', elementId: 'e-cliente' }, { name: 'Auditable', elementId: 's-auditable' }],
    },
  };

  /** SVG falso con una clase por cada elemento del diagrama de clases. */
  const fakeSvg = (source: string) => source.startsWith('classDiagram')
    ? '<svg viewBox="0 0 200 100"><g class="node" id="classId-Cliente-0"></g><g class="node" id="classId-Auditable-1"></g></svg>'
    : '<svg viewBox="0 0 200 100"><g class="node" id="entity-cliente-0"></g></svg>';

  /** Entradas opcionales del paso. */
  interface Inputs {
    readonly engineId?: string | null;
    readonly engine?: DatabaseEngine | null;
    readonly sqlTypeChanges?: readonly ModelIssue[];
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MermaidRenderer, useValue: { render: (source: string) => Promise.resolve(fakeSvg(source)) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  /**
   * Espera la pausa de validación y contesta todas las validaciones pendientes.
   * @returns el motor que pidió cada validación
   */
  async function validated(result: ModelValidationResult = valid): Promise<(string | null)[]> {
    await new Promise((resolve) => setTimeout(resolve, VALIDATION_DELAY_MS + 50));
    TestBed.tick();
    const calls = http.match((request) => request.url === '/api/v1/models/validate');
    calls.forEach((call) => call.flush(result));
    await settle();
    return calls.map((call) => call.request.params.get('engineId'));
  }

  async function render(initial?: DomainModel, engines: readonly string[] = [], result = valid, inputs: Inputs = {}) {
    const form = modelForm(initial);
    const fixture = TestBed.createComponent(ModelStep);
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('enginesWithoutSequences', engines);
    fixture.componentRef.setInput('engineId', inputs.engineId ?? null);
    fixture.componentRef.setInput('engine', inputs.engine ?? null);
    fixture.componentRef.setInput('sqlTypeChanges', inputs.sqlTypeChanges ?? []);
    await settle();
    const engineIds = await validated(result);
    return { fixture, form, engineIds };
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const byTestId = <T extends HTMLElement = HTMLElement>(fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<T>(`[data-testid="${testId}"]`);

  async function click(element: HTMLElement | null): Promise<void> {
    element!.click();
    await settle();
  }

  async function type(input: HTMLInputElement | null, value: string): Promise<void> {
    input!.value = value;
    input!.dispatchEvent(new Event('input'));
    await settle();
  }

  async function openTab(fixture: { nativeElement: unknown }, label: string): Promise<void> {
    await click([...page(fixture).querySelectorAll<HTMLElement>('.mdc-tab')].find((tab) =>
      tab.textContent?.includes(label)) ?? null);
  }

  async function selectEntity(fixture: { nativeElement: unknown }, id: string): Promise<void> {
    await click(page(fixture).querySelector<HTMLElement>(`[data-testid="entity-${id}"] .item-name`));
  }

  /** Abre un selector y devuelve sus opciones. */
  async function openSelect(testId: string): Promise<HTMLElement[]> {
    document.querySelector<HTMLElement>(`[data-testid="${testId}"] .mat-mdc-select-trigger`)!.click();
    await settle();
    return [...document.querySelectorAll<HTMLElement>('mat-option')];
  }

  async function lastValidity(fixture: { componentInstance: ModelStep }): Promise<boolean | undefined> {
    let last: boolean | undefined;
    fixture.componentInstance.validityChange.subscribe((value) => (last = value));
    await settle();
    return last;
  }

  /** Abre la pestaña Diagrama y contesta los diagramas; devuelve el motor pedido. */
  async function showDiagram(fixture: { nativeElement: unknown }): Promise<string | null> {
    await openTab(fixture, 'Diagrama');
    await settle();
    const call = http.expectOne((request) => request.url === '/api/v1/models/diagrams');
    const engineId = call.request.params.get('engineId');
    call.flush(diagrams);
    await settle();
    await settle();
    return engineId;
  }

  it('sin elementos invita a crear; al agregar una entidad la elige y edita su nombre', async () => {
    const { fixture, form } = await render();
    expect(byTestId(fixture, 'detail-empty')).not.toBeNull();

    await click(byTestId(fixture, 'add-entity'));
    await type(byTestId<HTMLInputElement>(fixture, 'entity-name'), 'Cliente');

    expect(form.controls.entities.length).toBe(1);
    expect(form.controls.entities.at(0).controls.name.value).toBe('Cliente');
    expect(page(fixture).querySelector('.lists')?.textContent).toContain('Cliente');
    await validated();
  });

  it('sin base de desarrollo valida sin motor; con ella envía su id', async () => {
    const without = await render(model);
    expect(without.engineIds).toEqual([null]);

    const withEngine = await render(model, [], valid, { engineId: 'postgresql', engine: postgresql });
    expect(withEngine.engineIds).toEqual(['postgresql']);
  });

  it('muestra en gris los nombres derivados que calcula el servidor', async () => {
    const { fixture } = await render(model, [], {
      ...valid,
      entities: [
        {
          entityId: 'e-cliente',
          tableName: 'cliente',
          resourcePath: '/clientes',
          sequenceName: 'cliente_seq',
          columns: {},
          inverses: [],
        },
      ],
    });

    await selectEntity(fixture, 'e-cliente');

    expect(byTestId<HTMLInputElement>(fixture, 'entity-table')!.placeholder).toBe('cliente');
    expect(byTestId<HTMLInputElement>(fixture, 'entity-path')!.placeholder).toBe('/clientes');
    expect(byTestId(fixture, 'entity-sequence')).toBeNull();
  });

  it('sin base de desarrollo ofrece los tipos del id en orden alfabético', async () => {
    await render();

    const options = (await openSelect('id-type')).map((o) => o.textContent?.trim());

    expect(options).toEqual(['Integer', 'Long', 'Short', 'String', 'UUID']);
  });

  it('sin base de desarrollo, al elegir UUID como tipo cambia a una estrategia compatible', async () => {
    const { fixture, form } = await render();
    expect(byTestId(fixture, 'id-sql-type')).toBeNull();

    (await openSelect('id-type')).find((o) => o.textContent?.trim() === 'UUID')!.click();
    await settle();

    expect(form.controls.idSettings.controls.type.value).toBe('UUID');
    expect(form.controls.idSettings.controls.generation.value).toBe('UUID');
    expect(form.controls.idSettings.controls.sqlType.value).toBeNull();
    await validated();
  });

  it('con base de desarrollo el id se elige entre los tipos SQL que sirven como id', async () => {
    const { fixture, form } = await render(undefined, [], valid, { engineId: 'postgresql', engine: postgresql });
    expect(byTestId(fixture, 'id-type')).toBeNull();
    expect(byTestId(fixture, 'id-sql-type')?.textContent).toContain('bigint - (Long)');

    const options = await openSelect('id-sql-type');
    expect(options.map((o) => o.textContent?.trim()))
      .toEqual(['bigint (predeterminado)', 'varchar({length}) (predeterminado)', 'char({length})']);

    options[2].click();
    await settle();

    const id = form.controls.idSettings.controls;
    expect(id.type.value).toBe('STRING');
    expect(id.sqlType.value).toBe('char({length})');
    expect(id.generation.value).toBe('UUID');
    await validated();
  });

  it('un motor sin tipos SQL para el id lo explica', async () => {
    const { fixture } = await render(undefined, [], valid,
      { engineId: 'postgresql', engine: { ...postgresql, sqlTypes: [] } });

    expect(byTestId(fixture, 'no-id-sql-types')).not.toBeNull();
  });

  it('los atributos usan los tipos SQL del motor de desarrollo', async () => {
    const { fixture } = await render(model, [], valid, { engineId: 'postgresql', engine: postgresql });

    await selectEntity(fixture, 'e-cliente');
    await openTab(fixture, 'Atributos (1)');

    expect(byTestId(fixture, 'attribute-sql-type-a-nombre')?.textContent).toContain('varchar({length}) - (String)');
  });

  it('muestra los tipos SQL que se ajustaron al cambiar el motor y avisa al cerrarlos', async () => {
    const change: ModelIssue = {
      severity: 'WARNING', elementId: 'a-nombre', location: 'Cliente › nombre',
      message: '«text» no existe en Oracle para String: se cambió por «varchar2({length} char)»',
    };
    const { fixture } = await render(model, [], valid, { sqlTypeChanges: [change] });
    let dismissed = false;
    fixture.componentInstance.sqlTypeChangesDismissed.subscribe(() => (dismissed = true));

    expect(byTestId(fixture, 'sql-type-changes')?.textContent).toContain('Cliente › nombre: «text» no existe en Oracle');
    await click(byTestId(fixture, 'sql-type-changes-ok'));

    expect(dismissed).toBe(true);
  });

  it('con Secuencia y un motor sin secuencias muestra el error nombrando el motor', async () => {
    const withSequences: DomainModel = {
      ...model,
      idSettings: { type: 'LONG', generation: 'SEQUENCE', placement: 'ENTITY' },
    };
    const { fixture } = await render(withSequences, ['MySQL']);

    expect(byTestId(fixture, 'sequence-warning')?.textContent).toContain('MySQL');
  });

  it('cada elemento cuenta los problemas de sus atributos y relaciones', async () => {
    const { fixture } = await render(model, [], {
      ...valid,
      valid: false,
      issues: [
        { severity: 'ERROR', elementId: 'a-nombre', location: 'Cliente › nombre', message: 'Mal' },
        { severity: 'WARNING', elementId: 'e-cliente', location: 'Cliente', message: 'Ojo' },
        { severity: 'ERROR', elementId: null, location: 'Id', message: 'Id inválido' },
      ],
    });

    expect(byTestId(fixture, 'errors-e-cliente')?.textContent).toContain('1');
    expect(byTestId(fixture, 'warnings-e-cliente')?.textContent).toContain('1');
    expect(byTestId(fixture, 'errors-e-pedido')).toBeNull();
    expect(byTestId(fixture, 'global-issues')?.textContent).toContain('Id inválido');
  });

  it('borrar una entidad pide confirmación y avisa las relaciones que se borran con ella', async () => {
    const { fixture, form } = await render(model);

    await click(byTestId(fixture, 'delete-entity-e-cliente'));
    expect(byTestId(fixture, 'confirm-delete')?.textContent).toContain('1 relación');

    await click(byTestId(fixture, 'confirm-delete-yes'));

    expect(form.controls.entities.length).toBe(1);
    expect(form.controls.entities.at(0).controls.relations.length).toBe(0);
    expect(byTestId(fixture, 'confirm-delete')).toBeNull();
    await validated();
  });

  it('cancelar el borrado no cambia nada', async () => {
    const { fixture, form } = await render(model);

    await click(byTestId(fixture, 'delete-superclass-s-auditable'));
    expect(byTestId(fixture, 'confirm-delete')?.textContent).toContain('quedarán sin superclase');
    await click(byTestId(fixture, 'confirm-delete-no'));

    expect(form.controls.superclasses.length).toBe(2);
  });

  it('las superclases se muestran en árbol y las entidades indican de quién heredan', async () => {
    const { fixture } = await render(model);

    const items = [...page(fixture).querySelectorAll<HTMLElement>('[data-testid^="superclass-s-"]')];
    expect(items.map((item) => item.dataset['testid'])).toEqual(['superclass-s-auditable', 'superclass-s-documento']);
    expect(items.map((item) => item.dataset['depth'])).toEqual(['0', '1']);
    expect(byTestId(fixture, 'entity-e-pedido')?.textContent).toContain('hereda de Documento');
  });

  it('la pestaña Atributos de una entidad lista sus atributos con la columna derivada', async () => {
    const { fixture } = await render(model, [], {
      ...valid,
      entities: [
        {
          entityId: 'e-cliente',
          tableName: 'cliente',
          resourcePath: '/clientes',
          sequenceName: 'cliente_seq',
          columns: { 'a-nombre': 'nombre' },
          inverses: [],
        },
      ],
    });

    await selectEntity(fixture, 'e-cliente');
    await openTab(fixture, 'Atributos (1)');

    expect(byTestId<HTMLInputElement>(fixture, 'attribute-column-a-nombre')!.placeholder).toBe('nombre');
  });

  it('la pestaña Atributos de una superclase usa sus columnas derivadas', async () => {
    const { fixture } = await render(model, [], {
      ...valid,
      superclasses: [{ superclassId: 's-auditable', columns: { 'a-activo': 'activo' } }],
    });

    await click(page(fixture).querySelector<HTMLElement>('[data-testid="superclass-s-auditable"] .item-name'));
    await openTab(fixture, 'Atributos (1)');

    expect(byTestId<HTMLInputElement>(fixture, 'attribute-column-a-activo')!.placeholder).toBe('activo');
  });

  it('la pestaña Relaciones muestra la FK derivada y, en el destino, el inverso que llega', async () => {
    const { fixture } = await render(model, [], {
      ...valid,
      entities: [
        {
          entityId: 'e-cliente',
          tableName: 'cliente',
          resourcePath: '/clientes',
          sequenceName: 'cliente_seq',
          columns: {},
          inverses: [{ name: 'pedidos', sourceEntityId: 'e-pedido', relationId: 'r-cliente', cardinality: 'ONE_TO_MANY' }],
        },
      ],
      relations: [
        { relationId: 'r-cliente', ownerEntityId: 'e-pedido', joinColumn: 'cliente_id', joinTable: null, inverseJoinColumn: null },
      ],
    });

    await selectEntity(fixture, 'e-pedido');
    await openTab(fixture, 'Relaciones (1)');
    expect(byTestId<HTMLInputElement>(fixture, 'relation-column-r-cliente')!.placeholder).toBe('cliente_id');
    expect(byTestId(fixture, 'relation-fk-hint-r-cliente')?.textContent).toContain('tabla de Pedido');

    await selectEntity(fixture, 'e-cliente');
    await openTab(fixture, 'Relaciones (0)');
    expect(byTestId(fixture, 'incoming')?.textContent).toContain('Pedido › cliente → pedidos');
  });

  it('el panel Problemas cuenta errores y lleva al atributo abriendo su pestaña', async () => {
    const { fixture } = await render(model, [], withNameError);
    expect(byTestId(fixture, 'problems')?.textContent).toContain('1 error');
    expect(byTestId(fixture, 'detail-empty')).not.toBeNull();

    await click(byTestId(fixture, 'problem-0'));
    await settle();

    expect(byTestId(fixture, 'entity-e-cliente')?.classList).toContain('selected');
    expect(byTestId(fixture, 'attribute-name-a-nombre')).not.toBeNull();
  });

  it('informa al asistente si el modelo permite avanzar', async () => {
    const { fixture } = await render(model, [], withNameError);
    expect(await lastValidity(fixture)).toBe(false);
  });

  it('un modelo sin errores permite avanzar salvo que falten secuencias', async () => {
    const ok = await render(model);
    expect(await lastValidity(ok.fixture)).toBe(true);

    const withSequences: DomainModel = {
      ...model,
      idSettings: { type: 'LONG', generation: 'SEQUENCE', placement: 'ENTITY' },
    };
    const blocked = await render(withSequences, ['MySQL']);
    expect(await lastValidity(blocked.fixture)).toBe(false);
  });

  it('la pestaña Diagrama solo pide los diagramas al abrirla, con el motor de desarrollo', async () => {
    const { fixture } = await render(model, [], valid, { engineId: 'postgresql', engine: postgresql });
    http.expectNone((request) => request.url === '/api/v1/models/diagrams');

    expect(await showDiagram(fixture)).toBe('postgresql');
    expect(page(fixture).querySelector('#classId-Cliente-0')).not.toBeNull();
  });

  it('al pulsar una clase del diagrama vuelve al editor con ella elegida', async () => {
    const { fixture } = await render(model);
    await showDiagram(fixture);

    page(fixture).querySelector('#classId-Auditable-1')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();

    expect(byTestId(fixture, 'superclass-s-auditable')?.classList).toContain('selected');
    expect(byTestId<HTMLInputElement>(fixture, 'superclass-name')!.value).toBe('Auditable');
  });

  it('cada error del aviso del diagrama lleva a su elemento en el editor', async () => {
    const { fixture } = await render(model, [], withNameError);
    await showDiagram(fixture);
    expect(byTestId(fixture, 'diagram-warning')?.textContent).toContain('Cliente › nombre: Nombre repetido');

    await click(byTestId(fixture, 'diagram-issue-0'));
    await settle();

    expect(byTestId(fixture, 'entity-e-cliente')?.classList).toContain('selected');
    expect(byTestId(fixture, 'attribute-name-a-nombre')).not.toBeNull();
  });

  describe('enums', () => {
    it('al agregar un enum lo elige y permite escribir su nombre y su primer valor', async () => {
      const { fixture, form } = await render();
      expect(page(fixture).querySelector('.lists')?.textContent).toContain('Sin enums.');

      await click(byTestId(fixture, 'add-enum'));
      await type(byTestId<HTMLInputElement>(fixture, 'enum-name'), 'Estado');
      await click(byTestId(fixture, 'add-enum-value'));

      const [modelEnum] = form.controls.enums.getRawValue();
      expect(modelEnum.name).toBe('Estado');
      expect(modelEnum.values).toHaveLength(1);
      expect(byTestId(fixture, `enum-${modelEnum.id}`)?.classList).toContain('selected');
      expect(byTestId(fixture, `enum-${modelEnum.id}`)?.textContent).toContain('1 valor');
      await validated();
    });

    it('las tablas de atributos ofrecen los enums del modelo', async () => {
      const { fixture } = await render(withEnum);

      await selectEntity(fixture, 'e-cliente');
      await openTab(fixture, 'Atributos (2)');

      expect(byTestId(fixture, 'attribute-type-a-estado')?.textContent).toContain('Estado (enum)');
    });

    it('borrar un enum en uso nombra sus atributos y, con base de datos, les da el String predeterminado', async () => {
      const { fixture, form } = await render(withEnum, [], valid, { engineId: 'postgresql', engine: postgresql });

      await click(byTestId(fixture, 'delete-enum-n-estado'));
      expect(byTestId(fixture, 'confirm-delete')?.textContent).toContain('¿Borrar el enum Estado?');
      expect(byTestId(fixture, 'confirm-delete')?.textContent).toContain('Este atributo pasará a String: Cliente › estado.');

      await click(byTestId(fixture, 'confirm-delete-yes'));

      const estado = form.controls.entities.at(0).controls.attributes.at(1).controls;
      expect(form.controls.enums.length).toBe(0);
      expect(estado.enumId.value).toBeNull();
      expect(estado.type.value).toBe('STRING');
      expect(estado.sqlType.value).toBe('varchar({length})');
      await validated();
    });

    it('sin base de datos, al borrar un enum sus atributos pasan a String sin tipo SQL', async () => {
      const { fixture, form } = await render(withEnum);

      await click(byTestId(fixture, 'delete-enum-n-estado'));
      await click(byTestId(fixture, 'confirm-delete-yes'));

      const estado = form.controls.entities.at(0).controls.attributes.at(1).controls;
      expect(estado.enumId.value).toBeNull();
      expect(estado.sqlType.value).toBeNull();
      await validated();
    });

    it('borrar un enum sin uso no anuncia cambios en atributos', async () => {
      const { fixture } = await render({ ...model, enums: withEnum.enums });

      await click(byTestId(fixture, 'delete-enum-n-estado'));

      expect(byTestId(fixture, 'confirm-delete')?.textContent).not.toContain('String');
    });

    it('los problemas de los valores cuentan en su enum y llevan a él', async () => {
      const { fixture } = await render(withEnum, [], {
        ...valid,
        valid: false,
        issues: [{ severity: 'ERROR', elementId: 'v-activo', location: 'Estado › ACTIVO', message: 'Mal escrito' }],
      });
      expect(byTestId(fixture, 'errors-n-estado')?.textContent).toContain('1');

      await click(byTestId(fixture, 'problem-0'));

      expect(byTestId(fixture, 'enum-n-estado')?.classList).toContain('selected');
      expect(byTestId(fixture, 'enum-value-v-activo')?.textContent).toContain('Mal escrito');
    });
  });

  describe('API', () => {
    /** Cliente con nombre y un email único; la superclase Auditable aporta un código único. */
    const withUnique: DomainModel = {
      ...model,
      superclasses: [
        { ...model.superclasses[0], attributes: [{ ...attribute('a-codigo', 'codigo'), unique: true }] },
        model.superclasses[1],
      ],
      entities: [
        entity('e-cliente', 'Cliente', {
          superclassId: 's-auditable',
          attributes: [attribute('a-nombre', 'nombre'), { ...attribute('a-email', 'email'), unique: true }],
        }),
        model.entities[1],
      ],
    };

    /** Resultado con las rutas de Cliente. */
    const withRoutes: ModelValidationResult = {
      ...valid,
      entities: [{
        entityId: 'e-cliente', tableName: 'cliente', resourcePath: '/clientes', sequenceName: 'cliente_seq',
        columns: {}, inverses: [],
        routes: [
          { httpMethod: 'GET', path: '/clientes', successStatus: 200, description: 'Listar', sourceId: null },
          { httpMethod: 'DELETE', path: '/clientes/{id}', successStatus: 204, description: 'Borrar', sourceId: null },
        ],
      }],
    };

    it('muestra las rutas del servidor y solo ofrece búsqueda a los atributos únicos', async () => {
      const { fixture, form } = await render(withUnique, [], withRoutes);

      await selectEntity(fixture, 'e-cliente');
      await openTab(fixture, 'API');

      expect(byTestId(fixture, 'route-0')?.textContent).toContain('/clientes');
      expect(byTestId(fixture, 'route-1')?.textContent).toContain('204');
      expect(byTestId(fixture, 'lookup-a-nombre')).toBeNull();

      await click(byTestId(fixture, 'lookup-a-email')!.querySelector<HTMLElement>('input'));

      expect(form.controls.entities.at(0).controls.api.controls.lookupAttributeIds.value).toEqual(['a-email']);
      await validated();
    });

    it('también ofrece búsqueda a los atributos únicos heredados, antes que los propios', async () => {
      const { fixture } = await render(withUnique, [], withRoutes);

      await selectEntity(fixture, 'e-cliente');
      await openTab(fixture, 'API');

      const lookups = [...page(fixture).querySelectorAll<HTMLElement>('[data-testid^="lookup-"]')]
        .map((element) => element.dataset['testid']);
      expect(lookups).toEqual(['lookup-a-codigo', 'lookup-a-email']);
    });
  });

  describe('errores', () => {
    async function openErrors(fixture: { nativeElement: unknown }): Promise<void> {
      await click(page(fixture).querySelector<HTMLElement>('[data-testid="errors-item"] .item-name'));
    }

    it('el DTO de error se edita en su sección y muestra los ejemplos del servidor', async () => {
      const { fixture, form } = await render(model, [], {
        ...valid,
        errorExamples: [{ label: 'Recurso no existe', status: 404, body: { status: 404 } }],
      });
      expect(byTestId(fixture, 'errors-item')?.textContent).toContain('ErrorResponse');
      expect(byTestId(fixture, 'errors-item')?.textContent).toContain('6 campos · 8 casos activos');

      await openErrors(fixture);
      expect(byTestId(fixture, 'errors-item')?.classList).toContain('selected');
      expect(byTestId(fixture, 'error-example-0')?.textContent).toContain('Recurso no existe · 404');

      await type(byTestId<HTMLInputElement>(fixture, 'error-class-name'), 'ApiError');

      expect(form.controls.errorResponse.controls.className.value).toBe('ApiError');
      expect(byTestId(fixture, 'errors-item')?.textContent).toContain('ApiError');
      await validated();
    });

    it('los problemas del DTO cuentan en su sección y llevan a ella', async () => {
      const { fixture } = await render(model, [], {
        ...valid,
        valid: false,
        issues: [
          { severity: 'ERROR', elementId: 'ef-path', location: 'ErrorResponse › path', message: 'Nombre repetido' },
          { severity: 'WARNING', elementId: 'error-response', location: 'ErrorResponse', message: 'Clase rara' },
        ],
      });
      expect(byTestId(fixture, 'errors-error-response')?.textContent).toContain('1');
      expect(byTestId(fixture, 'warnings-error-response')?.textContent).toContain('1');

      await click(byTestId(fixture, 'problem-0'));

      expect(byTestId(fixture, 'errors-item')?.classList).toContain('selected');
      expect(byTestId(fixture, 'error-field-ef-path')?.textContent).toContain('Nombre repetido');
      expect(byTestId(fixture, 'error-general-issues')?.textContent).toContain('Clase rara');
      expect(byTestId(fixture, 'selected-issues')).toBeNull();
    });
  });
});