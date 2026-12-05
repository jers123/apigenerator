import { TestBed } from "@angular/core/testing";
import { derivedLabel, EnumEditor } from "./enum-editor";
import { ModelEnum, ModelIssue } from "../../model/model.models";
import { EnumForm, enumForm } from "../../model/model-form";

describe('EnumEditor', () => {
  /** Enum con un valor sin etiqueta y otro con etiqueta. */
  const status: ModelEnum = {
    id: 'n-estado',
    name: 'EstadoPedido',
    values: [
      { id: 'v-1', name: 'PENDIENTE_PAGO', label: null },
      { id: 'v-2', name: 'PAGADO', label: 'Pago recibido' },
    ],
  };

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  async function render(modelEnum: ModelEnum = status, issues: readonly ModelIssue[] = []) {
    const form = enumForm(modelEnum);
    const fixture = TestBed.createComponent(EnumEditor);
    fixture.componentRef.setInput('modelEnum', form);
    fixture.componentRef.setInput('issues', issues);
    await settle();
    return { fixture, form };
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const byTestId = <T extends HTMLElement = HTMLElement>(fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<T>(`[data-testid="${testId}"]`);
  const names = (form: EnumForm) => form.controls.values.getRawValue().map((value) => value.name);

  async function click(element: HTMLElement | null): Promise<void> {
    element!.click();
    await settle();
  }

  it('deriva la etiqueta igual que el backend', () => {
    expect(derivedLabel('PENDIENTE_PAGO')).toBe('Pendiente pago');
    expect(derivedLabel(' ACTIVO ')).toBe('Activo');
    expect(derivedLabel('')).toBe('');
  });

  it('muestra el nombre y los valores; sin etiqueta, la derivada va en gris', async () => {
    const { fixture } = await render();

    expect(byTestId<HTMLInputElement>(fixture, 'enum-name')!.value).toBe('EstadoPedido');
    const pending = byTestId<HTMLInputElement>(fixture, 'enum-value-label-v-1')!;
    expect(pending.value).toBe('');
    expect(pending.placeholder).toBe('Pendiente pago');
    expect(byTestId<HTMLInputElement>(fixture, 'enum-value-label-v-2')!.value).toBe('Pago recibido');
  });

  it('agrega un valor vacío al final', async () => {
    const { fixture, form } = await render();

    await click(byTestId(fixture, 'add-enum-value'));

    expect(names(form)).toEqual(['PENDIENTE_PAGO', 'PAGADO', '']);
    expect(page(fixture).textContent).toContain('Valores (3)');
  });

  it('mueve los valores; el primero no sube y el último no baja', async () => {
    const { fixture, form } = await render();
    expect(byTestId<HTMLButtonElement>(fixture, 'enum-value-up-v-1')!.disabled).toBe(true);
    expect(byTestId<HTMLButtonElement>(fixture, 'enum-value-down-v-2')!.disabled).toBe(true);

    await click(byTestId(fixture, 'enum-value-up-v-2'));

    expect(names(form)).toEqual(['PAGADO', 'PENDIENTE_PAGO']);
    expect(byTestId<HTMLButtonElement>(fixture, 'enum-value-up-v-2')!.disabled).toBe(true);
  });

  it('borra valores y, sin valores, lo indica', async () => {
    const { fixture, form } = await render();

    await click(byTestId(fixture, 'enum-value-delete-v-1'));
    await click(byTestId(fixture, 'enum-value-delete-v-2'));

    expect(form.controls.values.length).toBe(0);
    expect(byTestId(fixture, 'no-enum-values')).not.toBeNull();
  });

  it('al salir de la constante la pasa a mayúsculas con guion bajo y actualiza la etiqueta derivada', async () => {
    const { fixture, form } = await render();
    const input = byTestId<HTMLInputElement>(fixture, 'enum-value-name-v-1')!;

    input.value = ' en proceso-final ';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await settle();

    expect(names(form)[0]).toBe('EN_PROCESO_FINAL');
    expect(byTestId<HTMLInputElement>(fixture, 'enum-value-label-v-1')!.placeholder).toBe('En proceso final');
  });

  it('muestra los problemas de cada valor en su fila, sin los del enum', async () => {
    const { fixture } = await render(status, [
      { severity: 'ERROR', elementId: 'v-2', location: 'EstadoPedido › PAGADO', message: 'Se repite' },
      { severity: 'WARNING', elementId: 'n-estado', location: 'EstadoPedido', message: 'Ningún atributo lo usa' },
    ]);

    const row = byTestId(fixture, 'enum-value-v-2')!;
    expect(row.textContent).toContain('Se repite');
    expect(row.classList).toContain('has-errors');
    expect(byTestId(fixture, 'enum-value-v-1')!.classList).not.toContain('has-errors');
    expect(page(fixture).textContent).not.toContain('Ningún atributo lo usa');
  });
});