import { TestBed } from '@angular/core/testing';
import { SqlTypeTable } from './sql-type-table';
import { SqlType } from '../database.models';
import { addSqlType, SqlTypesForm, sqlTypesForm } from '../engine-admin/engine-form';

describe('SqlTypeTable', () => {
  /** Filas ya en orden alfabético. */
  const rows: SqlType[] = [
    { template: 'boolean', javaType: 'BOOLEAN', defaultType: true, idCapable: false },
    { template: 'text', javaType: 'STRING', defaultType: false, idCapable: false },
    { template: 'varchar({length})', javaType: 'STRING', defaultType: true, idCapable: true },
  ];

  /** Deja terminar las microtareas y ejecuta effects y detección de cambios. */
  async function settle(times = 3): Promise<void> {
    for (let i = 0; i < times; i++) {
      await new Promise((resolve) => setTimeout(resolve));
      TestBed.tick();
    }
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const byTestId = <T extends HTMLElement = HTMLElement>(fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<T>(`[data-testid="${testId}"]`);

  /** Crea la tabla con unas filas. */
  async function render(initial: readonly SqlType[] = rows) {
    const form = sqlTypesForm(initial);
    const fixture = TestBed.createComponent(SqlTypeTable);
    fixture.componentRef.setInput('rows', form);
    await settle();
    return { fixture, form };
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

  const defaults = (form: SqlTypesForm) => form.getRawValue().map((row) => row.defaultType);

  it('muestra cada fila con su tipo SQL y un ejemplo armado', async () => {
    const { fixture } = await render();

    expect(byTestId<HTMLInputElement>(fixture, 'sql-type-template-1')!.value).toBe('text');
    expect(byTestId(fixture, 'sql-type-example-2')?.textContent).toContain('varchar(255)');
  });

  it('muestra las filas en orden alfabético aunque lleguen desordenadas', async () => {
    const { fixture } = await render([rows[2], rows[0], rows[1]]);

    expect(byTestId<HTMLInputElement>(fixture, 'sql-type-template-0')!.value).toBe('boolean');
    expect(byTestId<HTMLInputElement>(fixture, 'sql-type-template-2')!.value).toBe('varchar({length})');
  });

  it('el tipo SQL se escribe en un campo de texto, sin lista de sugerencias', async () => {
    const { fixture } = await render();

    const input = byTestId<HTMLInputElement>(fixture, 'sql-type-template-1')!;
    input.focus();
    input.dispatchEvent(new Event('focusin'));
    await settle();

    expect(input.getAttribute('aria-autocomplete')).toBeNull();
    expect(document.querySelectorAll('mat-option')).toHaveLength(0);
  });

  it('ofrece los tipos Java en orden alfabético', async () => {
    const { fixture } = await render();

    page(fixture).querySelector<HTMLElement>('[data-testid="sql-type-java-0"] .mat-mdc-select-trigger')!.click();
    await settle();
    const options = [...document.querySelectorAll<HTMLElement>('mat-option')].map((o) => o.textContent?.trim());

    expect(options).toHaveLength(22);
    expect(options.slice(0, 3)).toEqual(['BigDecimal', 'BigInteger', 'Boolean']);
  });

  it('marcar otro predeterminado quita el anterior del mismo tipo Java', async () => {
    const { fixture, form } = await render();

    byTestId(fixture, 'sql-type-default-1')!.querySelector('input')!.click();
    await settle();

    expect(defaults(form)).toEqual([true, true, false]);
  });

  it('borrar el predeterminado pasa el predeterminado a la siguiente fila del mismo tipo Java', async () => {
    const { fixture, form } = await render();

    byTestId(fixture, 'sql-type-delete-2')!.click();
    await settle();

    expect(form.getRawValue().map((row) => [row.template, row.defaultType]))
      .toEqual([['boolean', true], ['text', true]]);
  });

  it('"sirve como id" está deshabilitado en los tipos Java que no admiten id', async () => {
    const { fixture } = await render();

    expect(byTestId(fixture, 'sql-type-id-2')!.querySelector('input')!.disabled).toBe(false);
    expect(byTestId(fixture, 'sql-type-id-0')!.querySelector('input')!.disabled).toBe(true);
  });

  it('una fila repetida muestra el error de la tabla', async () => {
    const { fixture, form } = await render();

    addSqlType(form, rows[1]);
    await settle();

    expect(byTestId(fixture, 'sql-types-error')?.textContent).toContain('«text - (String)» está repetido');
  });

  it('avisa los tipos Java que no tienen tipo SQL en el motor', async () => {
    const { fixture } = await render();

    const text = byTestId(fixture, 'missing-java-types')?.textContent ?? '';
    expect(text).toContain('Long');
    expect(text).not.toContain('Boolean');
  });

  it('sin filas explica cómo empezar y no muestra el aviso de tipos faltantes', async () => {
    const { fixture } = await render([]);

    expect(byTestId(fixture, 'no-sql-types')).not.toBeNull();
    expect(byTestId(fixture, 'missing-java-types')).toBeNull();
  });

  it('"+ Tipo SQL" agrega una fila vacía al final', async () => {
    const { fixture, form } = await render();

    byTestId(fixture, 'add-sql-type')!.click();
    await settle();

    expect(form.length).toBe(4);
    expect(byTestId<HTMLInputElement>(fixture, 'sql-type-template-3')!.value).toBe('');
  });

  it('al salir del tipo SQL de una fila nueva, la fila pasa a su lugar alfabético', async () => {
    const { fixture, form } = await render();
    byTestId(fixture, 'add-sql-type')!.click();
    await settle();

    const input = byTestId<HTMLInputElement>(fixture, 'sql-type-template-3')!;
    type(input, 'bigint');
    input.dispatchEvent(new Event('blur'));
    await settle();

    expect(form.getRawValue().map((row) => row.template)).toEqual(['bigint', 'boolean', 'text', 'varchar({length})']);
    expect(byTestId<HTMLInputElement>(fixture, 'sql-type-template-0')!.value).toBe('bigint');
  });
});