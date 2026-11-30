import { Clipboard } from '@angular/cdk/clipboard';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { DiagramViewer } from '../diagram-viewer/diagram-viewer';
import { Diagram, DomainModel, ModelDiagrams, ModelIssue } from '../model.models';
import { ModelApi } from '../model-api';
import { downloadTextFile } from '../../shared/download';
import { problemMessage } from '../../shared/problem-detail';

/** Diagrama que se muestra: lógico (clases) o físico (entidad‑relación). */
export type DiagramView = 'LOGICAL' | 'PHYSICAL';

/** Final del nombre del SVG de cada vista. */
const FILE_SUFFIXES: Readonly<Record<DiagramView, string>> = {
  LOGICAL: 'clases',
  PHYSICAL: 'entidad-relacion',
};

/** Inicio del nombre del SVG si no hay artifactId. */
const DEFAULT_FILE_BASE = 'modelo';

/** Datos con los que se piden los diagramas. */
interface DiagramRequest {
  /** Modelo a dibujar. */
  readonly model: DomainModel;
  /** Motor de la base de desarrollo, o `null`. */
  readonly engineId: string | null;
}

/**
 * Indica si un modelo tiene algo que dibujar.
 * @param model modelo
 * @returns `true` si tiene superclases o entidades
 */
function hasElements(model: DomainModel): boolean {
  return model.entities.length > 0 || model.superclasses.length > 0;
}

/**
 * Diagramas del modelo con el selector Físico / Lógico. El físico usa los
 * tipos SQL del motor de desarrollo y se deshabilita sin él. Si el modelo
 * tiene errores, los lista con detalle.
 *
 * En modo editable también copia el texto Mermaid, descarga el SVG, informa
 * la tabla o clase pulsada y deja pulsar cada error. Sin él, solo se ve y se
 * hace zoom.
 */
@Component({
  imports: [MatButtonModule, MatButtonToggleModule, MatProgressBarModule, DiagramViewer],
  selector: 'app-model-diagram',
  styleUrl: './model-diagram.css',
  templateUrl: './model-diagram.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModelDiagram {
  /** Modelo a dibujar, o `null` mientras no hay. */
  readonly model = input<DomainModel | null>(null);

  /** Motor de la base de desarrollo, o `null` si no hay. */
  readonly engineId = input<string | null>(null);

  /** Problemas del modelo; solo se listan los errores. */
  readonly issues = input<readonly ModelIssue[]>([]);

  /** Si se puede copiar, descargar y elegir elementos. */
  readonly editable = input(false);

  /** artifactId del proyecto, para el nombre del SVG. */
  readonly artifactId = input('');

  /** Id interno de la entidad o superclase pulsada en el diagrama. */
  readonly elementSelected = output<string>();

  /** Error pulsado en el aviso. */
  readonly issueSelected = output<ModelIssue>();

  /** Cliente de la API del modelo. */
  private readonly api = inject(ModelApi);

  /** Portapapeles del navegador. */
  private readonly clipboard = inject(Clipboard);

  /** Visor del diagrama, para descargar lo que muestra. */
  private readonly viewer = viewChild(DiagramViewer);

  /** Motor recortado, o `null` si no hay. */
  protected readonly engine = computed(() => this.engineId()?.trim() || null);

  /** Vista elegida; sin motor, siempre la lógica. */
  protected readonly view = linkedSignal<string | null, DiagramView>({
    source: this.engine,
    computation: (engine, previous) => (engine === null ? 'LOGICAL' : (previous?.value ?? 'LOGICAL')),
  });

  /** Petición de diagramas, o `undefined` si no hay nada que dibujar. */
  private readonly request = computed<DiagramRequest | undefined>(() => {
    const model = this.model();
    return model !== null && hasElements(model) ? { model, engineId: this.engine() } : undefined;
  });

  /** Si el modelo no tiene nada que dibujar. */
  protected readonly empty = computed(() => this.request() === undefined);

  /** Diagramas calculados por el servidor. */
  protected readonly diagrams = rxResource({
    params: () => this.request(),
    stream: ({ params }) => this.api.diagrams(params.model, params.engineId),
  });

  /** Últimos diagramas recibidos; se conservan mientras llegan los siguientes. */
  private readonly latest = linkedSignal<ModelDiagrams | undefined, ModelDiagrams | null>({
    source: () => (this.diagrams.hasValue() ? this.diagrams.value() : undefined),
    computation: (value, previous) => value ?? previous?.value ?? null,
  });

  /** Diagrama de la vista elegida, o `null`. */
  protected readonly current = computed<Diagram | null>(() => {
    const diagrams = this.latest();
    if (!diagrams) {
      return null;
    }
    return this.view() === 'PHYSICAL' ? diagrams.er : diagrams.classes;
  });

  /** Motivo por el que no llegaron los diagramas, o `null`. */
  protected readonly loadError = computed(() => {
    const error = this.diagrams.error();
    return error ? problemMessage(error) : null;
  });

  /** Errores del modelo; los avisos no afectan al diagrama. */
  protected readonly errors = computed(() => this.issues().filter((issue) => issue.severity === 'ERROR'));

  /** Resultado de la última copia, o `null`. */
  protected readonly copyStatus = signal<string | null>(null);

  /**
   * Cambia de vista.
   * @param view vista elegida
   */
  protected chooseView(view: DiagramView): void {
    this.view.set(view);
    this.copyStatus.set(null);
  }

  /** Copia al portapapeles el texto Mermaid de la vista actual. */
  protected copy(): void {
    const source = this.current()?.source;
    if (!source) {
      return;
    }
    this.copyStatus.set(this.clipboard.copy(source) ? 'Texto Mermaid copiado.' : 'No se pudo copiar el texto.');
  }

  /** Descarga el SVG que se ve, con el artifactId y el tipo de diagrama en el nombre. */
  protected download(): void {
    const svg = this.viewer()?.markup();
    if (!svg) {
      return;
    }
    const base = this.artifactId().trim() || DEFAULT_FILE_BASE;
    downloadTextFile(`${base}-${FILE_SUFFIXES[this.view()]}.svg`, svg, 'image/svg+xml');
  }
}