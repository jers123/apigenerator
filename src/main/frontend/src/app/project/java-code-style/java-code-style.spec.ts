import { TestBed } from "@angular/core/testing";
import { CodeStyleContext } from "../code-style";
import { CodeStyleForm, projectForm } from "../project-form";
import { CodeStyle } from "../project.models";
import { JavaCodeStyle } from "./java-code-style";

describe('JavaCodeStyle', () => {
  /** Java 25 sin WebFlux, sin contenedores y con Javadoc, como un proyecto nuevo. */
  const java25: CodeStyleContext = { javaVersion: 25, reactive: false, container: 'NONE', javadoc: true };

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  /**
   * Crea el bloque con el estilo de un proyecto nuevo o el indicado.
   * @param context proyecto
   * @param style estilo inicial; sin él, el de un proyecto nuevo
   * @returns el componente y el formulario que edita
   */
  async function render(context: CodeStyleContext = java25, style?: CodeStyle) {
    const form: CodeStyleForm = projectForm().controls.options.controls.codeStyle;
    if (style) {
      form.setValue({ dataClasses: style.dataClasses, features: [...style.features] });
    }
    const fixture = TestBed.createComponent(JavaCodeStyle);
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('context', context);
    await settle();
    return { fixture, form };
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const byTestId = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  const checkbox = (fixture: { nativeElement: unknown }, feature: string) =>
    page(fixture).querySelector<HTMLInputElement>(`[data-testid="feature-${feature}"] input[type="checkbox"]`)!;

  it('enlaza las novedades de la versión elegida, la tabla comparativa y lo que usa el generador', async () => {
    const { fixture } = await render({ ...java25, javaVersion: 21 });

    const version = byTestId(fixture, 'java-version-doc') as HTMLAnchorElement;
    expect(version.textContent).toContain('Novedades de Java 21');
    expect(version.getAttribute('href')).toBe('/docs/java-comparativo#3-java-21-lts--septiembre-2023');
    expect(byTestId(fixture, 'java-comparison')?.getAttribute('href')).toContain('#62-evolución');
    expect(byTestId(fixture, 'java-generator-doc')?.getAttribute('href')).toContain('#8-qué-usa-el-generador');
    expect(byTestId(fixture, 'data-classes-doc')?.getAttribute('href')).toContain('#81-clases-de-datos');
    expect(byTestId(fixture, 'feature-doc-SWITCH_PATTERNS')?.getAttribute('href'))
      .toBe('/docs/java-comparativo#pattern-matching-en-switch');
  });

  it('muestra las siete características: las que sirven, marcadas; la que no, bloqueada con su motivo', async () => {
    const { fixture } = await render();

    expect(page(fixture).querySelectorAll('.feature')).toHaveLength(7);
    expect(checkbox(fixture, 'SWITCH_PATTERNS').checked).toBe(true);
    expect(checkbox(fixture, 'SWITCH_PATTERNS').disabled).toBe(false);
    expect(checkbox(fixture, 'CONTAINER_JVM').checked).toBe(false);
    expect(checkbox(fixture, 'CONTAINER_JVM').disabled).toBe(true);
    expect(byTestId(fixture, 'feature-reason-CONTAINER_JVM')?.textContent).toContain('Docker o Podman');
    expect(byTestId(fixture, 'code-style-notice')).toBeNull();
  });

  it('marcar y desmarcar mantiene el orden del backend', async () => {
    const { fixture, form } = await render();

    checkbox(fixture, 'TEXT_BLOCKS').click();
    await settle();
    expect(form.controls.features.value).not.toContain('TEXT_BLOCKS');

    checkbox(fixture, 'TEXT_BLOCKS').click();
    await settle();
    expect(form.controls.features.value.slice(0, 3)).toEqual(['SEALED_EXCEPTIONS', 'TEXT_BLOCKS', 'LOCAL_VAR']);
  });

  it('al bajar la versión desmarca y bloquea lo que ya no aplica, y lo avisa', async () => {
    const { fixture, form } = await render();

    fixture.componentRef.setInput('context', { ...java25, javaVersion: 17 });
    await settle();

    expect(form.controls.features.value).toEqual(['SEALED_EXCEPTIONS', 'TEXT_BLOCKS', 'LOCAL_VAR']);
    expect(checkbox(fixture, 'VIRTUAL_THREADS').disabled).toBe(true);
    expect(byTestId(fixture, 'feature-reason-VIRTUAL_THREADS')?.textContent).toContain('Java 21');
    expect(byTestId(fixture, 'code-style-notice')?.textContent).toContain(
      'Se desmarcaron porque ya no aplican: Pattern matching en switch, Virtual threads, Javadoc en Markdown (///).',
    );

    byTestId(fixture, 'code-style-notice-ok')!.click();
    await settle();
    expect(byTestId(fixture, 'code-style-notice')).toBeNull();
  });

  it('al subir de nuevo la versión desbloquea, pero no vuelve a marcar', async () => {
    const { fixture, form } = await render({ ...java25, javaVersion: 17 });

    fixture.componentRef.setInput('context', java25);
    await settle();

    expect(checkbox(fixture, 'VIRTUAL_THREADS').disabled).toBe(false);
    expect(checkbox(fixture, 'VIRTUAL_THREADS').checked).toBe(false);
    expect(form.controls.features.value).not.toContain('VIRTUAL_THREADS');
  });

  it('con WebFlux, sin Javadoc o con un contenedor aplica cada regla', async () => {
    const { fixture, form } = await render();

    fixture.componentRef.setInput('context', { ...java25, reactive: true, javadoc: false, container: 'DOCKER' });
    await settle();

    expect(form.controls.features.value).not.toContain('VIRTUAL_THREADS');
    expect(form.controls.features.value).not.toContain('MARKDOWN_JAVADOC');
    expect(byTestId(fixture, 'feature-reason-VIRTUAL_THREADS')?.textContent).toContain('reactivo');
    expect(byTestId(fixture, 'feature-reason-MARKDOWN_JAVADOC')?.textContent).toContain('Javadoc activado');
    expect(checkbox(fixture, 'CONTAINER_JVM').disabled).toBe(false);
    expect(byTestId(fixture, 'code-style-notice')?.textContent).toContain('Se desmarcaron');
  });

  it('un borrador con algo que no aplica lo desmarca al abrir y lo avisa en singular', async () => {
    const { fixture, form } = await render(java25, { dataClasses: 'RECORD', features: ['TEXT_BLOCKS', 'CONTAINER_JVM'] });

    expect(form.controls.features.value).toEqual(['TEXT_BLOCKS']);
    expect(byTestId(fixture, 'code-style-notice')?.textContent)
      .toContain('Se desmarcó porque ya no aplica: JVM optimizada en la imagen');
  });

  it('elige record o clase y explica cada uno', async () => {
    const { fixture, form } = await render();
    expect(byTestId(fixture, 'data-classes-hint')?.textContent).toContain('el compilador genera constructor');

    page(fixture).querySelector<HTMLButtonElement>('[data-testid="data-classes-CLASS"] button')!.click();
    await settle();

    expect(form.controls.dataClasses.value).toBe('CLASS');
    expect(byTestId(fixture, 'data-classes-hint')?.textContent).toContain('con Lombok si agregas esa dependencia');
  });
});