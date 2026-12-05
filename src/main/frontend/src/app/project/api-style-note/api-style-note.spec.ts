import { TestBed } from "@angular/core/testing";
import { ApiStyle } from "../project.models";
import { ApiStyleNote, ApiStyleNoteContext, apiStyleNoteDocUrl, apiStyleNotes } from "./api-style-note";

describe('ApiStyleNote', () => {
  /**
   * Crea la nota con sus entradas.
   * @param context lugar del asistente
   * @param apiStyle forma elegida
   * @param reactive si el proyecto es reactivo
   * @returns el elemento del componente
   */
  function render(context: ApiStyleNoteContext, apiStyle: ApiStyle, reactive = false): HTMLElement {
    const fixture = TestBed.createComponent(ApiStyleNote);
    fixture.componentRef.setInput('context', context);
    fixture.componentRef.setInput('apiStyle', apiStyle);
    fixture.componentRef.setInput('reactive', reactive);
    TestBed.tick();
    return fixture.nativeElement as HTMLElement;
  }

  const href = (element: HTMLElement, testId: string) =>
    element.querySelector(`[data-testid="${testId}"]`)?.getAttribute('href') ?? null;

  it('con REST no hay nada que aclarar en Modelo ni en Postman', () => {
    expect(apiStyleNotes('MODEL', 'REST')).toEqual([]);
    expect(apiStyleNotes('POSTMAN', 'REST')).toEqual([]);
    expect(render('MODEL', 'REST').querySelector('[role="note"]')).toBeNull();
  });

  it('en Modelo, con solo SOAP, explica el SOAP Fault y las operaciones del WSDL, y enlaza su sección', () => {
    const element = render('MODEL', 'SOAP');
    const note = element.querySelector('[data-testid="api-style-note-MODEL"]')?.textContent ?? '';

    expect(note).toContain('SOAP Fault');
    expect(note).toContain('no con el DTO de error');
    expect(note).toContain('WSDL');
    expect(note).toContain('página');
    expect(href(element, 'api-style-note-doc-MODEL')).toBe('/docs/rest-y-soap#46-errores-soap-fault');
  });

  it('en Modelo, con REST y SOAP, aclara que el DTO de error es solo para la API REST', () => {
    const element = render('MODEL', 'REST_AND_SOAP');
    const note = element.querySelector('[data-testid="api-style-note-MODEL"]')?.textContent ?? '';

    expect(note).toContain('solo para la API REST');
    expect(note).toContain('valen para las dos APIs');
    expect(href(element, 'api-style-note-doc-MODEL')).toBe('/docs/rest-y-soap#5-rest-y-soap-en-el-mismo-proyecto');
  });

  it('en Postman explica las peticiones XML y, con las dos, las carpetas separadas', () => {
    const element = render('POSTMAN', 'SOAP');

    expect(element.querySelector('[data-testid="api-style-note-POSTMAN"]')?.textContent).toContain('sobre XML');
    expect(href(element, 'api-style-note-doc-POSTMAN')).toBe('/docs/rest-y-soap#9-postman-con-soap');
    expect(apiStyleNotes('POSTMAN', 'REST_AND_SOAP').join(' ')).toContain('carpetas distintas');
  });

  it('muestra un párrafo por nota más el enlace', () => {
    expect(render('MODEL', 'SOAP').querySelectorAll('[role="note"] p').length)
      .toBe(apiStyleNotes('MODEL', 'SOAP').length + 1);
  });

  it('en Proyecto enlaza la guía, la sección de la forma elegida y lo que genera el generador', () => {
    const element = render('PROJECT', 'SOAP');

    expect(element.querySelector('[role="note"]')).toBeNull();
    expect(href(element, 'api-style-doc')).toBe('/docs/rest-y-soap');
    expect(href(element, 'api-style-option-doc')).toBe('/docs/rest-y-soap#4-soap-con-spring-web-services');
    expect(element.querySelector('[data-testid="api-style-option-doc"]')?.textContent?.trim()).toBe('SOAP');
    expect(href(element, 'api-style-generator-doc')).toBe('/docs/rest-y-soap#10-qué-genera-el-generador');
    expect(element.querySelector('[data-testid="api-style-reactive-doc"]')).toBeNull();
  });

  it('en Proyecto, con un proyecto reactivo, enlaza por qué SOAP no funciona en reactivo', () => {
    const element = render('PROJECT', 'REST', true);

    expect(href(element, 'api-style-option-doc')).toBe('/docs/rest-y-soap#3-rest-con-spring-mvc');
    expect(href(element, 'api-style-reactive-doc')).toBe('/docs/rest-y-soap#6-soap-y-la-pila-reactiva');
  });

  it('cada lugar tiene su sección de la guía', () => {
    expect(apiStyleNoteDocUrl('PROJECT', 'REST_AND_SOAP')).toBe('/docs/rest-y-soap#5-rest-y-soap-en-el-mismo-proyecto');
    expect(apiStyleNoteDocUrl('MODEL', 'SOAP')).toBe('/docs/rest-y-soap#46-errores-soap-fault');
    expect(apiStyleNoteDocUrl('POSTMAN', 'REST_AND_SOAP')).toBe('/docs/rest-y-soap#9-postman-con-soap');
  });
});