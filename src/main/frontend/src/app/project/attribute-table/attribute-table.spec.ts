import { TestBed } from "@angular/core/testing";
import { FormArray } from "@angular/forms";
import { AttributeTable } from "./attribute-table";
import { DatabaseEngine } from "../../database/database.models";
import { Attribute, AttributeConstraints, ModelEnum, ModelIssue, ScalarType } from "../../model/model.models";
import { attributeForm, AttributeForm, NO_CONSTRAINTS } from "../../model/model-form";

describe('AttributeTable', () => {
  const attribute = (
    id: string,
    name: string,
    scalar: ScalarType,
    constraints: AttributeConstraints = NO_CONSTRAINTS,
  ): Attribute => ({
    id,
    name,
    columnName: null,
    type: { scalar, enumId: null },
    required: false,
    unique: false,
    constraints,
  });

  const nombre = attribute('a-nombre', 'nombre', 'STRING', { ...NO_CONSTRAINTS, maxLength: 120, email: true });
  const total = attribute('a-total', 'total', 'BIG_DECIMAL');
  const hora = attribute('a-hora', 'hora', 'LOCAL_TIME');
  const foto = attribute('a-foto', 'foto', 'BYTES', { ...NO_CONSTRAINTS, maxLength: 1024 });
  const espera = attribute('a-espera', 'espera', 'DURATION');

  /** Enum de estados. */
  const status: ModelEnum = { id: 'n-estado', name: 'EstadoPedido', values: [{ id: 'v-1', name: 'PAGADO', label: null }] };
  /** Enum que va antes en orden alfabético. */
  const area: ModelEnum = { id: 'n-area', name: 'Area', values: [] };
  /** Atributo que usa el enum de estados. */
  const estado: Attribute = { ...attribute('a-estado', 'estado', 'STRING'), type: { scalar: null, enumId: 'n-estado' } };

  /** PostgreSQL con tres textos, un entero y un decimal. */
  const engine: DatabaseEngine = {
    id: 'postgresql', label: 'PostgreSQL', driverGroupId: 'postgresql-driver', embedded: false, defaultPort: 5432,
    defaultUsername: 'postgres', jdbcUrlTemplate: '', kind: 'RELATIONAL', supportsSequences: true, exampleUrl: '',
    sqlTypes: [
      { template: 'char({length})', javaType: 'STRING', defaultType: false, idCapable: true },
      { template: 'integer', javaType: 'INTEGER', defaultType: true, idCapable: true },
      { template: 'numeric({precision},{scale})', javaType: 'BIG_DECIMAL', defaultType: true, idCapable: false },
      { template: 'text', javaType: 'STRING', defaultType: false, idCapable: false },
      { template: 'varchar({length})', javaType: 'STRING', defaultType: true, idCapable: true },
    ],
  };

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  async function render(
    attributes: readonly Attribute[],
    columns: Readonly<Record<string, string>> = {},
    issues: readonly ModelIssue[] = [],
    withEngine: DatabaseEngine | null = null,
    enums: readonly ModelEnum[] = [],
  ) {
    const array = new FormArray<AttributeForm>(attributes.map((a) => attributeForm(a)));
    const fixture = TestBed.createComponent(AttributeTable);
    fixture.componentRef.setInput('attributes', array);
    fixture.componentRef.setInput('columns', columns);
    fixture.componentRef.setInput('issues', issues);
    fixture.componentRef.setInput('engine', withEngine);
    fixture.componentRef.setInput('enums', enums);
    await settle();
    return { fixture, array };
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const byTestId = <T extends HTMLElement = HTMLElement>(root: ParentNode, testId: string) =>
    root.querySelector<T>(`[data-testid="${testId}"]`);

  async function click(element: HTMLElement | null): Promise<void> {
    element!.click();
    await settle();
  }

  /** Abre un selector y devuelve sus opciones. */
  async function openSelect(testId: string): Promise<HTMLElement[]> {
    document.querySelector<HTMLElement>(`[data-testid="${testId}"] .mat-mdc-select-trigger`)!.click();
    await settle();
    return [...document.querySelectorAll<HTMLElement>('mat-option')];
  }

  /** Abre un selector y elige la opción con ese texto. */
  async function pick(testId: string, text: string): Promise<void> {
    (await openSelect(testId)).find((o) => o.textContent?.trim() === text)!.click();
    await settle();
  }

  /** Títulos de los grupos del selector abierto. */
  const groupLabels = () =>
    [...document.querySelectorAll<HTMLElement>('.mat-mdc-optgroup-label')].map((g) => g.textContent?.trim());

  it('muestra la columna derivada en gris y el resumen de las restricciones', async () => {
    const { fixture } = await render([nombre], { 'a-nombre': 'nombre' });

    expect(byTestId<HTMLInputElement>(page(fixture), 'attribute-column-a-nombre')!.placeholder).toBe('nombre');
    expect(byTestId(page(fixture), 'attribute-summary-a-nombre')?.textContent).toContain('máx. 120 car.');
    expect(byTestId(page(fixture), 'attribute-summary-a-nombre')?.textContent).toContain('email');
  });

  it('agrega un atributo String opcional al final', async () => {
    const { fixture, array } = await render([nombre]);

    await click(byTestId(page(fixture), 'add-attribute'));

    expect(array.length).toBe(2);
    expect(array.at(1).controls.type.value).toBe('STRING');
    expect(array.at(1).controls.required.value).toBe(false);
  });

  it('sin base de desarrollo ofrece los tipos Java en orden alfabético', async () => {
    const { fixture } = await render([nombre]);
    expect(byTestId(page(fixture), 'attribute-type-a-nombre')?.textContent).toContain('String');

    const options = (await openSelect('attribute-type-a-nombre')).map((o) => o.textContent?.trim());

    expect(options).toHaveLength(22);
    expect(options.slice(0, 5)).toEqual(['BigDecimal', 'BigInteger', 'Boolean', 'Byte', 'byte[]']);
    expect(options.at(-1)).toBe('ZonedDateTime');
    expect(groupLabels()).toEqual([]);
  });

  it('al cambiar el tipo quita las restricciones que el nuevo no admite', async () => {
    const { fixture, array } = await render([nombre]);

    await pick('attribute-type-a-nombre', 'Integer');

    expect(array.at(0).controls.type.value).toBe('INTEGER');
    expect(array.at(0).controls.constraints.getRawValue()).toEqual({ ...NO_CONSTRAINTS, pattern: '' });
    expect(byTestId(page(fixture), 'attribute-summary-a-nombre')).toBeNull();
  });

  it('sin base de desarrollo el tipo es Java y no hay selector de tipo SQL', async () => {
    const { fixture } = await render([nombre]);

    expect(byTestId(page(fixture), 'attribute-type-a-nombre')).not.toBeNull();
    expect(byTestId(page(fixture), 'attribute-sql-type-a-nombre')).toBeNull();
  });

  it('con base de desarrollo agrupa los tipos SQL por tipo Java, con el predeterminado primero', async () => {
    const { fixture } = await render([nombre], {}, [], engine);
    expect(byTestId(page(fixture), 'attribute-type-a-nombre')).toBeNull();
    expect(byTestId(page(fixture), 'attribute-sql-type-a-nombre')?.textContent).toContain('varchar({length}) - (String)');

    const options = await openSelect('attribute-sql-type-a-nombre');

    expect(groupLabels()).toEqual(['BigDecimal', 'Integer', 'String']);
    expect(options.map((o) => o.textContent?.trim())).toEqual([
      'numeric({precision},{scale}) (predeterminado)',
      'integer (predeterminado)',
      'varchar({length}) (predeterminado)',
      'char({length})',
      'text',
    ]);
  });

  it('elegir un tipo SQL de otro tipo Java cambia el tipo, guarda la plantilla y limpia restricciones', async () => {
    const { array } = await render([nombre], {}, [], engine);

    await pick('attribute-sql-type-a-nombre', 'integer (predeterminado)');

    expect(array.at(0).controls.type.value).toBe('INTEGER');
    expect(array.at(0).controls.sqlType.value).toBe('integer');
    expect(array.at(0).controls.constraints.getRawValue()).toEqual({ ...NO_CONSTRAINTS, pattern: '' });
  });

  it('elegir el predeterminado también guarda su plantilla', async () => {
    const { array } = await render([{ ...nombre, sqlType: 'text' }], {}, [], engine);

    await pick('attribute-sql-type-a-nombre', 'varchar({length}) (predeterminado)');

    expect(array.at(0).controls.sqlType.value).toBe('varchar({length})');
    expect(array.at(0).controls.constraints.controls.maxLength.value).toBe(120);
  });

  it('un motor sin tipos SQL lo explica', async () => {
    const { fixture } = await render([nombre], {}, [], { ...engine, sqlTypes: [] });

    expect(byTestId(page(fixture), 'no-sql-types')).not.toBeNull();
  });

  it('un texto ofrece longitud, patrón y email, pero no rango', async () => {
    const { fixture } = await render([nombre]);

    await click(byTestId(page(fixture), 'attribute-toggle-a-nombre'));
    const panel = byTestId(page(fixture), 'attribute-constraints-a-nombre')!;

    expect(byTestId(panel, 'max-length')).not.toBeNull();
    expect(byTestId(panel, 'pattern')).not.toBeNull();
    expect(byTestId(panel, 'email')).not.toBeNull();
    expect(byTestId(panel, 'min')).toBeNull();
  });

  it('un BigDecimal ofrece rango y dígitos, pero no longitud', async () => {
    const { fixture, array } = await render([total]);

    await click(byTestId(page(fixture), 'attribute-toggle-a-total'));
    const panel = byTestId(page(fixture), 'attribute-constraints-a-total')!;
    const digits = byTestId<HTMLInputElement>(panel, 'integer-digits')!;
    digits.value = '10';
    digits.dispatchEvent(new Event('input'));
    await settle();

    expect(byTestId(panel, 'min')).not.toBeNull();
    expect(byTestId(panel, 'fraction-digits')).not.toBeNull();
    expect(byTestId(panel, 'max-length')).toBeNull();
    expect(array.at(0).controls.constraints.controls.integerDigits.value).toBe(10);
  });

  it('un byte[] ofrece longitud en bytes, pero no patrón ni email', async () => {
    const { fixture } = await render([foto]);

    expect(byTestId(page(fixture), 'attribute-summary-a-foto')?.textContent).toContain('máx. 1024 bytes');
    await click(byTestId(page(fixture), 'attribute-toggle-a-foto'));
    const panel = byTestId(page(fixture), 'attribute-constraints-a-foto')!;

    expect(byTestId(panel, 'max-length')).not.toBeNull();
    expect(panel.textContent).toContain('Longitud máxima (bytes)');
    expect(byTestId(panel, 'pattern')).toBeNull();
    expect(byTestId(panel, 'email')).toBeNull();
  });

  it('un tipo sin restricciones lo indica', async () => {
    const { fixture } = await render([hora]);

    await click(byTestId(page(fixture), 'attribute-toggle-a-hora'));

    expect(byTestId(page(fixture), 'no-constraints')?.textContent).toContain('Este tipo no admite restricciones');
  });

  it('una duración tampoco admite restricciones', async () => {
    const { fixture } = await render([espera]);

    await click(byTestId(page(fixture), 'attribute-toggle-a-espera'));

    expect(byTestId(page(fixture), 'no-constraints')).not.toBeNull();
  });

  it('muestra los problemas del atributo en su fila y la marca si son errores', async () => {
    const { fixture } = await render([nombre, total], {}, [
      { severity: 'ERROR', elementId: 'a-nombre', location: 'Cliente › nombre', message: 'Nombre repetido' },
      { severity: 'WARNING', elementId: 'e-cliente', location: 'Cliente', message: 'De la entidad' },
    ]);

    const row = byTestId(page(fixture), 'attribute-a-nombre')!;
    expect(row.textContent).toContain('Nombre repetido');
    expect(row.classList).toContain('has-errors');
    expect(byTestId(page(fixture), 'attribute-a-total')!.classList).not.toContain('has-errors');
    expect(page(fixture).textContent).not.toContain('De la entidad');
  });

  it('borra un atributo y, sin atributos, lo indica', async () => {
    const { fixture, array } = await render([nombre]);

    await click(byTestId(page(fixture), 'attribute-delete-a-nombre'));

    expect(array.length).toBe(0);
    expect(byTestId(page(fixture), 'no-attributes')).not.toBeNull();
  });

  describe('enums', () => {
    it('sin base de desarrollo los ofrece al final, en su grupo y en orden alfabético', async () => {
      await render([nombre], {}, [], null, [status, area, { id: 'n-vacio', name: '  ', values: [] }]);

      const options = (await openSelect('attribute-type-a-nombre')).map((o) => o.textContent?.trim());

      expect(options).toHaveLength(25);
      expect(options.slice(22)).toEqual(['(enum sin nombre)', 'Area', 'EstadoPedido']);
      expect(groupLabels()).toEqual(['Enums']);
    });

    it('con base de desarrollo los ofrece después de los tipos SQL', async () => {
      await render([nombre], {}, [], engine, [status]);

      const options = (await openSelect('attribute-sql-type-a-nombre')).map((o) => o.textContent?.trim());

      expect(groupLabels()).toEqual(['BigDecimal', 'Integer', 'String', 'Enums']);
      expect(options.at(-1)).toBe('EstadoPedido');
    });

    it('elegir un enum lo guarda, quita el tipo SQL y todas las restricciones', async () => {
      const { fixture, array } = await render([{ ...nombre, sqlType: 'text' }], {}, [], engine, [status]);

      await pick('attribute-sql-type-a-nombre', 'EstadoPedido');

      const a = array.at(0).controls;
      expect(a.enumId.value).toBe('n-estado');
      expect(a.sqlType.value).toBeNull();
      expect(a.constraints.getRawValue()).toEqual({ ...NO_CONSTRAINTS, pattern: '' });
      expect(byTestId(page(fixture), 'attribute-sql-type-a-nombre')?.textContent).toContain('EstadoPedido (enum)');
      expect(byTestId(page(fixture), 'attribute-summary-a-nombre')).toBeNull();

      await click(byTestId(page(fixture), 'attribute-toggle-a-nombre'));
      expect(byTestId(page(fixture), 'no-constraints')?.textContent).toContain('Un enum no admite restricciones');
    });

    it('de un enum a un tipo Java, el atributo deja de usar el enum', async () => {
      const { fixture, array } = await render([estado], {}, [], null, [status]);
      expect(byTestId(page(fixture), 'attribute-type-a-estado')?.textContent).toContain('EstadoPedido (enum)');

      await pick('attribute-type-a-estado', 'Integer');

      expect(array.at(0).controls.enumId.value).toBeNull();
      expect(array.at(0).controls.type.value).toBe('INTEGER');
      expect(byTestId(page(fixture), 'attribute-type-a-estado')?.textContent).toContain('Integer');
    });

    it('de un enum a un tipo SQL, el atributo toma su tipo Java y la plantilla', async () => {
      const { array } = await render([estado], {}, [], engine, [status]);

      await pick('attribute-sql-type-a-estado', 'text');

      const a = array.at(0).controls;
      expect(a.enumId.value).toBeNull();
      expect(a.type.value).toBe('STRING');
      expect(a.sqlType.value).toBe('text');
    });

    it('un enum que ya no existe se indica en el selector', async () => {
      const { fixture } = await render([estado]);

      expect(byTestId(page(fixture), 'attribute-type-a-estado')?.textContent).toContain('Enum inexistente');
    });
  });

  describe('API', () => {
    /** Texto de las opciones de un selector abierto, sin cerrarlo. */
    const optionTexts = async (testId: string) => (await openSelect(testId)).map((o) => o.textContent?.trim());

    it('un texto ofrece filtrar por «contiene» y lo muestra en el resumen', async () => {
      const { fixture, array } = await render([nombre]);
      await click(byTestId(page(fixture), 'attribute-toggle-a-nombre'));

      expect(await optionTexts('filter')).toEqual(['Sin filtro', 'Contiene']);
      [...document.querySelectorAll<HTMLElement>('mat-option')].find((o) => o.textContent?.trim() === 'Contiene')!
        .click();
      await settle();

      expect(array.at(0).controls.filter.value).toBe('CONTAINS');
      expect(byTestId(page(fixture), 'attribute-summary-a-nombre')?.textContent).toContain('filtro: contiene');
    });

    it('un entero ofrece igualdad o rango; un enum, solo igualdad', async () => {
      const numbers = await render([attribute('a-edad', 'edad', 'INTEGER')]);
      await click(byTestId(page(numbers.fixture), 'attribute-toggle-a-edad'));
      expect(await optionTexts('filter')).toEqual(['Sin filtro', 'Igual a', 'Rango']);
      document.body.click();
      await settle();
      numbers.fixture.destroy();

      const withEnum = await render([estado], {}, [], null, [status]);
      await click(byTestId(page(withEnum.fixture), 'attribute-toggle-a-estado'));
      expect(await optionTexts('filter')).toEqual(['Sin filtro', 'Igual a']);
    });

    it('el acceso elegido aparece en el resumen', async () => {
      const { fixture, array } = await render([attribute('a-clave', 'clave', 'STRING')]);
      await click(byTestId(page(fixture), 'attribute-toggle-a-clave'));

      await pick('access', 'Solo escritura');

      expect(array.at(0).controls.access.value).toBe('WRITE_ONLY');
      expect(byTestId(page(fixture), 'attribute-summary-a-clave')?.textContent).toContain('solo escritura');
    });

    it('al cambiar a un tipo que no admite el filtro, se quita', async () => {
      const { array } = await render([{ ...nombre, filter: 'CONTAINS' }]);

      await pick('attribute-type-a-nombre', 'Integer');

      expect(array.at(0).controls.filter.value).toBe('NONE');
    });
  });
});