import { TestBed } from "@angular/core/testing";
import { MERMAID_CONFIG, MERMAID_LOADER, MermaidApi, MermaidLoader, MermaidRenderer } from "./mermaid-renderer";

describe('MermaidRenderer', () => {
  /** Mermaid falso que devuelve un SVG con el id que recibe. */
  function fakeMermaid() {
    return {
      initialize: vi.fn(),
      render: vi.fn(async (id: string) => ({ svg: `<svg id="${id}"></svg>`, diagramType: 'er' })),
    };
  }

  function setup(load: MermaidLoader): MermaidRenderer {
    TestBed.configureTestingModule({ providers: [{ provide: MERMAID_LOADER, useValue: load }] });
    return TestBed.inject(MermaidRenderer);
  }

  it('carga Mermaid una vez, lo configura en modo estricto y devuelve cada SVG con un id distinto', async () => {
    const mermaid = fakeMermaid();
    const load = vi.fn(async () => mermaid as unknown as MermaidApi);
    const renderer = setup(load);

    const first = await renderer.render('erDiagram');
    const second = await renderer.render('classDiagram');

    expect(load).toHaveBeenCalledTimes(1);
    expect(mermaid.initialize).toHaveBeenCalledTimes(1);
    expect(mermaid.initialize).toHaveBeenCalledWith(MERMAID_CONFIG);
    expect(MERMAID_CONFIG.securityLevel).toBe('strict');
    expect(mermaid.render).toHaveBeenNthCalledWith(1, expect.any(String), 'erDiagram');
    expect(first).not.toBe(second);
  });

  it('si Mermaid no carga, rechaza y lo vuelve a intentar en el siguiente dibujo', async () => {
    const mermaid = fakeMermaid();
    const load = vi.fn()
      .mockRejectedValueOnce(new Error('sin red'))
      .mockResolvedValueOnce(mermaid as unknown as MermaidApi);
    const renderer = setup(load);

    await expect(renderer.render('erDiagram')).rejects.toThrow('sin red');
    await expect(renderer.render('erDiagram')).resolves.toContain('<svg');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('si el texto no es válido, rechaza con el error de Mermaid', async () => {
    const mermaid = fakeMermaid();
    mermaid.render.mockRejectedValueOnce(new Error('Parse error on line 2'));
    const renderer = setup(async () => mermaid as unknown as MermaidApi);

    await expect(renderer.render('erDiagram\n  mal')).rejects.toThrow('Parse error');
  });
});