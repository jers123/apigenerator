import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { outputFromObservable, rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { debounceTime, map, startWith, switchMap } from 'rxjs';
import { AttributeTable } from '../attribute-table/attribute-table';
import { EntityApiEditor, LookupCandidate } from '../entity-api-editor/entity-api-editor';
import { EnumEditor } from '../enum-editor/enum-editor';
import { IncomingRelation, RelationTable } from '../relation-table/relation-table';
import { DatabaseEngine } from '../../database/database.models';
import { SCALAR_TYPES_ALPHABETICAL } from '../../database/engine-admin/engine-form';
import { ModelDiagram } from '../../model/model-diagram/model-diagram';
import { ModelApi } from '../../model/model-api';
import { addEntity, addEnum, addSuperclass, attributesUsingEnum, compatibleGenerations, EntityForm, EnumForm, ModelForm, parentCandidates, relationsPointingTo, removeEntity, removeEnum, removeSuperclass, SuperclassForm, toDomainModel } from '../../model/model-form';
import { ApiRoute, DEFAULT_ERROR_RESPONSE, DomainModel, EntityNames, ERROR_HANDLER_KINDS, ERROR_RESPONSE_ELEMENT_ID, ErrorExample, ID_PLACEMENTS, ModelEnum, ModelIssue, ModelValidationResult, RelationMapping, ScalarType, ScalarTypeOption } from '../../model/model.models';
import { chosenKey, chosenLabel, findChoice, SqlTypeGroup, sqlTypeGroups } from '../../model/sql-type-choices';
import { problemMessage } from '../../shared/problem-detail';
import { ErrorResponseEditor } from '../error-response-editor/error-response-editor';

/** Espera tras el último cambio antes de validar y dibujar, para no llamar en cada tecla. */
export const VALIDATION_DELAY_MS = 400;

/** Elementos que se eligen en las listas. */
export type SelectableKind = 'superclass' | 'entity' | 'enum' | 'errors';

/** Valor completo del formulario del modelo. */
type ModelFormValue = ReturnType<ModelForm['getRawValue']>;

/** Sin columnas derivadas. */
const NO_COLUMNS: Readonly<Record<string, string>> = {};

/** Sin rutas. */
const NO_ROUTES: readonly ApiRoute[] = [];

/** Sin ejemplos de error. */
const NO_EXAMPLES: readonly ErrorExample[] = [];

/** Tipos que pueden ser id, en orden alfabético. */
const ID_TYPES_ALPHABETICAL: readonly ScalarTypeOption[] = SCALAR_TYPES_ALPHABETICAL.filter((type) => type.idCapable);

/** Vista "Editor" del paso. */
const EDITOR_VIEW = 0;

/** Vista "Diagrama" del paso. */
const DIAGRAM_VIEW = 1;

/** Pestaña "General" del detalle; los enums y el DTO de error no tienen pestañas. */
const GENERAL_TAB = 0;

/** Pestaña "Atributos" del detalle. */
const ATTRIBUTES_TAB = 1;

/** Pestaña "Relaciones" del detalle; solo en entidades. */
const RELATIONS_TAB = 2;

/** Pestaña "API" del detalle; solo en entidades. */
export const API_TAB = 3;

/** Modelo y motor que se validan juntos. */
interface ValidationParams {
  /** Modelo tal como está. */
  readonly model: DomainModel;
  /** Motor de la base de desarrollo, o `null`. */
  readonly engineId: string | null;
}

/** Elemento elegido en las listas. */
interface Selection {
  /** Tipo de elemento. */
  readonly kind: SelectableKind;
  /** Id interno. */
  readonly id: string;
}

/** Dónde se edita un elemento con id interno. */
interface Owner {
  /** Tipo de la superclase, entidad, enum o DTO de error que lo contiene. */
  readonly kind: SelectableKind;
  /** Id interno de ese elemento. */
  readonly id: string;
  /** Pestaña del detalle donde se edita. */
  readonly tab: number;
}

/** Problemas de un elemento, contando sus atributos, relaciones, valores, campos o casos. */
interface IssueCount {
  /** Errores. */
  readonly errors: number;
  /** Avisos. */
  readonly warnings: number;
}

/** Superclase en el árbol de la lista. */
interface TreeItem {
  /** Id interno. */
  readonly id: string;
  /** Nombre visible. */
  readonly name: string;
  /** Nivel en el árbol; 0 es raíz. */
  readonly depth: number;
}

/** Entidad en la lista. */
interface EntityItem {
  /** Id interno. */
  readonly id: string;
  /** Nombre visible. */
  readonly name: string;
  /** Nombre de su superclase, o `null` si no hereda. */
  readonly superclassName: string | null;
}

/** Enum en la lista. */
interface EnumItem {
  /** Id interno. */
  readonly id: string;
  /** Nombre visible. */
  readonly name: string;
  /** Cuántos valores tiene. */
  readonly valueCount: number;
}

/** DTO de error en la lista. */
interface ErrorsItem {
  /** Nombre de la clase, o el de fábrica si está vacío. */
  readonly name: string;
  /** Campos y casos activos, por ejemplo `6 campos · 8 casos activos`. */
  readonly detail: string;
}

/** Opción de superclase para un selector. */
interface SuperclassOption {
  /** Id interno. */
  readonly id: string;
  /** Nombre visible. */
  readonly name: string;
}

/** Borrado que espera confirmación. */
interface PendingDelete {
  /** Tipo de elemento. */
  readonly kind: SelectableKind;
  /** Id interno. */
  readonly id: string;
  /** Qué se borra, por ejemplo `la entidad Cliente`. */
  readonly label: string;
  /** Consecuencias del borrado, o `null` si no tiene. */
  readonly detail: string | null;
}

/**
 * Nombre visible de un elemento.
 * @param name nombre escrito
 * @returns el nombre recortado, o `(sin nombre)`
 */
function displayName(name: string): string {
  return name.trim() === '' ? '(sin nombre)' : name.trim();
}

/**
 * Paso "Modelo" del asistente: configuración del id y la auditoría,
 * superclases, entidades, enums y el DTO de error. Valida el modelo en el
 * servidor un momento después de cada cambio, con el motor de desarrollo si
 * hay, muestra los nombres derivados, las rutas de la API, los ejemplos de
 * error y los problemas, e informa al asistente si se puede avanzar. Con
 * base de desarrollo, el id y los atributos se eligen entre los tipos SQL
 * del motor. La vista "Diagrama" dibuja el mismo modelo; al pulsar una
 * tabla, clase o error, vuelve al editor con ese elemento abierto.
 */
@Component({
  imports: [ReactiveFormsModule, MatButtonModule, MatButtonToggleModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTabsModule, AttributeTable, EntityApiEditor, EnumEditor, ErrorResponseEditor, RelationTable, ModelDiagram],
  selector: 'app-model-step',
  styleUrl: './model-step.css',
  templateUrl: './model-step.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModelStep {
  /** Formulario del modelo. */
  readonly form = input.required<ModelForm>();

  /** Nombres de los motores elegidos que no tienen secuencias. */
  readonly enginesWithoutSequences = input<readonly string[]>([]);

  /** Motor de la base de desarrollo, o `null`; sin él, el diagrama físico se deshabilita. */
  readonly engineId = input<string | null>(null);

  /** Motor de la base de desarrollo con sus tipos SQL, o `null` mientras no hay o no carga. */
  readonly engine = input<DatabaseEngine | null>(null);

  /** Tipos SQL que se ajustaron al cambiar el motor de desarrollo. */
  readonly sqlTypeChanges = input<readonly ModelIssue[]>([]);

  /** artifactId del proyecto, para el nombre del SVG descargado. */
  readonly artifactId = input('');

  /** Avisa que el usuario ya leyó los tipos SQL ajustados. */
  readonly sqlTypeChangesDismissed = output<void>();

  /** Cliente de la API del modelo. */
  private readonly api = inject(ModelApi);

  /** Tipos que pueden ser id, en orden alfabético. */
  protected readonly idTypes = ID_TYPES_ALPHABETICAL;

  /** Ubicaciones del id. */
  protected readonly placements = ID_PLACEMENTS;

  /** Id del DTO de error en las listas y en los problemas. */
  protected readonly errorsId = ERROR_RESPONSE_ELEMENT_ID;

  /** Valor completo del formulario; se actualiza con cada cambio. */
  private readonly state = toSignal(
    toObservable(this.form).pipe(
      switchMap((form) => form.valueChanges.pipe(startWith(null), map((): ModelFormValue => form.getRawValue()))),
    ),
  );

  /** Modelo a validar y dibujar; se emite un momento después del último cambio. */
  protected readonly pendingModel = toSignal(
    toObservable(this.form).pipe(
      switchMap((form) =>
        form.valueChanges.pipe(
          startWith(null),
          debounceTime(VALIDATION_DELAY_MS),
          map(() => toDomainModel(form)),
        ),
      ),
    ),
  );

  /** Validación del modelo en el servidor, con el motor de desarrollo. */
  protected readonly validation = rxResource({
    params: (): ValidationParams | undefined => {
      const model = this.pendingModel();
      return model ? { model, engineId: this.engineId() } : undefined;
    },
    stream: ({ params }) => this.api.validate(params.model, params.engineId),
  });

  /** Último resultado recibido; se conserva mientras llega el siguiente. */
  protected readonly result = linkedSignal<ModelValidationResult | undefined, ModelValidationResult | null>({
    source: () => (this.validation.hasValue() ? this.validation.value() : undefined),
    computation: (value, previous) => value ?? previous?.value ?? null,
  });

  /** Mensaje si la validación falló. */
  protected readonly validationError = computed(() => {
    const error = this.validation.error();
    return error ? problemMessage(error) : null;
  });

  /** Todos los problemas del último resultado. */
  protected readonly allIssues = computed<readonly ModelIssue[]>(() => this.result()?.issues ?? []);

  /** Cantidad de errores. */
  protected readonly errorCount = computed(() => this.allIssues().filter((issue) => issue.severity === 'ERROR').length);

  /** Cantidad de avisos. */
  protected readonly warningCount = computed(() => this.allIssues().length - this.errorCount());

  /** Mapeo derivado de todas las relaciones del último resultado. */
  protected readonly allMappings = computed<readonly RelationMapping[]>(() => this.result()?.relations ?? []);

  /** Ejemplos de respuestas de error del último resultado. */
  protected readonly errorExamples = computed<readonly ErrorExample[]>(
    () => this.result()?.errorExamples ?? NO_EXAMPLES,
  );

  /** Estrategias compatibles con el tipo de id actual. */
  protected readonly generations = computed(() => compatibleGenerations(this.state()?.idSettings.type ?? 'LONG'));

  /** Estrategia de id actual. */
  protected readonly generation = computed(() => this.state()?.idSettings.generation ?? 'IDENTITY');

  /** Ubicación del id actual. */
  protected readonly placement = computed(() => this.state()?.idSettings.placement ?? 'ENTITY');

  /** Tipos SQL del motor que sirven como id, agrupados por tipo Java. */
  protected readonly idGroups = computed<readonly SqlTypeGroup[]>(() => sqlTypeGroups(this.engine(), true));

  /** Opción que usa el id, para marcarla en la lista. */
  protected readonly idKey = computed<string | null>(() => {
    const id = this.state()?.idSettings;
    return id ? chosenKey(this.engine(), id.type, id.sqlType) : null;
  });

  /** Texto del selector del id cerrado. */
  protected readonly idTrigger = computed(() => {
    const id = this.state()?.idSettings;
    return id ? chosenLabel(this.engine(), id.type, id.sqlType) : '';
  });

  /** Error de secuencias con los motores elegidos, o `null`. */
  protected readonly sequenceWarning = computed(() => {
    const engines = this.enginesWithoutSequences();
    if (this.generation() !== 'SEQUENCE' || engines.length === 0) {
      return null;
    }
    const verb = engines.length === 1 ? 'no las tiene' : 'no las tienen';
    return `La estrategia «Secuencia» necesita un motor con secuencias, y ${engines.join(', ')} ${verb}: `
      + 'use Autoincremento o cambie el motor en el paso Bases de datos.';
  });

  /** Si el modelo permite avanzar: sin errores del servidor ni de secuencias. */
  private readonly valid = computed(() => (this.result()?.valid ?? true) && this.sequenceWarning() === null);

  /** Avisa al asistente si el modelo permite avanzar. */
  readonly validityChange = outputFromObservable(toObservable(this.valid));

  /** Dónde se edita cada elemento con id interno. */
  private readonly owners = computed<ReadonlyMap<string, Owner>>(() => {
    const owners = new Map<string, Owner>();
    const state = this.state();
    for (const superclass of state?.superclasses ?? []) {
      owners.set(superclass.id, { kind: 'superclass', id: superclass.id, tab: GENERAL_TAB });
      for (const attribute of superclass.attributes) {
        owners.set(attribute.id, { kind: 'superclass', id: superclass.id, tab: ATTRIBUTES_TAB });
      }
    }
    for (const entity of state?.entities ?? []) {
      owners.set(entity.id, { kind: 'entity', id: entity.id, tab: GENERAL_TAB });
      for (const attribute of entity.attributes) {
        owners.set(attribute.id, { kind: 'entity', id: entity.id, tab: ATTRIBUTES_TAB });
      }
      for (const relation of entity.relations) {
        owners.set(relation.id, { kind: 'entity', id: entity.id, tab: RELATIONS_TAB });
      }
    }
    for (const modelEnum of state?.enums ?? []) {
      owners.set(modelEnum.id, { kind: 'enum', id: modelEnum.id, tab: GENERAL_TAB });
      for (const value of modelEnum.values) {
        owners.set(value.id, { kind: 'enum', id: modelEnum.id, tab: GENERAL_TAB });
      }
    }
    const errors = state?.errorResponse;
    if (errors) {
      const owner: Owner = { kind: 'errors', id: ERROR_RESPONSE_ELEMENT_ID, tab: GENERAL_TAB };
      owners.set(ERROR_RESPONSE_ELEMENT_ID, owner);
      for (const field of errors.fields) {
        owners.set(field.id, owner);
      }
      for (const handler of errors.handlers) {
        owners.set(handler.id, owner);
      }
    }
    return owners;
  });

  /** Superclases en orden de árbol: cada raíz seguida de sus descendientes. */
  protected readonly superclassTree = computed<readonly TreeItem[]>(() => {
    const all = this.state()?.superclasses ?? [];
    const ids = new Set(all.map((superclass) => superclass.id));
    const visited = new Set<string>();
    const result: TreeItem[] = [];
    const visit = (parentId: string | null, depth: number): void => {
      for (const superclass of all) {
        const parent = superclass.parentId !== null && ids.has(superclass.parentId) ? superclass.parentId : null;
        if (parent === parentId && !visited.has(superclass.id)) {
          visited.add(superclass.id);
          result.push({ id: superclass.id, name: displayName(superclass.name), depth });
          visit(superclass.id, depth + 1);
        }
      }
    };
    visit(null, 0);
    for (const superclass of all) {
      if (!visited.has(superclass.id)) {
        result.push({ id: superclass.id, name: displayName(superclass.name), depth: 0 });
      }
    }
    return result;
  });

  /** Todas las superclases, para el selector "Hereda de" de una entidad. */
  protected readonly superclassOptions = computed<readonly SuperclassOption[]>(() =>
    (this.state()?.superclasses ?? []).map((superclass) => ({
      id: superclass.id,
      name: displayName(superclass.name),
    })),
  );

  /** Entidades de la lista; también son los destinos posibles de las relaciones. */
  protected readonly entityItems = computed<readonly EntityItem[]>(() => {
    const names = new Map(this.superclassOptions().map((option) => [option.id, option.name]));
    return (this.state()?.entities ?? []).map((entity) => ({
      id: entity.id,
      name: displayName(entity.name),
      superclassName: entity.superclassId === null ? null : (names.get(entity.superclassId) ?? null),
    }));
  });

  /** Enums de la lista, en el orden del modelo. */
  protected readonly enumItems = computed<readonly EnumItem[]>(() =>
    (this.state()?.enums ?? []).map((modelEnum) => ({
      id: modelEnum.id,
      name: displayName(modelEnum.name),
      valueCount: modelEnum.values.length,
    })),
  );

  /** DTO de error en la lista: su clase, sus campos y sus casos activos. */
  protected readonly errorsItem = computed<ErrorsItem>(() => {
    const errors = this.state()?.errorResponse;
    const fields = errors?.fields.length ?? 0;
    const active = (errors?.handlers ?? []).filter(
      (handler) =>
        handler.enabled || !(ERROR_HANDLER_KINDS.find((kind) => kind.value === handler.kind)?.optional ?? true),
    ).length;
    return {
      name: errors?.className.trim() || DEFAULT_ERROR_RESPONSE.className,
      detail: `${fields} ${fields === 1 ? 'campo' : 'campos'} · ${active} ${active === 1 ? 'caso activo' : 'casos activos'}`,
    };
  });

  /** Enums del modelo, para ofrecerlos como tipo en las tablas de atributos. */
  protected readonly modelEnums = computed<readonly ModelEnum[]>(() =>
    (this.state()?.enums ?? []).map((modelEnum) => ({
      id: modelEnum.id,
      name: modelEnum.name,
      values: modelEnum.values.map((value) => ({ id: value.id, name: value.name, label: value.label || null })),
    })),
  );

  /** Vista abierta: Editor o Diagrama. */
  protected readonly view = signal(EDITOR_VIEW);

  /** Vista "Diagrama", para la plantilla. */
  protected readonly diagramView = DIAGRAM_VIEW;

  /** Elemento elegido, o `null`. */
  protected readonly selected = signal<Selection | null>(null);

  /** Pestaña abierta en el detalle. */
  protected readonly selectedTab = signal(GENERAL_TAB);

  /** Formulario de la entidad elegida, o `null`. */
  protected readonly selectedEntity = computed<EntityForm | null>(() => {
    this.state();
    const selection = this.selected();
    if (selection?.kind !== 'entity') {
      return null;
    }
    return this.form().controls.entities.controls.find((entity) => entity.controls.id.value === selection.id) ?? null;
  });

  /** Formulario de la superclase elegida, o `null`. */
  protected readonly selectedSuperclass = computed<SuperclassForm | null>(() => {
    this.state();
    const selection = this.selected();
    if (selection?.kind !== 'superclass') {
      return null;
    }
    return (
      this.form().controls.superclasses.controls.find((superclass) => superclass.controls.id.value === selection.id)
      ?? null
    );
  });

  /** Formulario del enum elegido, o `null`. */
  protected readonly selectedEnum = computed<EnumForm | null>(() => {
    this.state();
    const selection = this.selected();
    if (selection?.kind !== 'enum') {
      return null;
    }
    return this.form().controls.enums.controls.find((modelEnum) => modelEnum.controls.id.value === selection.id) ?? null;
  });

  /** Si el elegido es el DTO de error. */
  protected readonly selectedErrors = computed<boolean>(() => this.selected()?.kind === 'errors');

  /** Superclases que puede elegir como padre la superclase elegida. */
  protected readonly parentOptions = computed<readonly SuperclassOption[]>(() => {
    this.state();
    const selection = this.selected();
    if (selection?.kind !== 'superclass') {
      return [];
    }
    return parentCandidates(this.form(), selection.id).map((superclass) => ({
      id: superclass.id,
      name: displayName(superclass.name),
    }));
  });

  /** Nombres derivados de la entidad elegida, o `null` si aún no llegan. */
  protected readonly selectedNames = computed<EntityNames | null>(() => {
    const selection = this.selected();
    if (selection?.kind !== 'entity') {
      return null;
    }
    return this.result()?.entities.find((names) => names.entityId === selection.id) ?? null;
  });

  /** Rutas de la API de la entidad elegida, según el último resultado. */
  protected readonly selectedRoutes = computed<readonly ApiRoute[]>(() => this.selectedNames()?.routes ?? NO_ROUTES);

  /**
   * Atributos de la entidad elegida que podrían tener búsqueda propia:
   * primero los heredados, desde la raíz, y luego los propios.
   */
  protected readonly lookupCandidates = computed<readonly LookupCandidate[]>(() => {
    const selection = this.selected();
    const state = this.state();
    const entity = selection?.kind === 'entity' ? state?.entities.find((e) => e.id === selection.id) : undefined;
    if (!entity || !state) {
      return [];
    }
    const chain: (typeof state.superclasses)[number][] = [];
    const visited = new Set<string>();
    let current = entity.superclassId;
    while (current !== null && !visited.has(current)) {
      visited.add(current);
      const superclass = state.superclasses.find((candidate) => candidate.id === current);
      if (!superclass) {
        break;
      }
      chain.unshift(superclass);
      current = superclass.parentId;
    }
    return [...chain.flatMap((superclass) => superclass.attributes), ...entity.attributes].map((attribute) => ({
      id: attribute.id,
      name: attribute.name,
      unique: attribute.unique,
      writeOnly: attribute.access === 'WRITE_ONLY',
    }));
  });

  /** Columnas derivadas de los atributos del elemento elegido. */
  protected readonly selectedColumns = computed<Readonly<Record<string, string>>>(() => {
    const selection = this.selected();
    if (selection?.kind === 'entity') {
      return this.selectedNames()?.columns ?? NO_COLUMNS;
    }
    if (selection?.kind === 'superclass') {
      return this.result()?.superclasses.find((names) => names.superclassId === selection.id)?.columns ?? NO_COLUMNS;
    }
    return NO_COLUMNS;
  });

  /** Inversos que llegan a la entidad elegida, con los nombres de origen. */
  protected readonly incoming = computed<readonly IncomingRelation[]>(() => {
    const names = this.selectedNames();
    if (!names) {
      return [];
    }
    const entities = this.state()?.entities ?? [];
    return names.inverses.map((inverse) => {
      const source = entities.find((entity) => entity.id === inverse.sourceEntityId);
      const relation = source?.relations.find((candidate) => candidate.id === inverse.relationId);
      return {
        relationId: inverse.relationId,
        sourceName: displayName(source?.name ?? ''),
        relationName: displayName(relation?.name ?? ''),
        inverseName: inverse.name,
        cardinality: inverse.cardinality,
      };
    });
  });

  /**
   * Problemas del elemento elegido, sin contar sus atributos, relaciones ni
   * valores. Los del DTO de error ya los muestra su editor.
   */
  protected readonly selectedIssues = computed<readonly ModelIssue[]>(() => {
    const selection = this.selected();
    if (!selection || selection.kind === 'errors') {
      return [];
    }
    return this.allIssues().filter((issue) => issue.elementId === selection.id);
  });

  /** Problemas del modelo en general, como los del id. */
  protected readonly globalIssues = computed<readonly ModelIssue[]>(() =>
    this.allIssues().filter((issue) => issue.elementId === null),
  );

  /** Problemas por superclase, entidad, enum o DTO de error, contando lo que contienen. */
  protected readonly issueCounts = computed<ReadonlyMap<string, IssueCount>>(() => {
    const counts = new Map<string, IssueCount>();
    for (const issue of this.allIssues()) {
      const owner = this.ownerOf(issue);
      if (!owner) {
        continue;
      }
      const count = counts.get(owner.id) ?? { errors: 0, warnings: 0 };
      counts.set(
        owner.id,
        issue.severity === 'ERROR'
          ? { ...count, errors: count.errors + 1 }
          : { ...count, warnings: count.warnings + 1 },
      );
    }
    return counts;
  });

  /** Borrado que espera confirmación, o `null`. */
  protected readonly pendingDelete = signal<PendingDelete | null>(null);

  /**
   * Dónde se edita el elemento de un problema.
   * @param issue problema del modelo
   * @returns el elemento y la pestaña, o `undefined` si es del modelo en general
   */
  protected ownerOf(issue: ModelIssue): Owner | undefined {
    return issue.elementId === null ? undefined : this.owners().get(issue.elementId);
  }

  /**
   * Lleva al elemento de un problema: lo elige y abre su pestaña.
   * @param issue problema del panel
   */
  protected goTo(issue: ModelIssue): void {
    const owner = this.ownerOf(issue);
    if (!owner) {
      return;
    }
    this.pendingDelete.set(null);
    this.select(owner.kind, owner.id);
    this.selectedTab.set(owner.tab);
  }

  /**
   * Desde el diagrama: vuelve al editor con la entidad, superclase o enum pulsado.
   * @param elementId id interno del elemento
   */
  protected showElement(elementId: string): void {
    const owner = this.owners().get(elementId);
    if (!owner) {
      return;
    }
    this.pendingDelete.set(null);
    this.select(owner.kind, owner.id);
    this.selectedTab.set(GENERAL_TAB);
    this.view.set(EDITOR_VIEW);
  }

  /**
   * Desde el aviso del diagrama: vuelve al editor en el elemento del error.
   * @param issue error pulsado
   */
  protected showIssue(issue: ModelIssue): void {
    this.goTo(issue);
    this.view.set(EDITOR_VIEW);
  }

  /**
   * Indica si un elemento es el elegido.
   * @param kind tipo de elemento
   * @param id id interno
   * @returns `true` si está elegido
   */
  protected isSelected(kind: SelectableKind, id: string): boolean {
    const selection = this.selected();
    return selection?.kind === kind && selection.id === id;
  }

  /**
   * Elige un elemento para editarlo.
   * @param kind tipo de elemento
   * @param id id interno
   */
  protected select(kind: SelectableKind, id: string): void {
    this.selected.set({ kind, id });
  }

  /**
   * Al cambiar el tipo de id, pasa a una estrategia compatible si la actual no lo es.
   * @param type tipo elegido
   */
  protected chooseIdType(type: ScalarType): void {
    const generation = this.form().controls.idSettings.controls.generation;
    const compatible = compatibleGenerations(type);
    if (!compatible.some((option) => option.value === generation.value) && compatible.length > 0) {
      generation.setValue(compatible[0].value);
    }
  }

  /**
   * Con base de desarrollo, al elegir el tipo SQL del id: el id toma el
   * tipo Java de esa fila, guarda la plantilla y pasa a una estrategia
   * compatible.
   * @param key clave de la opción elegida
   */
  protected chooseIdSqlType(key: string): void {
    const choice = findChoice(this.idGroups(), key);
    if (!choice) {
      return;
    }
    const id = this.form().controls.idSettings.controls;
    id.type.setValue(choice.javaType);
    id.sqlType.setValue(choice.template);
    this.chooseIdType(choice.javaType);
  }

  /** Agrega una entidad, la elige y abre su pestaña General. */
  protected newEntity(): void {
    const entity = addEntity(this.form());
    this.pendingDelete.set(null);
    this.select('entity', entity.controls.id.value);
    this.selectedTab.set(GENERAL_TAB);
  }

  /** Agrega una superclase raíz, la elige y abre su pestaña General. */
  protected newSuperclass(): void {
    const superclass = addSuperclass(this.form());
    this.pendingDelete.set(null);
    this.select('superclass', superclass.controls.id.value);
    this.selectedTab.set(GENERAL_TAB);
  }

  /** Agrega un enum sin valores y lo elige. */
  protected newEnum(): void {
    const modelEnum = addEnum(this.form());
    this.pendingDelete.set(null);
    this.select('enum', modelEnum.controls.id.value);
    this.selectedTab.set(GENERAL_TAB);
  }

  /**
   * Pide confirmación para borrar un elemento, explicando sus consecuencias.
   * El DTO de error no se borra.
   * @param kind tipo de elemento
   * @param id id interno
   */
  protected askDelete(kind: SelectableKind, id: string): void {
    if (kind === 'entity') {
      this.askDeleteEntity(id);
    } else if (kind === 'superclass') {
      this.askDeleteSuperclass(id);
    } else if (kind === 'enum') {
      this.askDeleteEnum(id);
    }
  }

  /**
   * Pide confirmación para borrar una entidad, avisando las relaciones que se borran con ella.
   * @param id id interno de la entidad
   */
  private askDeleteEntity(id: string): void {
    const entity = this.state()?.entities.find((candidate) => candidate.id === id);
    const count = relationsPointingTo(this.form(), id);
    const detail =
      count === 0
        ? null
        : count === 1
          ? 'También se borrará 1 relación de otra entidad que apunta a ella.'
          : `También se borrarán ${count} relaciones de otras entidades que apuntan a ella.`;
    this.pendingDelete.set({ kind: 'entity', id, label: `la entidad ${displayName(entity?.name ?? '')}`, detail });
  }

  /**
   * Pide confirmación para borrar una superclase, avisando de quién heredarán sus dependientes.
   * @param id id interno de la superclase
   */
  private askDeleteSuperclass(id: string): void {
    const state = this.state();
    const superclass = state?.superclasses.find((candidate) => candidate.id === id);
    const dependents =
      (state?.superclasses.filter((candidate) => candidate.parentId === id).length ?? 0)
      + (state?.entities.filter((entity) => entity.superclassId === id).length ?? 0);
    const parent = state?.superclasses.find((candidate) => candidate.id === superclass?.parentId);
    const detail =
      dependents === 0
        ? null
        : parent
          ? `Sus superclases hijas y sus entidades pasarán a heredar de ${displayName(parent.name)}.`
          : 'Sus superclases hijas y sus entidades quedarán sin superclase.';
    this.pendingDelete.set({
      kind: 'superclass',
      id,
      label: `la superclase ${displayName(superclass?.name ?? '')}`,
      detail,
    });
  }

  /**
   * Pide confirmación para borrar un enum, nombrando los atributos que pasarán a `String`.
   * @param id id interno del enum
   */
  private askDeleteEnum(id: string): void {
    const modelEnum = this.state()?.enums.find((candidate) => candidate.id === id);
    const users = attributesUsingEnum(this.form(), id);
    const detail =
      users.length === 0
        ? null
        : `${users.length === 1 ? 'Este atributo pasará' : 'Estos atributos pasarán'} a String: ${users.join(', ')}.`;
    this.pendingDelete.set({ kind: 'enum', id, label: `el enum ${displayName(modelEnum?.name ?? '')}`, detail });
  }

  /**
   * Tipo SQL que reciben los atributos de un enum borrado.
   * @returns el predeterminado de `String` del motor de desarrollo, o `null` sin base de datos
   */
  private stringSqlType(): string | null {
    return this.engine()?.sqlTypes?.find((row) => row.javaType === 'STRING' && row.defaultType)?.template ?? null;
  }

  /** Borra el elemento pendiente y, si estaba elegido, deja de elegirlo. */
  protected confirmDelete(): void {
    const pending = this.pendingDelete();
    if (!pending) {
      return;
    }
    if (pending.kind === 'entity') {
      removeEntity(this.form(), pending.id);
    } else if (pending.kind === 'superclass') {
      removeSuperclass(this.form(), pending.id);
    } else if (pending.kind === 'enum') {
      removeEnum(this.form(), pending.id, this.stringSqlType());
    }
    if (this.isSelected(pending.kind, pending.id)) {
      this.selected.set(null);
    }
    this.pendingDelete.set(null);
  }

  /** Cancela el borrado pendiente. */
  protected cancelDelete(): void {
    this.pendingDelete.set(null);
  }
}