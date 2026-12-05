import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import { toObservable, toSignal } from "@angular/core/rxjs-interop";
import { ReactiveFormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { map, startWith, switchMap } from "rxjs";
import { addEnumValue, EnumForm, EnumValueForm, moveEnumValue, removeEnumValue } from "../../model/model-form";
import { ModelIssue } from "../../model/model.models";

/**
 * Etiqueta que se deriva de una constante; igual que `EnumValue.effectiveLabel`
 * del backend: en minúsculas, con la primera letra en mayúscula y los guiones
 * bajos como espacios.
 * @param name constante, por ejemplo `PENDIENTE_PAGO`
 * @returns por ejemplo `Pendiente pago`, o vacío si la constante está vacía
 */
export function derivedLabel(name: string): string {
  const text = name.trim().toLowerCase().replaceAll('_', ' ');
  return text === '' ? '' : text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Editor de un enum del modelo: su nombre y sus valores, en orden. Cada
 * valor tiene una constante y una etiqueta opcional; sin etiqueta, se
 * muestra en gris la que se deriva de la constante.
 */
@Component({
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  selector: 'app-enum-editor',
  styleUrl: './enum-editor.css',
  templateUrl: './enum-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EnumEditor {
  /** Enum que se edita. */
  readonly modelEnum = input.required<EnumForm>();

  /** Problemas del modelo; el editor muestra los de sus valores. */
  readonly issues = input<readonly ModelIssue[]>([]);

  /** Valor del enum; se actualiza con cada cambio. */
  private readonly state = toSignal(
    toObservable(this.modelEnum).pipe(
      switchMap((modelEnum) => modelEnum.valueChanges.pipe(startWith(null), map(() => modelEnum.getRawValue()))),
    ),
  );

  /** Filas de los valores, en orden. */
  protected readonly rows = computed<readonly EnumValueForm[]>(() => {
    this.state();
    return [...this.modelEnum().controls.values.controls];
  });

  /** Problemas por id interno de valor. */
  private readonly issuesById = computed<ReadonlyMap<string, readonly ModelIssue[]>>(() => {
    const grouped = new Map<string, ModelIssue[]>();
    for (const issue of this.issues()) {
      if (issue.elementId !== null) {
        grouped.set(issue.elementId, [...(grouped.get(issue.elementId) ?? []), issue]);
      }
    }
    return grouped;
  });

  /** Agrega un valor vacío al final. */
  protected add(): void {
    addEnumValue(this.modelEnum());
  }

  /**
   * Borra un valor.
   * @param index posición del valor
   */
  protected remove(index: number): void {
    removeEnumValue(this.modelEnum(), index);
  }

  /**
   * Sube o baja un valor una posición.
   * @param index posición del valor
   * @param step `-1` para subirlo, `1` para bajarlo
   */
  protected move(index: number, step: -1 | 1): void {
    moveEnumValue(this.modelEnum(), index, step);
  }

  /**
   * Al salir de la constante, la deja en mayúsculas con guion bajo en vez
   * de espacios o guiones.
   * @param value fila del valor
   */
  protected normalize(value: EnumValueForm): void {
    const name = value.controls.name;
    const normalized = name.value.trim().toUpperCase().replace(/[\s-]+/g, '_');
    if (normalized !== name.value) {
      name.setValue(normalized);
    }
  }

  /**
   * Etiqueta derivada de un valor, para mostrarla en gris.
   * @param value fila del valor
   * @returns la etiqueta que se usará si no se escribe otra
   */
  protected placeholderOf(value: EnumValueForm): string {
    return derivedLabel(value.controls.name.value);
  }

  /**
   * Problemas de un valor.
   * @param id id interno del valor
   * @returns sus problemas, en orden
   */
  protected issuesOf(id: string): readonly ModelIssue[] {
    return this.issuesById().get(id) ?? [];
  }

  /**
   * Indica si un valor tiene errores.
   * @param id id interno del valor
   * @returns `true` si alguno de sus problemas es error
   */
  protected hasErrors(id: string): boolean {
    return this.issuesOf(id).some((issue) => issue.severity === 'ERROR');
  }
}