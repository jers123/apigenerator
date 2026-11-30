import { TestBed } from "@angular/core/testing";
import { DiagramViewer } from "./diagram-viewer";
import { Diagram } from "../model.models";
import { MermaidRenderer } from "../../shared/mermaid-renderer";

describe('DiagramViewer', () => {
  /** SVG como los de Mermaid: una clase por id con prefijo, otra por data-id y una sin elemento. */
  const SVG = '<svg viewBox="0 0 300 200" style="max-width: 300px">'
    + '<g class="node" id="mermaid-diagram-1-classId-Cliente-0"><text>Cliente</text></g>'
    + '<g class="node" data-id="Pedido" id="otro"><text>Pedido</text></g>'
    + '<g class="node" id="classId-Suelta-2"><text>Suelta</text></g>'
    + '</svg>';

  const diagram: Diagram = {
    source: 'classDiagram\n    class Cliente\n',
    nodes: [
      { name: 'Cliente', elementId: 'e-cliente' },
      { name: 'Pedido', elementId: 'e-pedido' },
    ],
  };

  let draw: (source: string) => Promise<string>;

  beforeEach(() => {
    draw = () => Promise.resolve(SVG);
    TestBed.configureTestingModule({
      providers: [{ provide: MermaidRenderer, useValue: { render: (source: string) => draw(source) } }],
    });
  });

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  async function render(selectable = false, shown: Diagram | null = diagram) {
    const fixture = TestBed.createComponent(DiagramViewer);
    fixture.componentRef.setInput('diagram', shown);
    fixture.componentRef.setInput('selectable', selectable);
    const selected: string[] = [];
    fixture.componentInstance.nodeSelected.subscribe((id) => selected.push(id));
    await settle();
    await settle();
    return { fixture, selected };
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const byTestId = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<HTMLElement>(`[data-testid="${testId}"]`);

  async function click(element: Element | null): Promise<void> {
    element!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
  }

  it('dibuja el SVG de Mermaid con su tamaño real', async () => {
    const { fixture } = await render();

    const svg = page(fixture).querySelector('svg')!;
    expect(svg.getAttribute('width')).toBe('300');
    expect(svg.getAttribute('height')).toBe('200');
    expect(svg.style.maxWidth).toBe('none');
    expect(fixture.componentInstance.markup()).toBe(SVG);
  });

  it('acerca, aleja y vuelve al 100 %', async () => {
    const { fixture } = await render();
    expect(byTestId(fixture, 'zoom-level')?.textContent).toContain('100 %');

    await click(byTestId(fixture, 'zoom-in'));
    expect(byTestId(fixture, 'zoom-level')?.textContent).toContain('120 %');

    await click(byTestId(fixture, 'zoom-reset'));
    await click(byTestId(fixture, 'zoom-out'));
    expect(byTestId(fixture, 'zoom-level')?.textContent).toContain('83 %');
    expect(byTestId(fixture, 'diagram-content')?.style.transform).toContain('scale(0.83');
  });

  it('si es seleccionable, pulsar o elegir con Enter una tabla o clase informa su elemento', async () => {
    const { fixture, selected } = await render(true);
    const nodes = page(fixture).querySelectorAll<SVGGElement>('g.node');

    await click(nodes[0]);
    await click(nodes[1]);
    nodes[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(selected).toEqual(['e-cliente', 'e-pedido', 'e-cliente']);
    expect(nodes[0].getAttribute('role')).toBe('button');
    expect(nodes[2].getAttribute('tabindex')).toBeNull();
  });

  it('si no es seleccionable, pulsar no informa nada', async () => {
    const { fixture, selected } = await render(false);

    await click(page(fixture).querySelector('g.node'));

    expect(selected).toEqual([]);
    expect(page(fixture).querySelector('g.node')?.getAttribute('tabindex')).toBeNull();
  });

  it('muestra el motivo si Mermaid no puede dibujar', async () => {
    draw = () => Promise.reject(new Error('Parse error on line 3'));
    const { fixture } = await render();

    expect(byTestId(fixture, 'render-error')?.textContent).toContain('Parse error on line 3');
  });

  it('sin diagrama queda vacío', async () => {
    const { fixture } = await render();

    fixture.componentRef.setInput('diagram', null);
    await settle();

    expect(page(fixture).querySelector('svg')).toBeNull();
    expect(fixture.componentInstance.markup()).toBeNull();
  });
});