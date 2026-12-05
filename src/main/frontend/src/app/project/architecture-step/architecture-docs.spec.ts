import { ARCHITECTURE_DOCS, combinationDocUrl, COMPATIBILITY_MAP_URL, patternDocUrl, styleDocUrl, TOXIC_COMBINATIONS_URL } from "./architecture-docs";
import { ArchitectureStyle } from "../project.models";

describe('architecture-docs', () => {
  it('enlaza los tres documentos en orden', () => {
    expect(ARCHITECTURE_DOCS.map((link) => link.url)).toEqual([
      '/docs/01-arquitecturas-de-software',
      '/docs/02-patrones-de-diseno',
      '/docs/03-combinaciones-arquitectura-patrones',
    ]);
  });

  it('cada estilo tiene su sección en el documento de arquitecturas', () => {
    const styles: readonly ArchitectureStyle[] = [
      'LAYERED', 'PACKAGE_BY_FEATURE', 'HEXAGONAL', 'ONION', 'CLEAN', 'VERTICAL_SLICE', 'MODULITH',
    ];

    for (const style of styles) {
      expect(styleDocUrl(style)).toMatch(/^\/docs\/01-arquitecturas-de-software#\d+-/);
    }
    expect(styleDocUrl('HEXAGONAL')).toBe('/docs/01-arquitecturas-de-software#61-hexagonal-ports--adapters--cockburn-2005');
  });

  it('un patrón apunta a su sección, o a ninguna si los documentos no lo tratan', () => {
    expect(patternDocUrl('STRATEGY')).toBe('/docs/02-patrones-de-diseno#61-strategy');
    expect(patternDocUrl('CQRS')).toBe('/docs/01-arquitecturas-de-software#67-cqrs-y-event-sourcing');
    expect(patternDocUrl('SPECIFICATION')).toBeNull();
    expect(patternDocUrl('NO_EXISTE')).toBeNull();
  });

  it('cada combinación canónica apunta a su sección, y el mapa y las tóxicas a las suyas', () => {
    expect(combinationDocUrl('CRUD_COHESIVE'))
      .toBe('/docs/03-combinaciones-arquitectura-patrones#combinación-2--crud-cohesionado');
    expect(combinationDocUrl('NO_EXISTE')).toBeNull();
    expect(COMPATIBILITY_MAP_URL).toContain('#2-mapa-de-compatibilidad');
    expect(TOXIC_COMBINATIONS_URL).toContain('#4-combinaciones-tóxicas');
  });
});