import { TestBed } from "@angular/core/testing";
import { projectForm, TestStyleForm } from "../project-form";
import { TestFeature } from "../project.models";
import { TestStyleContext } from "../test-style";
import { TestStyleOptions } from "./test-style-options";

describe('TestStyleOptions', () => {
  /** Proyecto nuevo: pruebas activadas, sin modelo ni base y sin versión conocida. */
  const empty: TestStyleContext = {
    unitTests: true, entities: false, validations: false, integrationTests: false, dates: false,
    springBootVersion: null,
  };

  /** Proyecto con todo y Spring Boot 4.2. */
  const full: TestStyleContext = {
    unitTests: true, entities: true, validations: true, integrationTests: true, dates: true,
    springBootVersion: '4.2.0',
  };

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  /**
   * Crea el bloque con el estilo de un proyecto nuevo o el indicado.
   * @param context proyecto
   * @param features opciones elegidas; sin ellas, las recomendadas
   * @returns el componente y el formulario que edita
   */
  async function render(context: TestStyleContext = empty, features?: readonly TestFeature[]) {
    const form: TestStyleForm = projectForm().controls.options.controls.testStyle;
    if (features) {
      form.controls.features.setValue([...features]);
    }
    const fixture = TestBed.createComponent(TestStyleOptions);
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('context', context);
    await settle();
    return { fixture, form };
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const byTestId = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  const checkbox = (fixture: { nativeElement: unknown }, feature: TestFeature) =>
    page(fixture).querySelector<HTMLInputElement>(`[data-testid="test-feature-${feature}"] input[type="checkbox"]`)!;

  it('enlaza lo que usa el generador, lo automático, la guía y cada opción', async () => {
    const { fixture } = await render();

    expect(byTestId(fixture, 'test-generator-doc')?.getAttribute('href')).toContain('#21-qué-usa-el-generador');
    expect(byTestId(fixture, 'test-automatic-doc')?.getAttribute('href')).toContain('#211-lo-que-el-generador');
    expect(byTestId(fixture, 'test-doc')?.getAttribute('href')).toBe('/docs/pruebas-unitarias-java-spring-boot');
    expect(byTestId(fixture, 'test-feature-doc-COVERAGE')?.getAttribute('href')).toContain('#cobertura-con-jacoco');
  });

  it('en un proyecto nuevo marca @DisplayName y bloquea las que necesitan entidades', async () => {
    const { fixture } = await render();

    expect(page(fixture).querySelectorAll('.feature')).toHaveLength(9);
    expect(checkbox(fixture, 'DISPLAY_NAME').checked).toBe(true);
    expect(checkbox(fixture, 'NESTED').checked).toBe(false);
    expect(checkbox(fixture, 'NESTED').disabled).toBe(true);
    expect(byTestId(fixture, 'test-feature-reason-NESTED')?.textContent).toContain('entidad');
    expect(checkbox(fixture, 'TAGS').disabled).toBe(false);
    expect(checkbox(fixture, 'TAGS').checked).toBe(false);
  });

  it('lo bloqueado se conserva y reaparece marcado cuando vuelve a aplicar', async () => {
    const { fixture, form } = await render();
    expect(form.controls.features.value).toContain('NESTED');

    fixture.componentRef.setInput('context', full);
    await settle();

    expect(checkbox(fixture, 'NESTED').checked).toBe(true);
    expect(checkbox(fixture, 'NESTED').disabled).toBe(false);
    expect(byTestId(fixture, 'test-feature-reason-NESTED')).toBeNull();
  });

  it('marcar y desmarcar mantiene el orden del backend', async () => {
    const { fixture, form } = await render(full);

    checkbox(fixture, 'COVERAGE').click();
    checkbox(fixture, 'ORDERED_INTEGRATION').click();
    await settle();
    expect(form.controls.features.value)
      .toEqual(['DISPLAY_NAME', 'NESTED', 'ORDERED_INTEGRATION', 'PARAMETERIZED', 'ARGUMENT_CAPTOR', 'COVERAGE']);

    checkbox(fixture, 'DISPLAY_NAME').click();
    await settle();
    expect(form.controls.features.value).not.toContain('DISPLAY_NAME');
  });

  it('con Spring Boot anterior a 4.2 bloquea la zona horaria', async () => {
    const { fixture } = await render({ ...full, springBootVersion: '4.1.2' }, ['DEFAULT_TIME_ZONE']);

    expect(checkbox(fixture, 'DEFAULT_TIME_ZONE').disabled).toBe(true);
    expect(checkbox(fixture, 'DEFAULT_TIME_ZONE').checked).toBe(false);
    expect(byTestId(fixture, 'test-feature-reason-DEFAULT_TIME_ZONE')?.textContent).toContain('Spring Boot 4.2');
  });
});