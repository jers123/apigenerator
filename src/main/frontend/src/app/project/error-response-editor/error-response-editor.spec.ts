import { TestBed } from "@angular/core/testing";
import { ErrorResponseForm, errorResponseForm } from "../../model/model-form";
import { DEFAULT_ERROR_RESPONSE, ErrorExample, ErrorResponse, ModelIssue } from "../../model/model.models";
import { ErrorResponseEditor } from "./error-response-editor";

describe('ErrorResponseEditor', () => {
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  async function render(
    response: ErrorResponse = DEFAULT_ERROR_RESPONSE,
    issues: readonly ModelIssue[] = [],
    examples: readonly ErrorExample[] = [],
  ) {
    const form = errorResponseForm(response);
    const fixture = TestBed.createComponent(ErrorResponseEditor);
    fixture.componentRef.setInput('errors', form);
    fixture.componentRef.setInput('issues', issues);
    fixture.componentRef.setInput('examples', examples);
    await settle();
    return { fixture, form };
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const byTestId = <T extends HTMLElement = HTMLElement>(fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<T>(`[data-testid="${testId}"]`);
  const checkbox = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<HTMLInputElement>(`[data-testid="${testId}"] input`)!;
  const kinds = (form: ErrorResponseForm) => form.controls.fields.getRawValue().map((field) => field.kind);
  const last = <T>(items: readonly T[]) => items[items.length - 1];

  async function click(element: HTMLElement | null): Promise<void> {
    element!.click();
    await settle();
  }

  async function type(element: HTMLInputElement | null, value: string): Promise<void> {
    element!.value = value;
    element!.dispatchEvent(new Event('input'));
    await settle();
  }

  async function openSelect(testId: string): Promise<HTMLElement[]> {
    document.querySelector<HTMLElement>(`[data-testid="${testId}"] .mat-mdc-select-trigger`)!.click();
    await settle();
    return [...document.querySelectorAll<HTMLElement>('mat-option')];
  }

  describe('formato', () => {
    it('por defecto es el DTO propio, con clase y todos los campos con nombre y tipo', async () => {
      const { fixture } = await render();

      expect(byTestId(fixture, 'error-format')?.textContent).toContain('DTO propio');
      expect(byTestId(fixture, 'error-format-description')?.textContent).toContain('una clase propia');
      expect(byTestId(fixture, 'error-class-name')).not.toBeNull();
      expect(byTestId(fixture, 'problem-detail-members')).toBeNull();
      expect(byTestId(fixture, 'error-field-member-ef-status')).toBeNull();
      expect(byTestId(fixture, 'error-field-type-ef-status')).not.toBeNull();
    });

    it('con ProblemDetail oculta la clase y marca los campos que cubren los miembros estándar', async () => {
      const { fixture, form } = await render();

      const options = await openSelect('error-format');
      expect(options.map((o) => o.textContent?.trim())).toEqual(['DTO propio', 'ProblemDetail (RFC 9457)']);
      options[1].click();
      await settle();

      expect(form.controls.format.value).toBe('PROBLEM_DETAIL');
      expect(byTestId(fixture, 'error-class-name')).toBeNull();
      expect(byTestId(fixture, 'problem-detail-members')?.textContent)
        .toContain('type, title, status, detail, instance');
      expect(byTestId(fixture, 'error-field-member-ef-status')?.textContent).toContain('status');
      expect(byTestId(fixture, 'error-field-member-ef-error')?.textContent).toContain('title');
      expect(byTestId(fixture, 'error-field-member-ef-message')?.textContent).toContain('detail');
      expect(byTestId(fixture, 'error-field-member-ef-path')?.textContent).toContain('instance');
      expect(byTestId(fixture, 'error-field-name-ef-status')).toBeNull();
      expect(byTestId(fixture, 'error-field-type-ef-status')).toBeNull();
      expect(byTestId(fixture, 'error-field-name-ef-timestamp')).not.toBeNull();
      expect(byTestId(fixture, 'error-field-type-ef-timestamp')).not.toBeNull();
      expect(byTestId(fixture, 'error-detail-field-name')).not.toBeNull();
    });

    it('al volver al DTO propio recupera la clase y los nombres escritos', async () => {
      const { fixture, form } = await render({ ...DEFAULT_ERROR_RESPONSE, className: 'ApiError', format: 'PROBLEM_DETAIL' });
      expect(byTestId(fixture, 'error-field-member-ef-message')).not.toBeNull();

      form.controls.format.setValue('CUSTOM_DTO');
      await settle();

      expect(byTestId<HTMLInputElement>(fixture, 'error-class-name')!.value).toBe('ApiError');
      expect(byTestId<HTMLInputElement>(fixture, 'error-field-name-ef-message')!.value).toBe('message');
      expect(byTestId(fixture, 'error-field-member-ef-message')).toBeNull();
    });
  });

  describe('clase y campos', () => {
    it('muestra la clase y los seis campos de fábrica, con los nombres del detalle', async () => {
      const { fixture } = await render();

      expect(byTestId<HTMLInputElement>(fixture, 'error-class-name')!.value).toBe('ErrorResponse');
      expect(page(fixture).textContent).toContain('Campos (6)');
      expect(byTestId<HTMLInputElement>(fixture, 'error-field-name-ef-status')!.value).toBe('status');
      expect(byTestId<HTMLInputElement>(fixture, 'error-detail-field-name')!.value).toBe('field');
      expect(byTestId(fixture, 'error-field-ef-details')?.textContent).toContain('Lista de objetos { field, message }');
      expect(byTestId(fixture, 'error-field-type-ef-details')).toBeNull();
    });

    it('el tipo solo ofrece los que admite el contenido', async () => {
      const { form } = await render();

      const options = await openSelect('error-field-type-ef-status');
      expect(options.map((o) => o.textContent?.trim())).toEqual(['String', 'Integer']);
      options[0].click();
      await settle();

      expect(form.controls.fields.at(1).controls.type.value).toBe('STRING');
    });

    it('un campo propio se agrega al final como String y admite valor fijo', async () => {
      const { fixture, form } = await render();

      await click(byTestId(fixture, 'add-error-field'));
      const field = last(form.controls.fields.controls);
      const id = field.controls.id.value;
      await type(byTestId<HTMLInputElement>(fixture, `error-field-fixed-${id}`), 'v1');

      expect(field.controls.kind.value).toBe('CUSTOM');
      expect(field.controls.type.value).toBe('STRING');
      expect(field.controls.fixedValue.value).toBe('v1');
      expect(byTestId(fixture, 'error-field-fixed-ef-status')).toBeNull();
    });

    it('al borrar un campo de fábrica ofrece volver a agregarlo con su id fijo', async () => {
      const { fixture, form } = await render();
      expect(byTestId(fixture, 'add-error-field-PATH')).toBeNull();

      await click(byTestId(fixture, 'error-field-delete-ef-path'));
      await click(byTestId(fixture, 'add-error-field-PATH'));

      expect(last(kinds(form))).toBe('PATH');
      expect(last(form.controls.fields.controls).controls.id.value).toBe('ef-path');
      expect(byTestId(fixture, 'add-error-field-PATH')).toBeNull();
    });

    it('mueve los campos; el primero no sube', async () => {
      const { fixture, form } = await render();
      expect(byTestId<HTMLButtonElement>(fixture, 'error-field-up-ef-timestamp')!.disabled).toBe(true);

      await click(byTestId(fixture, 'error-field-down-ef-timestamp'));

      expect(kinds(form).slice(0, 2)).toEqual(['STATUS', 'TIMESTAMP']);
    });

    it('sin campo de detalles no pide sus nombres', async () => {
      const { fixture } = await render();

      await click(byTestId(fixture, 'error-field-delete-ef-details'));

      expect(byTestId(fixture, 'error-detail-field-name')).toBeNull();
      expect(byTestId(fixture, 'add-error-field-DETAILS')).not.toBeNull();
    });
  });

  describe('casos', () => {
    it('validación y error inesperado no se pueden apagar; los demás sí', async () => {
      const { fixture, form } = await render();
      expect(checkbox(fixture, 'error-handler-enabled-eh-validation').disabled).toBe(true);
      expect(checkbox(fixture, 'error-handler-enabled-eh-unexpected').disabled).toBe(true);

      await click(checkbox(fixture, 'error-handler-enabled-eh-not-found'));

      expect(form.controls.handlers.at(0).controls.enabled.value).toBe(false);
      expect(byTestId(fixture, 'error-handler-eh-not-found')!.classList).toContain('off');
    });

    it('muestra el código fijo, el mensaje de fábrica en gris y los marcadores', async () => {
      const { fixture } = await render({
        ...DEFAULT_ERROR_RESPONSE,
        handlers: DEFAULT_ERROR_RESPONSE.handlers.map((h) => (h.kind === 'NOT_FOUND' ? { ...h, message: '' } : h)),
      });

      const row = byTestId(fixture, 'error-handler-eh-not-found')!;
      expect(row.textContent).toContain('404');
      expect(row.textContent).toContain('Marcadores: {entidad}, {id}');
      expect(byTestId<HTMLInputElement>(fixture, 'error-handler-message-eh-not-found')!.placeholder)
        .toBe('No existe {entidad} con id {id}');
      expect(byTestId(fixture, 'error-handler-status-eh-not-found')).toBeNull();
      expect(byTestId(fixture, 'error-handler-delete-eh-not-found')).toBeNull();
    });

    it('una excepción propia tiene código y nombre editables y se puede borrar', async () => {
      const { fixture, form } = await render();
      expect(page(fixture).textContent).toContain('Casos (8)');

      await click(byTestId(fixture, 'add-custom-handler'));
      const handler = last(form.controls.handlers.controls);
      const id = handler.controls.id.value;
      await type(byTestId<HTMLInputElement>(fixture, `error-handler-exception-${id}`), 'SaldoInsuficienteException');
      await type(byTestId<HTMLInputElement>(fixture, `error-handler-status-${id}`), '422');

      expect(handler.controls.exceptionClass.value).toBe('SaldoInsuficienteException');
      expect(handler.controls.status.value).toBe(422);

      await click(byTestId(fixture, `error-handler-delete-${id}`));
      expect(form.controls.handlers.length).toBe(8);
    });
  });

  describe('problemas y vista previa', () => {
    it('muestra los problemas en su fila y los generales arriba', async () => {
      const { fixture } = await render(DEFAULT_ERROR_RESPONSE, [
        { severity: 'ERROR', elementId: 'ef-path', location: 'ErrorResponse › path', message: 'Nombre repetido' },
        { severity: 'ERROR', elementId: 'error-response', location: 'ErrorResponse', message: 'Clase inválida' },
        { severity: 'WARNING', elementId: 'eh-not-found', location: 'ErrorResponse', message: 'Sin marcadores' },
      ]);

      const path = byTestId(fixture, 'error-field-ef-path')!;
      expect(path.textContent).toContain('Nombre repetido');
      expect(path.classList).toContain('has-errors');
      expect(byTestId(fixture, 'error-general-issues')?.textContent).toContain('Clase inválida');
      const notFound = byTestId(fixture, 'error-handler-eh-not-found')!;
      expect(notFound.textContent).toContain('Sin marcadores');
      expect(notFound.classList).not.toContain('has-errors');
    });

    it('muestra los ejemplos en JSON y, sin ellos, lo explica', async () => {
      const withExamples = await render(DEFAULT_ERROR_RESPONSE, [], [
        { label: 'Recurso no existe', status: 404, body: { status: 404, message: 'No existe Cliente con id 1' } },
      ]);
      const example = byTestId(withExamples.fixture, 'error-example-0')!;
      expect(example.textContent).toContain('Recurso no existe · 404');
      expect(example.querySelector('pre')?.textContent).toContain('"status": 404');
      withExamples.fixture.destroy();

      const without = await render();
      expect(byTestId(without.fixture, 'no-error-examples')).not.toBeNull();
    });
  });
});