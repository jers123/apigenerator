import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatRadioModule } from '@angular/material/radio';
import { ARCHITECTURE_DOCS, combinationDocUrl, COMPATIBILITY_MAP_URL, patternDocUrl, styleDocUrl, TOXIC_COMBINATIONS_URL } from './architecture-docs';
import { ArchitectureStyle, ArchitectureStyleInfo, CanonicalCombinationInfo, Compatibility, DesignPatternId, DesignPatternInfo, ModuleLayout, ModuleLayoutInfo, PatternFamily, ToxicCombinationInfo } from '../project.models';
import { ArchitectureForm } from '../project-form';
import { ProjectApi } from '../project-api';
import { problemMessage } from '../../shared/problem-detail';

/** Patrones de una misma familia, tal como se muestran. */
interface PatternSection {
  /** Familia. */
  readonly family: PatternFamily;
  /** Nombre legible de la familia. */
  readonly label: string;
  /** Patrones de la familia, en el orden del catálogo. */
  readonly patterns: readonly DesignPatternInfo[];
}

/** Texto de cada marca de compatibilidad. */
const COMPATIBILITY_LABELS: Readonly<Record<Compatibility, string>> = {
  NATIVE: 'Incluido por el estilo',
  COMPATIBLE: 'Opcional',
  CONTRAINDICATED: 'Contraindicado',
  NOT_APPLICABLE: 'No aplica',
};

/**
 * Indica si dos listas de ids tienen los mismos elementos, sin importar el orden.
 * @param a primera lista
 * @param b segunda lista
 * @returns `true` si tienen los mismos ids
 */
function sameIds(a: readonly DesignPatternId[], b: readonly DesignPatternId[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

/**
 * Paso "Arquitectura" del asistente: estilo, reparto en módulos y patrones.
 *
 * Se puede partir de una combinación canónica, que fija el estilo y sus
 * patrones opcionales. Muestra todos los patrones, también los que no se
 * pueden elegir, con su compatibilidad con el estilo actual, y avisa de las
 * combinaciones tóxicas. Solo guarda en el formulario los opcionales que
 * marca el usuario; los nativos los agrega el servidor. Cada estilo, patrón
 * y combinación enlaza a su sección de la documentación.
 */
@Component({
  imports: [MatButtonToggleModule, MatCheckboxModule, MatFormFieldModule, MatProgressBarModule, MatRadioModule, MatSelectModule],
  selector: 'app-architecture-step',
  styleUrl: './architecture-step.css',
  templateUrl: './architecture-step.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArchitectureStep {
  /** Formulario del paso. */
  readonly form = input.required<ArchitectureForm>();

  /** Cliente de la API del proyecto. */
  private readonly projectApi = inject(ProjectApi);

  /** Texto de cada marca de compatibilidad. */
  protected readonly compatibilityLabels = COMPATIBILITY_LABELS;

  /** Enlaces a los tres documentos. */
  protected readonly docs = ARCHITECTURE_DOCS;

  /** Enlace al mapa de compatibilidad. */
  protected readonly compatibilityMapUrl = COMPATIBILITY_MAP_URL;

  /** Enlace a las combinaciones tóxicas. */
  protected readonly toxicDocUrl = TOXIC_COMBINATIONS_URL;

  /** Catálogo de estilos y patrones. */
  protected readonly catalog = rxResource({ stream: () => this.projectApi.architectures() });

  /** Estilos, o vacía mientras carga. */
  protected readonly styles = computed<readonly ArchitectureStyleInfo[]>(() =>
    this.catalog.hasValue() ? this.catalog.value().styles : [],
  );

  /** Repartos en módulos, o vacía mientras carga. */
  protected readonly layouts = computed<readonly ModuleLayoutInfo[]>(() =>
    this.catalog.hasValue() ? this.catalog.value().layouts : [],
  );

  /** Combinaciones canónicas, o vacía mientras carga. */
  protected readonly combinations = computed<readonly CanonicalCombinationInfo[]>(() =>
    this.catalog.hasValue() ? (this.catalog.value().combinations ?? []) : [],
  );

  /** Todos los patrones, o vacía mientras carga. */
  private readonly patterns = computed<readonly DesignPatternInfo[]>(() =>
    this.catalog.hasValue() ? this.catalog.value().patterns : [],
  );

  /** Combinaciones tóxicas, o vacía mientras carga. */
  private readonly toxicCombinations = computed<readonly ToxicCombinationInfo[]>(() =>
    this.catalog.hasValue() ? (this.catalog.value().toxicCombinations ?? []) : [],
  );

  /** Patrones agrupados por familia, en el orden del catálogo. */
  protected readonly sections = computed<readonly PatternSection[]>(() => {
    const byFamily = new Map<PatternFamily, DesignPatternInfo[]>();
    for (const pattern of this.patterns()) {
      byFamily.set(pattern.family, [...(byFamily.get(pattern.family) ?? []), pattern]);
    }
    return [...byFamily].map(([family, patterns]) => ({ family, label: patterns[0].familyLabel, patterns }));
  });

  /** Aviso de los patrones quitados al cambiar de estilo, o `null`. */
  protected readonly removedNotice = signal<string | null>(null);

  /** Mensaje si el catálogo no se pudo cargar. */
  protected readonly loadError = computed(() => {
    const error = this.catalog.error();
    return error ? problemMessage(error) : null;
  });

  /**
   * Estilo elegido.
   * @returns id del estilo del formulario
   */
  protected style(): ArchitectureStyle {
    return this.form().controls.style.value;
  }

  /**
   * Datos del estilo elegido.
   * @returns el estilo del catálogo, o `undefined` mientras carga
   */
  protected styleInfo(): ArchitectureStyleInfo | undefined {
    return this.styles().find((style) => style.id === this.style());
  }

  /**
   * Compatibilidad de un patrón con el estilo elegido.
   * @param pattern patrón del catálogo
   * @returns su marca para ese estilo
   */
  protected compatibilityOf(pattern: DesignPatternInfo): Compatibility {
    return pattern.compatibility[this.style()];
  }

  /**
   * Indica si el usuario puede marcar o desmarcar un patrón.
   * @param pattern patrón del catálogo
   * @returns `true` solo para los opcionales
   */
  protected isSelectable(pattern: DesignPatternInfo): boolean {
    return this.compatibilityOf(pattern) === 'COMPATIBLE';
  }

  /**
   * Indica si un patrón quedará en el proyecto.
   * @param pattern patrón del catálogo
   * @returns `true` si es nativo, o si es opcional y está marcado
   */
  protected isChecked(pattern: DesignPatternInfo): boolean {
    const compatibility = this.compatibilityOf(pattern);
    return (
      compatibility === 'NATIVE' ||
      (compatibility === 'COMPATIBLE' && this.form().controls.patterns.value.includes(pattern.id))
    );
  }

  /**
   * Combinación canónica que coincide con lo elegido: mismo estilo y los
   * mismos patrones opcionales.
   * @returns la combinación, o `null` si lo elegido es personalizado
   */
  protected matchingCombination(): CanonicalCombinationInfo | null {
    const style = this.style();
    const chosen = this.form().controls.patterns.value;
    return this.combinations().find((combination) => combination.style === style
      && sameIds(combination.patterns, chosen)) ?? null;
  }

  /**
   * Combinaciones tóxicas de lo elegido; misma regla que `ToxicCombination`
   * del backend.
   * @returns las que tienen todos sus patrones en el proyecto sin ser todos
   *   nativos del estilo, en el orden del catálogo
   */
  protected toxicWarnings(): readonly ToxicCombinationInfo[] {
    const byId = new Map(this.patterns().map((pattern) => [pattern.id, pattern]));
    const included = (id: DesignPatternId): boolean => {
      const pattern = byId.get(id);
      return pattern !== undefined && this.isChecked(pattern);
    };
    const native = (id: DesignPatternId): boolean => byId.get(id)?.compatibility[this.style()] === 'NATIVE';
    return this.toxicCombinations().filter((toxic) =>
      toxic.patterns.every(included) && !toxic.patterns.every(native));
  }

  /**
   * Documentación de un estilo.
   * @param style estilo
   * @returns ruta del visor a su sección
   */
  protected styleDoc(style: ArchitectureStyle): string {
    return styleDocUrl(style);
  }

  /**
   * Documentación de un patrón.
   * @param pattern patrón del catálogo
   * @returns ruta del visor a su sección, o `null` si no se trata
   */
  protected patternDoc(pattern: DesignPatternInfo): string | null {
    return patternDocUrl(pattern.id);
  }

  /**
   * Documentación de una combinación.
   * @param combination combinación canónica
   * @returns ruta del visor a su sección, o `null` si no se conoce
   */
  protected combinationDoc(combination: CanonicalCombinationInfo): string | null {
    return combinationDocUrl(combination.id);
  }

  /**
   * Marca o desmarca un patrón opcional.
   * @param pattern patrón del catálogo
   * @param checked nuevo estado de la casilla
   */
  protected togglePattern(pattern: DesignPatternInfo, checked: boolean): void {
    const control = this.form().controls.patterns;
    const others = control.value.filter((id) => id !== pattern.id);
    control.setValue(checked ? [...others, pattern.id] : others);
  }

  /**
   * Parte de una combinación canónica: fija su estilo y reemplaza los
   * patrones opcionales por los suyos.
   * @param id id de la combinación, o `null` si se eligió «Personalizada»
   */
  protected applyCombination(id: string | null): void {
    const combination = this.combinations().find((candidate) => candidate.id === id);
    if (!combination) {
      return;
    }
    this.chooseStyle(combination.style);
    const optional = new Set(this.patterns()
      .filter((pattern) => pattern.compatibility[combination.style] === 'COMPATIBLE')
      .map((pattern) => pattern.id));
    this.form().controls.patterns.setValue(combination.patterns.filter((pattern) => optional.has(pattern)));
    this.removedNotice.set(null);
  }

  /**
   * Cambia de estilo: quita los patrones que dejan de ser opcionales, avisa
   * de los que ya no se pueden usar y vuelve a un solo módulo si el estilo no
   * admite varios.
   * @param style estilo nuevo
   */
  protected chooseStyle(style: ArchitectureStyle): void {
    const controls = this.form().controls;
    controls.style.setValue(style);

    const chosen = this.patterns().filter((pattern) => controls.patterns.value.includes(pattern.id));
    const lost = chosen.filter((pattern) => !['NATIVE', 'COMPATIBLE'].includes(pattern.compatibility[style]));
    controls.patterns.setValue(
      chosen.filter((pattern) => pattern.compatibility[style] === 'COMPATIBLE').map((pattern) => pattern.id),
    );
    this.removedNotice.set(
      lost.length > 0
        ? `Se quitaron porque no se pueden usar con este estilo: ${lost.map((pattern) => pattern.label).join(', ')}.`
        : null,
    );

    if (!this.styleInfo()?.multiModule) {
      controls.layout.setValue('SINGLE_MODULE');
    }
  }

  /**
   * Cambia el reparto en módulos.
   * @param layout reparto elegido
   */
  protected chooseLayout(layout: ModuleLayout): void {
    this.form().controls.layout.setValue(layout);
  }
}