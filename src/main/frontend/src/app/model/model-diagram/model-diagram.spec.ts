import { Clipboard } from "@angular/cdk/clipboard";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting, TestRequest } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { ModelDiagram } from "./model-diagram";
import { DomainModel, EMPTY_DOMAIN_MODEL, ModelDiagrams, ModelIssue } from "../model.models";
import { MermaidRenderer } from "../../shared/mermaid-renderer";

describe('ModelDiagram', () => {
  let http: HttpTestingController;

  const model: DomainModel = {
    ...EMPTY_DOMAIN_MODEL,
    entities: [{
      id: 'e-cliente', name: 'Cliente', tableName: null, resourcePath: null, sequenceName: null,
      superclassId: null, attributes: [], relations: [],
    }],
  };

  const diagrams: ModelDiagrams = {
    er: { source: 'erDiagram\n    cliente {\n    }\n', nodes: [{ name: 'cliente', elementId: 'e-cliente' }] },
    classes: { source: 'classDiagram\n    class Cliente\n', nodes: [{ name: 'Cliente', elementId: 'e-cliente' }] },
  };

  /** SVG falso: una tabla si es entidad‑relación, una clase si no. */
  const svgOf = (source: string) => source.startsWith('erDiagram')
    ? '<svg viewBox="0 0 100 50"><g class="node" id="entity-cliente-0"></g></svg>'
    : '<svg viewBox="0 0 100 50"><g class="node" id="classId-Cliente-0"></g></svg>';

  const nameError: ModelIssue = {
    severity: 'ERROR', elementId: 'e-cliente', location: 'Cliente', message: 'El nombre está repetido',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MermaidRenderer, useValue: { render: (source: string) => Promise.resolve(svgOf(source)) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  const diagramCall = (): TestRequest => http.expectOne((request) => request.url === '/api/v1/models/diagrams');

  async function render(inputs: { engineId?: string | null; issues?: readonly ModelIssue[]; editable?: boolean; shown?: DomainModel } = {}) {
    const fixture = TestBed.createComponent(ModelDiagram);
    fixture.componentRef.setInput('model', inputs.shown ?? model);
    fixture.componentRef.setInput('engineId', inputs.engineId ?? null);
    fixture.componentRef.setInput('issues', inputs.issues ?? []);
    fixture.componentRef.setInput('editable', inputs.editable ?? true);
    fixture.componentRef.setInput('artifactId', 'api-clientes');
    const selectedIssues: ModelIssue[] = [];
    fixture.componentInstance.issueSelected.subscribe((issue) => selectedIssues.push(issue));
    await settle();
    return { fixture, selectedIssues };
  }

  async function answer(call: TestRequest, response: ModelDiagrams = diagrams): Promise<void> {
    call.flush(response);
    await settle();
    await settle();
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const byTestId = <T extends HTMLElement = HTMLElement>(fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<T>(`[data-testid="${testId}"]`);

  async function click(element: HTMLElement | null): Promise<void> {
    element!.click();
    await settle();
  }

  it('abre en Lógico, pide los diagramas con el motor y dibuja el de clases', async () => {
    const { fixture } = await render({ engineId: 'postgresql' });

    const call = diagramCall();
    expect(call.request.params.get('engineId')).toBe('postgresql');
    await answer(call);

    expect(page(fixture).querySelector('#classId-Cliente-0')).not.toBeNull();
    expect(byTestId(fixture, 'physical-hint')).toBeNull();
  });

  it('cambia a Físico y dibuja el diagrama entidad‑relación', async () => {
    const { fixture } = await render({ engineId: 'postgresql' });
    await answer(diagramCall());

    await click(page(fixture).querySelector<HTMLElement>('[data-testid="view-physical"] button'));
    await settle();

    expect(page(fixture).querySelector('#entity-cliente-0')).not.toBeNull();
  });

  it('sin base de desarrollo deshabilita Físico, lo explica y pide los diagramas sin motor', async () => {
    const { fixture } = await render({ engineId: null });

    const call = diagramCall();
    expect(call.request.params.has('engineId')).toBe(false);
    await answer(call, { ...diagrams, er: null });

    expect(page(fixture).querySelector<HTMLButtonElement>('[data-testid="view-physical"] button')!.disabled).toBe(true);
    expect(byTestId(fixture, 'physical-hint')?.textContent).toContain('Bases de datos');
  });

  it('lista cada error con su ubicación y mensaje, y al pulsarlo lo informa', async () => {
    const warning: ModelIssue = { ...nameError, severity: 'WARNING', message: 'Solo es un aviso' };
    const { fixture, selectedIssues } = await render({ issues: [nameError, warning] });
    await answer(diagramCall());

    const text = byTestId(fixture, 'diagram-warning')?.textContent ?? '';
    expect(text).toContain('1 error');
    expect(text).toContain('Cliente: El nombre está repetido');
    expect(text).not.toContain('Solo es un aviso');

    await click(byTestId(fixture, 'diagram-issue-0'));
    expect(selectedIssues).toEqual([nameError]);
  });

  it('copia el texto Mermaid de la vista actual', async () => {
    const copy = vi.spyOn(TestBed.inject(Clipboard), 'copy').mockReturnValue(true);
    const { fixture } = await render({ engineId: 'postgresql' });
    await answer(diagramCall());

    await click(byTestId(fixture, 'copy-mermaid'));

    expect(copy).toHaveBeenCalledWith(diagrams.classes.source);
    expect(byTestId(fixture, 'copy-status')?.textContent).toContain('copiado');
  });

  it('descarga el SVG con el artifactId y el tipo de diagrama', async () => {
    const names: string[] = [];
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:svg'), revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    const { fixture } = await render({ engineId: 'postgresql' });
    await answer(diagramCall());

    await click(page(fixture).querySelector<HTMLElement>('[data-testid="view-physical"] button'));
    await settle();
    await click(byTestId(fixture, 'download-svg'));

    expect(names).toEqual(['api-clientes-entidad-relacion.svg']);
  });

  it('sin superclases ni entidades no pide nada e invita a agregarlas', async () => {
    const { fixture } = await render({ shown: EMPTY_DOMAIN_MODEL });

    http.expectNone((request) => request.url === '/api/v1/models/diagrams');
    expect(byTestId(fixture, 'diagram-empty')).not.toBeNull();
  });

  it('solo para ver: sin copiar, descargar ni tablas o clases seleccionables', async () => {
    const { fixture } = await render({ engineId: 'postgresql', editable: false, issues: [nameError] });
    await answer(diagramCall());

    expect(byTestId(fixture, 'copy-mermaid')).toBeNull();
    expect(byTestId(fixture, 'download-svg')).toBeNull();
    expect(byTestId(fixture, 'diagram-issue-0')).toBeNull();
    expect(page(fixture).querySelector('g.node')?.getAttribute('tabindex')).toBeNull();
  });
});