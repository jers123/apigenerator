import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { map, startWith, switchMap } from 'rxjs';
import { compareText, SCALAR_TYPES_ALPHABETICAL } from '../../database/engine-admin/engine-form';
import { addAttribute, attributeConstraintRules, attributeFilterModes, AttributeForm, clearUnsupportedConstraints, constraintRules, ConstraintRules } from '../../model/model-form';
import { ATTRIBUTE_ACCESSES, FILTER_MODES, FilterModeOption, ModelEnum, ModelIssue, SCALAR_TYPES, ScalarType, TEMPORAL_RULES } from '../../model/model.models';
import { DatabaseEngine } from '../../database/database.models';
import { chosenKey, chosenLabel, findChoice, SqlTypeGroup, sqlTypeGroups } from '../../model/sql-type-choices';

/** Prefijo de la clave de un enum en el selector de tipo; ningún tipo Java ni tipo SQL empieza así. */
const ENUM_KEY_PREFIX = 'enum:';

/** Enum que se puede elegir como tipo. */
export interface EnumChoice {
  /** Clave de la opción: el prefijo y el id interno del enum. */
  readonly key: string;
  /** Id interno del enum. */
  readonly id: string;
  /** Nombre del enum, o `(enum sin nombre)`. */
  readonly label: string;
}

/**
 * Tabla editable de los atributos de una entidad o superclase. Cada fila se
 * expande para editar las restricciones que admite su tipo y cómo aparece en
 * la API: acceso y filtro del listado. Con base de desarrollo, el tipo se
 * elige entre los tipos SQL del motor, agrupados por tipo Java; sin ella,
 * entre los tipos Java en orden alfabético. En ambos casos, los enums del
 * modelo van al final en su propio grupo.
 */
@Component({
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  selector: 'app-attribute-table',
  styleUrl: './attribute-table.css',
  templateUrl: './attribute-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttributeTable {
  /** Atributos que se editan. */
  readonly attributes = input.required<FormArray<AttributeForm>>();

  /** Columna derivada por id interno de atributo, calculada por el servidor. */
  readonly columns = input<Readonly<Record<string, string>>>({});

  /** Problemas del modelo; la tabla muestra los de sus atributos. */
  readonly issues = input<readonly ModelIssue[]>([]);

  /** Motor de la base de desarrollo, o `null` si el proyecto no tiene. */
  readonly engine = input<DatabaseEngine | null>(null);

  /** Enums del modelo, que se ofrecen como tipo. */
  readonly enums = input<readonly ModelEnum[]>([]);

  /** Tipos Java que se ofrecen sin base de desarrollo, en orden alfabético. */
  protected readonly types = SCALAR_TYPES_ALPHABETICAL;

  /** Restricciones de tiempo que se ofrecen. */
  protected readonly temporalRules = TEMPORAL_RULES;

  /** Accesos que se ofrecen. */
  protected readonly accesses = ATTRIBUTE_ACCESSES;

  /** Tipos SQL del motor, agrupados por tipo Java. */
  protected readonly groups = computed<readonly SqlTypeGroup[]>(() => sqlTypeGroups(this.engine()));

  /** Enums que se ofrecen, en orden alfabético. */
  protected readonly enumChoices = computed<readonly EnumChoice[]>(() =>
    this.enums()
      .map((modelEnum) => ({
        key: AttributeTable.enumKey(modelEnum.id),
        id: modelEnum.id,
        label: AttributeTable.enumLabel(modelEnum),
      }))
      .sort((a, b) => compareText(a.label, b.label)),
  );

  /** Valor de la lista; se actualiza con cada cambio. */
  private readonly state = toSignal(
    toObservable(this.attributes).pipe(
      switchMap((attributes) => attributes.valueChanges.pipe(startWith(null), map(() => attributes.getRawValue()))),
    ),
  );

  /** Filas de la tabla, en orden. */
  protected readonly rows = computed<readonly AttributeForm[]>(() => {
    this.state();
    return [...this.attributes().controls];
  });

  /** Problemas por id interno de atributo. */
  private readonly issuesById = computed<ReadonlyMap<string, readonly ModelIssue[]>>(() => {
    const grouped = new Map<string, ModelIssue[]>();
    for (const issue of this.issues()) {
      if (issue.elementId !== null) {
        grouped.set(issue.elementId, [...(grouped.get(issue.elementId) ?? []), issue]);
      }
    }
    return grouped;
  });

  /** Id del atributo con los detalles abiertos, o `null`. */
  protected readonly expanded = signal<string | null>(null);

  /**
   * Clave de un enum en el selector de tipo.
   * @param enumId id interno del enum
   * @returns el prefijo y el id
   */
  private static enumKey(enumId: string): string {
    return `${ENUM_KEY_PREFIX}${enumId}`;
  }

  /**
   * Nombre visible de un enum.
   * @param modelEnum enum del modelo
   * @returns su nombre recortado, o `(enum sin nombre)`
   */
  private static enumLabel(modelEnum: ModelEnum): string {
    const name = modelEnum.name.trim();
    return name === '' ? '(enum sin nombre)' : name;
  }

  /** Agrega un atributo al final. */
  protected add(): void {
    addAttribute(this.attributes());
  }

  /**
   * Borra un atributo.
   * @param index posición en la lista
   */
  protected remove(index: number): void {
    const attributes = this.attributes();
    if (this.expanded() === attributes.at(index).controls.id.value) {
      this.expanded.set(null);
    }
    attributes.removeAt(index);
  }

  /**
   * Abre o cierra los detalles de un atributo.
   * @param id id interno del atributo
   */
  protected toggle(id: string): void {
    this.expanded.update((current) => (current === id ? null : id));
  }

  /**
   * Aplica lo elegido en el selector de tipo y quita las restricciones y el
   * filtro que el nuevo tipo no admite.
   * - Un enum: lo guarda y deja el tipo SQL vacío.
   * - Un tipo SQL: el atributo toma su tipo Java y guarda la plantilla,
   *   también si es la predeterminada.
   * - Un tipo Java, sin base de desarrollo: lo guarda sin tipo SQL.
   * @param attribute fila del atributo
   * @param key clave de la opción elegida
   */
  protected choose(attribute: AttributeForm, key: string): void {
    const a = attribute.controls;
    if (key.startsWith(ENUM_KEY_PREFIX)) {
      a.enumId.setValue(key.slice(ENUM_KEY_PREFIX.length));
      a.sqlType.setValue(null);
    } else if (this.engine()) {
      const choice = findChoice(this.groups(), key);
      if (!choice) {
        return;
      }
      a.enumId.setValue(null);
      a.type.setValue(choice.javaType);
      a.sqlType.setValue(choice.template);
    } else {
      a.enumId.setValue(null);
      a.type.setValue(key as ScalarType);
      a.sqlType.setValue(null);
    }
    clearUnsupportedConstraints(attribute);
  }

  /**
   * Opción que usa un atributo, para marcarla en la lista.
   * @param attribute fila del atributo
   * @returns la del enum; con base de desarrollo, la del tipo SQL (sin uno
   *   elegido, la del predeterminado); sin ella, el tipo Java
   */
  protected keyOf(attribute: AttributeForm): string | null {
    const { enumId, type, sqlType } = attribute.controls;
    if (enumId.value !== null) {
      return AttributeTable.enumKey(enumId.value);
    }
    return this.engine() ? chosenKey(this.engine(), type.value, sqlType.value) : type.value;
  }

  /**
   * Texto del selector cerrado cuando lo elegido es una de sus opciones.
   * @param attribute fila del atributo
   * @returns por ejemplo `EstadoPedido (enum)`, `varchar({length}) - (String)` o `String`
   */
  protected triggerOf(attribute: AttributeForm): string {
    const { enumId, type, sqlType } = attribute.controls;
    if (enumId.value !== null) {
      const choice = this.enumChoices().find((candidate) => candidate.id === enumId.value);
      return choice ? `${choice.label} (enum)` : '';
    }
    if (this.engine()) {
      return chosenLabel(this.engine(), type.value, sqlType.value);
    }
    return SCALAR_TYPES.find((option) => option.value === type.value)?.label ?? '';
  }

  /**
   * Texto del selector cuando lo elegido no es ninguna de sus opciones; el
   * selector solo muestra su texto propio si encuentra la opción.
   * @param attribute fila del atributo
   * @returns `Enum inexistente` si su enum ya no está; si no, `Elige` con
   *   base de desarrollo o vacío sin ella
   */
  protected placeholderOf(attribute: AttributeForm): string {
    const enumId = attribute.controls.enumId.value;
    if (enumId !== null && !this.enumChoices().some((candidate) => candidate.id === enumId)) {
      return 'Enum inexistente';
    }
    return this.engine() ? 'Elige' : '';
  }

  /**
   * Restricciones que admite un atributo.
   * @param attribute fila del atributo
   * @returns grupos permitidos; ninguno si usa un enum
   */
  protected rulesOf(attribute: AttributeForm): ConstraintRules {
    return attributeConstraintRules(attribute);
  }

  /**
   * Filtros que admite un atributo.
   * @param attribute fila del atributo
   * @returns opciones de filtro de su tipo, en el orden del backend
   */
  protected filtersOf(attribute: AttributeForm): readonly FilterModeOption[] {
    const allowed = attributeFilterModes(attribute);
    return FILTER_MODES.filter((option) => allowed.includes(option.value));
  }

  /**
   * Indica si un atributo admite alguna restricción.
   * @param rules grupos permitidos
   * @returns `true` si admite al menos uno
   */
  protected acceptsAny(rules: ConstraintRules): boolean {
    return rules.length || rules.text || rules.range || rules.digits || rules.temporal;
  }

  /**
   * Unidad de la longitud de un atributo.
   * @param attribute fila del atributo
   * @returns `bytes` para `byte[]`; `car.` para textos
   */
  protected lengthUnit(attribute: AttributeForm): string {
    return attribute.controls.type.value === 'BYTES' ? 'bytes' : 'car.';
  }

  /**
   * Columna derivada de un atributo, para mostrarla en gris.
   * @param id id interno del atributo
   * @returns la columna, o vacío si aún no llega
   */
  protected columnPlaceholderOf(id: string): string {
    return this.columns()[id] ?? '';
  }

  /**
   * Problemas de un atributo.
   * @param id id interno del atributo
   * @returns sus problemas, en orden
   */
  protected issuesOf(id: string): readonly ModelIssue[] {
    return this.issuesById().get(id) ?? [];
  }

  /**
   * Indica si un atributo tiene errores.
   * @param id id interno del atributo
   * @returns `true` si alguno de sus problemas es error
   */
  protected hasErrors(id: string): boolean {
    return this.issuesOf(id).some((issue) => issue.severity === 'ERROR');
  }

  /**
   * Resumen corto de las restricciones y la API de un atributo.
   * @param attribute fila del atributo
   * @returns por ejemplo `máx. 120 car. · email · solo escritura · filtro: contiene`, o vacío si no tiene
   */
  protected summaryOf(attribute: AttributeForm): string {
    const c = attribute.controls.constraints.getRawValue();
    const unit = this.lengthUnit(attribute);
    const parts: string[] = [];
    if (c.minLength !== null) {
      parts.push(`mín. ${c.minLength} ${unit}`);
    }
    if (c.maxLength !== null) {
      parts.push(`máx. ${c.maxLength} ${unit}`);
    }
    if (c.min !== null) {
      parts.push(`≥ ${c.min}`);
    }
    if (c.max !== null) {
      parts.push(`≤ ${c.max}`);
    }
    if (c.integerDigits !== null || c.fractionDigits !== null) {
      parts.push(`${c.integerDigits ?? '?'} enteros, ${c.fractionDigits ?? '?'} decimales`);
    }
    if (c.pattern.trim() !== '') {
      parts.push('patrón');
    }
    if (c.email) {
      parts.push('email');
    }
    if (c.temporal !== null) {
      parts.push(TEMPORAL_RULES.find((rule) => rule.value === c.temporal)?.label.toLowerCase() ?? '');
    }
    const access = attribute.controls.access.value;
    if (access !== 'READ_WRITE') {
      parts.push(ATTRIBUTE_ACCESSES.find((option) => option.value === access)?.label.toLowerCase() ?? '');
    }
    const filter = attribute.controls.filter.value;
    if (filter !== 'NONE') {
      parts.push(`filtro: ${FILTER_MODES.find((option) => option.value === filter)?.label.toLowerCase() ?? ''}`);
    }
    return parts.join(' · ');
  }
}