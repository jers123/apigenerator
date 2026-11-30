import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, linkedSignal, output, resource, signal, untracked, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Diagram, DiagramNode } from '../model.models';
import { MermaidRenderer } from '../../shared/mermaid-renderer';

/** Zoom mínimo. */
export const MIN_SCALE = 0.1;

/** Zoom máximo. */
export const MAX_SCALE = 4;

/** Factor de cada paso de zoom. */
export const ZOOM_STEP = 1.2;

/** Movimiento mínimo, en píxeles, para que pulsar y arrastrar no cuente como clic. */
const DRAG_THRESHOLD_PX = 3;

/** Id que Mermaid da a una tabla (`entity-cliente-0`) o clase (`classId-Cliente-0`), con o sin prefijo. */
const NODE_ID = /(?:^|-)(?:entity|classId)-([A-Za-z0-9_]+)-\d+$/;

/** Diagrama dibujado. */
interface Drawing {
  /** SVG que devolvió Mermaid. */
  readonly svg: string;
  /** Tablas o clases con su elemento del modelo. */
  readonly nodes: readonly DiagramNode[];
  /** Tipo de diagrama: la primera línea del texto, por ejemplo `erDiagram`. */
  readonly kind: string;
}

/** Punto en píxeles. */
interface Point {
  /** Horizontal. */
  readonly x: number;
  /** Vertical. */
  readonly y: number;
}

/** Arrastre en curso. */
interface Drag {
  /** Dónde empezó el puntero. */
  readonly start: Point;
  /** Desplazamiento del diagrama al empezar. */
  readonly origin: Point;
}

/** Tamaño en píxeles. */
interface Size {
  /** Ancho. */
  readonly width: number;
  /** Alto. */
  readonly height: number;
}

/**
 * Tipo de un diagrama.
 * @param source texto Mermaid
 * @returns la primera línea, por ejemplo `classDiagram`
 */
function kindOf(source: string): string {
  return source.trimStart().split('\n', 1)[0].trim();
}

/**
 * Ajusta un zoom a los límites.
 * @param scale zoom pedido
 * @returns zoom entre {@link MIN_SCALE} y {@link MAX_SCALE}
 */
function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

/**
 * Tamaño real de un SVG de Mermaid, sacado de su `viewBox`.
 * @param svg SVG dibujado
 * @returns ancho y alto, o ceros si no se conocen
 */
function naturalSize(svg: SVGSVGElement): Size {
  const box = (svg.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  if (box.length === 4 && box[2] > 0 && box[3] > 0) {
    return { width: box[2], height: box[3] };
  }
  return { width: 0, height: 0 };
}

/**
 * Tabla o clase del modelo que corresponde a un grupo del SVG.
 * @param group grupo `g.node` del SVG
 * @param nodes tablas o clases por identificador Mermaid
 * @returns la tabla o clase, o `null` si el grupo no es de ninguna
 */
function nodeOf(group: Element, nodes: ReadonlyMap<string, DiagramNode>): DiagramNode | null {
  const dataId = group.getAttribute('data-id');
  if (dataId !== null && nodes.has(dataId)) {
    return nodes.get(dataId) ?? null;
  }
  const match = NODE_ID.exec(group.id);
  return match === null ? null : (nodes.get(match[1]) ?? null);
}

/**
 * Mensaje legible de un error.
 * @param error error de Mermaid
 * @returns su mensaje
 */
function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Dibuja un diagrama Mermaid con zoom y desplazamiento. Si es seleccionable,
 * cada tabla o clase se puede pulsar (o elegir con Enter) e informa su
 * elemento del modelo. Mientras se dibuja una versión nueva, se conserva la
 * anterior; al cambiar de tipo de diagrama, se ajusta al espacio disponible.
 */
@Component({
  imports: [MatButtonModule],
  selector: 'app-diagram-viewer',
  styleUrl: './diagram-viewer.css',
  templateUrl: './diagram-viewer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiagramViewer {
  /** Diagrama a dibujar, o `null` para dejarlo vacío. */
  readonly diagram = input<Diagram | null>(null);

  /** Si las tablas y clases se pueden pulsar. */
  readonly selectable = input(false);

  /** Id interno del elemento de la tabla o clase pulsada. */
  readonly nodeSelected = output<string>();

  /** Dibuja el texto Mermaid. */
  private readonly renderer = inject(MermaidRenderer);

  /** Área visible; recibe la rueda y el arrastre. */
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');

  /** Contenedor del SVG; se mueve y escala. */
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');

  /** Dibujo del diagrama actual. */
  private readonly rendering = resource({
    params: () => this.diagram() ?? undefined,
    loader: async ({ params }): Promise<Drawing> => ({
      svg: await this.renderer.render(params.source),
      nodes: params.nodes,
      kind: kindOf(params.source),
    }),
  });

  /** Último dibujo terminado; se conserva mientras llega el siguiente. */
  private readonly drawing = linkedSignal<Drawing | null | undefined, Drawing | null>({
    source: () => {
      if (this.diagram() === null) {
        return null;
      }
      return this.rendering.hasValue() ? this.rendering.value() : undefined;
    },
    computation: (current, previous) => (current === undefined ? (previous?.value ?? null) : current),
  });

  /** SVG que se muestra, tal como lo devolvió Mermaid, o `null`. */
  readonly markup = computed(() => this.drawing()?.svg ?? null);

  /** Motivo por el que no se pudo dibujar, o `null`. */
  protected readonly renderError = computed(() => {
    const error = this.rendering.error();
    return error ? errorMessage(error) : null;
  });

  /** Zoom actual. */
  protected readonly scale = signal(1);

  /** Desplazamiento del diagrama dentro del área visible. */
  protected readonly offset = signal<Point>({ x: 0, y: 0 });

  /** Si se está arrastrando. */
  protected readonly dragging = signal(false);

  /** Zoom en porcentaje, por ejemplo `120 %`. */
  protected readonly zoomLabel = computed(() => `${Math.round(this.scale() * 100)} %`);

  /** Transformación CSS del contenedor. */
  protected readonly transform = computed(() => {
    const { x, y } = this.offset();
    return `translate(${x}px, ${y}px) scale(${this.scale()})`;
  });

  /** Tamaño real del SVG dibujado. */
  private size: Size = { width: 0, height: 0 };

  /** Tipo del último diagrama dibujado; al cambiar, se ajusta el zoom. */
  private drawnKind: string | null = null;

  /** Arrastre en curso, o `null`. */
  private drag: Drag | null = null;

  /** Si el último pulsar fue un arrastre; así no cuenta como clic. */
  private moved = false;

  /** Inserta cada dibujo nuevo en la página. */
  constructor() {
    afterRenderEffect(() => {
      const drawing = this.drawing();
      const host = this.content().nativeElement;
      untracked(() => this.draw(host, drawing));
    });
  }

  /** Acerca un paso, con centro en el medio del área visible. */
  protected zoomIn(): void {
    const area = this.viewport().nativeElement;
    this.zoomBy(ZOOM_STEP, area.clientWidth / 2, area.clientHeight / 2);
  }

  /** Aleja un paso, con centro en el medio del área visible. */
  protected zoomOut(): void {
    const area = this.viewport().nativeElement;
    this.zoomBy(1 / ZOOM_STEP, area.clientWidth / 2, area.clientHeight / 2);
  }

  /** Ajusta el zoom para que el diagrama completo quepa, sin agrandarlo, y lo centra. */
  protected fit(): void {
    const area = this.viewport().nativeElement;
    const { width, height } = this.size;
    if (width === 0 || height === 0 || area.clientWidth === 0 || area.clientHeight === 0) {
      this.actualSize();
      return;
    }
    const scale = clampScale(Math.min(area.clientWidth / width, area.clientHeight / height, 1));
    this.scale.set(scale);
    this.offset.set({
      x: (area.clientWidth - width * scale) / 2,
      y: Math.max((area.clientHeight - height * scale) / 2, 0),
    });
  }

  /** Vuelve al tamaño real, arriba a la izquierda. */
  protected actualSize(): void {
    this.scale.set(1);
    this.offset.set({ x: 0, y: 0 });
  }

  /**
   * Con Ctrl, la rueda hace zoom con centro en el puntero; sin Ctrl, no hace nada.
   * @param event evento de la rueda
   */
  protected onWheel(event: WheelEvent): void {
    if (!event.ctrlKey) {
      return;
    }
    event.preventDefault();
    const rect = this.viewport().nativeElement.getBoundingClientRect();
    this.zoomBy(event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, event.clientX - rect.left, event.clientY - rect.top);
  }

  /**
   * Empieza un posible arrastre con el botón principal.
   * @param event evento del puntero
   */
  protected startDrag(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    this.drag = { start: { x: event.clientX, y: event.clientY }, origin: this.offset() };
    this.moved = false;
  }

  /**
   * Mueve el diagrama si el puntero se desplazó lo suficiente.
   * @param event evento del puntero
   */
  protected moveDrag(event: PointerEvent): void {
    if (!this.drag) {
      return;
    }
    const dx = event.clientX - this.drag.start.x;
    const dy = event.clientY - this.drag.start.y;
    if (!this.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
      return;
    }
    this.moved = true;
    this.dragging.set(true);
    this.offset.set({ x: this.drag.origin.x + dx, y: this.drag.origin.y + dy });
  }

  /** Termina el arrastre. */
  protected endDrag(): void {
    this.drag = null;
    this.dragging.set(false);
  }

  /**
   * Cambia el zoom dejando quieto un punto del área visible.
   * @param factor multiplicador del zoom
   * @param centerX punto fijo, horizontal, relativo al área visible
   * @param centerY punto fijo, vertical, relativo al área visible
   */
  private zoomBy(factor: number, centerX: number, centerY: number): void {
    const previous = this.scale();
    const next = clampScale(previous * factor);
    const ratio = next / previous;
    const { x, y } = this.offset();
    this.scale.set(next);
    this.offset.set({ x: centerX - (centerX - x) * ratio, y: centerY - (centerY - y) * ratio });
  }

  /**
   * Inserta un dibujo, le da su tamaño real y, si corresponde, lo hace seleccionable.
   * @param host contenedor del SVG
   * @param drawing dibujo, o `null` para vaciar
   */
  private draw(host: HTMLElement, drawing: Drawing | null): void {
    host.innerHTML = drawing?.svg ?? '';
    const svg = host.querySelector('svg');
    if (!drawing || !svg) {
      this.drawnKind = null;
      return;
    }
    this.size = naturalSize(svg);
    if (this.size.width > 0) {
      svg.setAttribute('width', `${this.size.width}`);
      svg.setAttribute('height', `${this.size.height}`);
    }
    svg.style.maxWidth = 'none';
    if (this.selectable()) {
      this.bindNodes(svg, drawing.nodes);
    }
    if (drawing.kind !== this.drawnKind) {
      this.drawnKind = drawing.kind;
      this.fit();
    }
  }

  /**
   * Hace que cada tabla o clase conocida se pueda pulsar o elegir con Enter.
   * @param svg SVG insertado
   * @param nodes tablas o clases del diagrama
   */
  private bindNodes(svg: SVGSVGElement, nodes: readonly DiagramNode[]): void {
    const byName = new Map(nodes.map((node) => [node.name, node]));
    for (const group of Array.from(svg.querySelectorAll<SVGGElement>('g.node'))) {
      const node = nodeOf(group, byName);
      if (!node) {
        continue;
      }
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.setAttribute('aria-label', `Editar ${node.name}`);
      group.style.cursor = 'pointer';
      group.addEventListener('click', () => {
        if (!this.moved) {
          this.nodeSelected.emit(node.elementId);
        }
      });
      group.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          this.nodeSelected.emit(node.elementId);
        }
      });
    }
  }
}