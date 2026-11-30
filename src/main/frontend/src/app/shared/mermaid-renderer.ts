import { inject, InjectionToken, Service } from '@angular/core';
import { Mermaid, MermaidConfig } from 'mermaid';

/** Parte de Mermaid que se usa. */
export type MermaidApi = Pick<Mermaid, 'initialize' | 'render'>;

/** Carga Mermaid; se cambia en las pruebas. */
export type MermaidLoader = () => Promise<MermaidApi>;

/** Carga diferida de Mermaid: queda en un archivo aparte que solo se baja al dibujar. */
export const MERMAID_LOADER = new InjectionToken<MermaidLoader>('MERMAID_LOADER', {
  factory: () => () => import('mermaid').then((module) => module.default),
});

/** Configuración de Mermaid: sin scripts ni enlaces, tema gris y sin dibujar los errores. */
export const MERMAID_CONFIG: MermaidConfig = {
  startOnLoad: false,
  securityLevel: 'strict',
  theme: 'neutral',
  suppressErrorRendering: true,
};

/** Prefijo de los ids de los SVG dibujados. */
const ID_PREFIX = 'mermaid-diagram-';

/**
 * Convierte texto Mermaid en SVG. Carga Mermaid la primera vez que se usa y
 * lo configura una sola vez.
 */
@Service()
export class MermaidRenderer {
  /** Carga de Mermaid. */
  private readonly load = inject(MERMAID_LOADER);

  /** Mermaid ya cargado y configurado, o `null` si aún no se pidió o falló. */
  private api: Promise<MermaidApi> | null = null;

  /** Cantidad de diagramas dibujados, para que cada SVG tenga un id distinto. */
  private count = 0;

  /**
   * Dibuja un diagrama.
   * @param source texto Mermaid
   * @returns promesa con el SVG; se rechaza si Mermaid no carga o el texto no es válido
   */
  async render(source: string): Promise<string> {
    this.count += 1;
    const id = `${ID_PREFIX}${this.count}`;
    const api = await this.mermaid();
    const result = await api.render(id, source);
    return result.svg;
  }

  /**
   * Mermaid listo para dibujar; si la carga falla, se reintenta en el siguiente dibujo.
   * @returns promesa con Mermaid configurado
   */
  private mermaid(): Promise<MermaidApi> {
    this.api ??= this.load().then(
      (api) => {
        api.initialize(MERMAID_CONFIG);
        return api;
      },
      (error: unknown) => {
        this.api = null;
        throw error;
      },
    );
    return this.api;
  }
}