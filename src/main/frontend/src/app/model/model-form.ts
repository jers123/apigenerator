import { FormArray, FormControl, FormGroup } from "@angular/forms";
import { API_OPERATIONS, ApiOperation, Attribute, AttributeAccess, AttributeConstraints, AuditFields, builtInFieldId, CARDINALITIES, Cardinality, DEFAULT_ENTITY_API, DEFAULT_ERROR_RESPONSE, DomainModel, EMPTY_DOMAIN_MODEL, Entity, EntityApi, EnumValue, ERROR_FIELD_KINDS, ERROR_HANDLER_KINDS, ErrorField, ErrorFieldKind, ErrorFormat, ErrorHandler, ErrorHandlerKind, ErrorResponse, FilterMode, ID_GENERATIONS, IdGeneration, IdGenerationOption, IdPlacement, IdSettings, ListingMode, ModelEnum, PROBLEM_DETAIL_COVERED, Relation, SCALAR_TYPES, ScalarType, ScalarTypeOption, Superclass, TemporalRule } from "./model.models";

/** Tipo de elemento del modelo que lleva id interno. */
export type ModelElementKind =
  | 'superclass'
  | 'entity'
  | 'attribute'
  | 'relation'
  | 'enum'
  | 'value'
  | 'errorField'
  | 'errorHandler';

/** Prefijo del id interno de cada tipo de elemento, para reconocerlo al depurar. */
const ID_PREFIXES: Readonly<Record<ModelElementKind, string>> = {
  superclass: 's',
  entity: 'e',
  attribute: 'a',
  relation: 'r',
  enum: 'n',
  value: 'v',
  errorField: 'f',
  errorHandler: 'h',
};

/** Restricciones vacías. */
export const NO_CONSTRAINTS: AttributeConstraints = {
  minLength: null,
  maxLength: null,
  min: null,
  max: null,
  integerDigits: null,
  fractionDigits: null,
  pattern: null,
  email: false,
  temporal: null,
};

/** Tipos que pueden ser id, en el orden del backend. */
export const ID_TYPES: readonly ScalarTypeOption[] = SCALAR_TYPES.filter((type) => type.idCapable);

/** Qué grupos de restricciones admite un tipo; igual que `ScalarType.accepts*` del backend. */
export interface ConstraintRules {
  /** Longitud mínima y máxima: textos y `byte[]`. */
  readonly length: boolean;
  /** Patrón y email: solo textos. */
  readonly text: boolean;
  /** Mínimo y máximo: enteros y decimales. */
  readonly range: boolean;
  /** Dígitos enteros y decimales: solo `BigDecimal`. */
  readonly digits: boolean;
  /** Pasado o futuro: fechas, instantes y años. */
  readonly temporal: boolean;
}

/** Ningún grupo de restricciones; es lo que admite un enum. */
export const NO_RULES: ConstraintRules = { length: false, text: false, range: false, digits: false, temporal: false };

/** Campo del tipo SQL tal como se envía a la API: solo está si hay uno elegido. */
interface SqlTypeField {
  /** Plantilla del tipo SQL elegido. */
  readonly sqlType?: string;
}

/** Campo de los enums tal como se envía a la API: solo está si hay alguno. */
interface EnumsField {
  /** Enums del modelo. */
  readonly enums?: readonly ModelEnum[];
}

/** Campos de la API de un atributo tal como se envían: solo los distintos del de fábrica. */
interface AttributeApiFields {
  /** Acceso, si no es lectura y escritura. */
  readonly access?: AttributeAccess;
  /** Filtro, si filtra. */
  readonly filter?: FilterMode;
}

/** Campo del sub‑recurso tal como se envía: solo si está activado. */
interface SubresourceField {
  /** Sub‑recurso activado. */
  readonly subresource?: boolean;
}

/** Campo de la API de una entidad tal como se envía: solo si es distinta de la de fábrica. */
interface EntityApiField {
  /** API de la entidad. */
  readonly api?: EntityApi;
}

/** Campo del DTO de error tal como se envía: solo si es distinto del de fábrica. */
interface ErrorResponseField {
  /** DTO de error. */
  readonly errorResponse?: ErrorResponse;
}

/** Formulario de las restricciones de un atributo. */
export type ConstraintsForm = FormGroup<{
  /** Longitud mínima de un texto o de unos bytes. */
  minLength: FormControl<number | null>;
  /** Longitud máxima de un texto o de unos bytes. */
  maxLength: FormControl<number | null>;
  /** Valor mínimo de un número. */
  min: FormControl<number | null>;
  /** Valor máximo de un número. */
  max: FormControl<number | null>;
  /** Dígitos enteros de un decimal. */
  integerDigits: FormControl<number | null>;
  /** Dígitos decimales de un decimal. */
  fractionDigits: FormControl<number | null>;
  /** Expresión regular; vacía equivale a ninguna. */
  pattern: FormControl<string>;
  /** Si un texto debe ser un correo. */
  email: FormControl<boolean>;
  /** Restricción de tiempo de una fecha. */
  temporal: FormControl<TemporalRule | null>;
}>;

/** Formulario de un atributo. */
export type AttributeForm = FormGroup<{
  /** Id interno; no se edita. */
  id: FormControl<string>;
  /** Nombre en camelCase. */
  name: FormControl<string>;
  /** Columna escrita; vacía para derivarla. */
  columnName: FormControl<string>;
  /** Tipo simple; se ignora mientras el atributo usa un enum. */
  type: FormControl<ScalarType>;
  /** Id interno del enum que usa, o `null` si es de un tipo simple. */
  enumId: FormControl<string | null>;
  /** Tipo SQL elegido; `null` usa el predeterminado del motor. Un enum no tiene. */
  sqlType: FormControl<string | null>;
  /** Si es obligatorio. */
  required: FormControl<boolean>;
  /** Si su valor no se puede repetir. */
  unique: FormControl<boolean>;
  /** Restricciones. */
  constraints: ConstraintsForm;
  /** Cómo aparece en la API. */
  access: FormControl<AttributeAccess>;
  /** Cómo filtra el listado. */
  filter: FormControl<FilterMode>;
}>;

/** Formulario de una relación. */
export type RelationForm = FormGroup<{
  /** Id interno; no se edita. */
  id: FormControl<string>;
  /** Nombre en camelCase. */
  name: FormControl<string>;
  /** Id interno de la entidad destino; vacío si aún no se elige. */
  targetEntityId: FormControl<string>;
  /** Cardinalidad vista desde la entidad que la declara. */
  cardinality: FormControl<Cardinality>;
  /** Si es obligatoria; solo vale en 1‑1 y N‑1. */
  required: FormControl<boolean>;
  /** Nombre del lado inverso; vacío si es unidireccional. */
  inverseName: FormControl<string>;
  /** Columna de la clave foránea escrita; vacía para derivarla. */
  joinColumn: FormControl<string>;
  /** Tabla intermedia escrita (solo N‑N); vacía para derivarla. */
  joinTable: FormControl<string>;
  /** Si el lado «uno» expone la ruta del lado «muchos»; solo 1‑N y N‑1. */
  subresource: FormControl<boolean>;
}>;

/** Formulario de una superclase. */
export type SuperclassForm = FormGroup<{
  /** Id interno; no se edita. */
  id: FormControl<string>;
  /** Nombre en PascalCase. */
  name: FormControl<string>;
  /** Id interno de la superclase padre, o `null` si es raíz. */
  parentId: FormControl<string | null>;
  /** Atributos que aporta. */
  attributes: FormArray<AttributeForm>;
}>;

/** Formulario de la API de una entidad. */
export type EntityApiForm = FormGroup<{
  /** Operaciones activadas. */
  operations: FormControl<readonly ApiOperation[]>;
  /** Cómo se devuelve el listado. */
  listing: FormControl<ListingMode>;
  /** Atributos únicos con búsqueda propia. */
  lookupAttributeIds: FormControl<readonly string[]>;
}>;

/** Formulario de una entidad. */
export type EntityForm = FormGroup<{
  /** Id interno; no se edita. */
  id: FormControl<string>;
  /** Nombre en PascalCase. */
  name: FormControl<string>;
  /** Tabla escrita; vacía para derivarla. */
  tableName: FormControl<string>;
  /** Ruta REST escrita; vacía para derivarla. */
  resourcePath: FormControl<string>;
  /** Secuencia escrita; vacía para derivarla. */
  sequenceName: FormControl<string>;
  /** Id interno de la superclase, o `null` si no hereda. */
  superclassId: FormControl<string | null>;
  /** Atributos propios. */
  attributes: FormArray<AttributeForm>;
  /** Relaciones que declara. */
  relations: FormArray<RelationForm>;
  /** Qué expone su API. */
  api: EntityApiForm;
}>;

/** Formulario de un valor de un enum. */
export type EnumValueForm = FormGroup<{
  /** Id interno; no se edita. */
  id: FormControl<string>;
  /** Constante en mayúsculas. */
  name: FormControl<string>;
  /** Texto legible; vacío para derivarlo de la constante. */
  label: FormControl<string>;
}>;

/** Formulario de un enum. */
export type EnumForm = FormGroup<{
  /** Id interno; no se edita. */
  id: FormControl<string>;
  /** Nombre en PascalCase. */
  name: FormControl<string>;
  /** Valores, en orden. */
  values: FormArray<EnumValueForm>;
}>;

/** Formulario de un campo del DTO de error. */
export type ErrorFieldForm = FormGroup<{
  /** Id interno; no se edita. */
  id: FormControl<string>;
  /** Nombre en camelCase. */
  name: FormControl<string>;
  /** Qué contiene; no se edita. */
  kind: FormControl<ErrorFieldKind>;
  /** Tipo Java, o `null` en los detalles. */
  type: FormControl<ScalarType | null>;
  /** Valor fijo de un campo propio; vacío para dejarlo en `null`. */
  fixedValue: FormControl<string>;
}>;

/** Formulario de un caso del DTO de error. */
export type ErrorHandlerForm = FormGroup<{
  /** Id interno; no se edita. */
  id: FormControl<string>;
  /** Qué caso es; no se edita. */
  kind: FormControl<ErrorHandlerKind>;
  /** Si se genera. */
  enabled: FormControl<boolean>;
  /** Código HTTP; solo se edita en una excepción propia. */
  status: FormControl<number | null>;
  /** Mensaje; vacío usa el de fábrica. */
  message: FormControl<string>;
  /** Excepción de un caso propio. */
  exceptionClass: FormControl<string>;
}>;

/** Formulario del DTO de error. */
export type ErrorResponseForm = FormGroup<{
  /** Nombre de la clase; vacío usa el de fábrica. */
  className: FormControl<string>;
  /** Campo con el atributo que falló en cada detalle; vacío usa `field`. */
  detailFieldName: FormControl<string>;
  /** Campo con el mensaje en cada detalle; vacío usa `message`. */
  detailMessageName: FormControl<string>;
  /** Campos, en orden. */
  fields: FormArray<ErrorFieldForm>;
  /** Casos, en orden. */
  handlers: FormArray<ErrorHandlerForm>;
  /** Formato del cuerpo. */
  format: FormControl<ErrorFormat>;
}>;

/** Formulario de la configuración del id. */
export type IdSettingsForm = FormGroup<{
  /** Tipo del id. */
  type: FormControl<ScalarType>;
  /** Cómo se genera. */
  generation: FormControl<IdGeneration>;
  /** Dónde se declaran el id y la auditoría. */
  placement: FormControl<IdPlacement>;
  /** Tipo SQL de la columna del id; `null` usa el predeterminado del motor. */
  sqlType: FormControl<string | null>;
}>;

/** Formulario de la auditoría. */
export type AuditForm = FormGroup<{
  /** Si se agrega la fecha de creación. */
  createdAt: FormControl<boolean>;
  /** Si se agrega la fecha de modificación. */
  updatedAt: FormControl<boolean>;
}>;

/** Formulario del modelo completo. */
export type ModelForm = FormGroup<{
  /** Configuración del id. */
  idSettings: IdSettingsForm;
  /** Auditoría. */
  audit: AuditForm;
  /** Superclases, en orden. */
  superclasses: FormArray<SuperclassForm>;
  /** Entidades, en orden. */
  entities: FormArray<EntityForm>;
  /** Enums, en orden. */
  enums: FormArray<EnumForm>;
  /** DTO de error. */
  errorResponse: ErrorResponseForm;
}>;

/** Valor completo de una superclase del formulario. */
export type SuperclassFormValue = ReturnType<SuperclassForm['getRawValue']>;

/** Valor completo de un atributo del formulario. */
type AttributeFormValue = ReturnType<AttributeForm['getRawValue']>;

/** Valor completo de una relación del formulario. */
type RelationFormValue = ReturnType<RelationForm['getRawValue']>;

/** Valor completo de una entidad del formulario. */
type EntityFormValue = ReturnType<EntityForm['getRawValue']>;

/** Valor completo de un enum del formulario. */
type EnumFormValue = ReturnType<EnumForm['getRawValue']>;

/** Valor completo del DTO de error del formulario. */
type ErrorResponseFormValue = ReturnType<ErrorResponseForm['getRawValue']>;

// ── Ids y reglas ─────────────────────────────────────────────────────

/**
 * Crea un id interno nuevo.
 * @param kind tipo de elemento
 * @returns prefijo del tipo y un UUID, por ejemplo `e-3f25…`
 */
export function newElementId(kind: ModelElementKind): string {
  return `${ID_PREFIXES[kind]}-${crypto.randomUUID()}`;
}

/**
 * Qué restricciones admite un tipo.
 * @param type tipo simple
 * @returns grupos de restricciones permitidos
 */
export function constraintRules(type: ScalarType): ConstraintRules {
  const family = SCALAR_TYPES.find((option) => option.value === type)?.family;
  return {
    length: family === 'TEXT' || family === 'BINARY',
    text: family === 'TEXT',
    range: family === 'INTEGRAL' || family === 'DECIMAL' || family === 'FLOATING',
    digits: family === 'DECIMAL',
    temporal: family === 'TEMPORAL',
  };
}

/**
 * Qué restricciones admite un atributo.
 * @param attribute formulario del atributo
 * @returns ninguna si usa un enum; si no, las de su tipo simple
 */
export function attributeConstraintRules(attribute: AttributeForm): ConstraintRules {
  return attribute.controls.enumId.value !== null ? NO_RULES : constraintRules(attribute.controls.type.value);
}

/**
 * Modos de filtro que admite un tipo; igual que `FilterMode.allowedFor` del backend.
 * @param type tipo simple
 * @param usesEnum si el atributo usa un enum
 * @returns siempre «sin filtro» y, además: «contiene» en los textos;
 *   igualdad o rango en números, fechas, horas y duraciones; igualdad en
 *   enums, `Boolean` y `UUID`. Los textos largos y los bytes no se filtran
 */
export function filterModes(type: ScalarType, usesEnum = false): readonly FilterMode[] {
  if (usesEnum) {
    return ['NONE', 'EQUALS'];
  }
  if (type === 'TEXT') {
    return ['NONE'];
  }
  switch (SCALAR_TYPES.find((option) => option.value === type)?.family) {
    case 'TEXT':
      return ['NONE', 'CONTAINS'];
    case 'INTEGRAL':
    case 'DECIMAL':
    case 'FLOATING':
    case 'TEMPORAL':
    case 'TIME':
    case 'DURATION':
      return ['NONE', 'EQUALS', 'RANGE'];
    case 'BOOLEAN':
    case 'IDENTIFIER':
      return ['NONE', 'EQUALS'];
    default:
      return ['NONE'];
  }
}

/**
 * Modos de filtro que admite un atributo.
 * @param attribute formulario del atributo
 * @returns los de su enum o los de su tipo simple
 */
export function attributeFilterModes(attribute: AttributeForm): readonly FilterMode[] {
  return filterModes(attribute.controls.type.value, attribute.controls.enumId.value !== null);
}

/**
 * Estrategias de id que funcionan con un tipo.
 * @param type tipo del id
 * @returns estrategias compatibles, en el orden del backend
 */
export function compatibleGenerations(type: ScalarType): readonly IdGenerationOption[] {
  return ID_GENERATIONS.filter((generation) => generation.compatibleTypes.includes(type));
}

/**
 * Indica si una cardinalidad tiene una colección del lado que la declara.
 * @param cardinality cardinalidad
 * @returns `true` para 1‑N y N‑N
 */
export function isToMany(cardinality: Cardinality): boolean {
  return CARDINALITIES.find((option) => option.value === cardinality)?.toMany ?? false;
}

/**
 * Indica si una cardinalidad admite sub‑recurso.
 * @param cardinality cardinalidad
 * @returns `true` para 1‑N y N‑1
 */
export function allowsSubresource(cardinality: Cardinality): boolean {
  return cardinality === 'ONE_TO_MANY' || cardinality === 'MANY_TO_ONE';
}

// ── Creación de formularios ──────────────────────────────────────────

/**
 * Crea el formulario de unas restricciones.
 * @param constraints restricciones existentes; sin ellas, ninguna
 * @returns formulario de restricciones
 */
export function constraintsForm(constraints: AttributeConstraints = NO_CONSTRAINTS): ConstraintsForm {
  return new FormGroup({
    minLength: new FormControl<number | null>(constraints.minLength),
    maxLength: new FormControl<number | null>(constraints.maxLength),
    min: new FormControl<number | null>(constraints.min),
    max: new FormControl<number | null>(constraints.max),
    integerDigits: new FormControl<number | null>(constraints.integerDigits),
    fractionDigits: new FormControl<number | null>(constraints.fractionDigits),
    pattern: new FormControl(constraints.pattern ?? '', { nonNullable: true }),
    email: new FormControl(constraints.email, { nonNullable: true }),
    temporal: new FormControl<TemporalRule | null>(constraints.temporal),
  });
}

/**
 * Crea el formulario de un atributo.
 * @param attribute atributo existente; sin él, un `String` opcional nuevo con id propio
 * @returns formulario del atributo; uno enum conserva `String` como tipo simple por si deja de serlo
 */
export function attributeForm(attribute?: Attribute): AttributeForm {
  return new FormGroup({
    id: new FormControl(attribute?.id ?? newElementId('attribute'), { nonNullable: true }),
    name: new FormControl(attribute?.name ?? '', { nonNullable: true }),
    columnName: new FormControl(attribute?.columnName ?? '', { nonNullable: true }),
    type: new FormControl<ScalarType>(attribute?.type.scalar ?? 'STRING', { nonNullable: true }),
    enumId: new FormControl<string | null>(attribute?.type.enumId ?? null),
    sqlType: new FormControl<string | null>(attribute?.sqlType ?? null),
    required: new FormControl(attribute?.required ?? false, { nonNullable: true }),
    unique: new FormControl(attribute?.unique ?? false, { nonNullable: true }),
    constraints: constraintsForm(attribute?.constraints),
    access: new FormControl<AttributeAccess>(attribute?.access ?? 'READ_WRITE', { nonNullable: true }),
    filter: new FormControl<FilterMode>(attribute?.filter ?? 'NONE', { nonNullable: true }),
  });
}

/**
 * Crea el formulario de una relación.
 * @param relation relación existente; sin ella, una N‑1 opcional nueva con id propio
 * @param targetEntityId destino de una relación nueva; se ignora si se pasa una existente
 * @returns formulario de la relación
 */
export function relationForm(relation?: Relation, targetEntityId = ''): RelationForm {
  return new FormGroup({
    id: new FormControl(relation?.id ?? newElementId('relation'), { nonNullable: true }),
    name: new FormControl(relation?.name ?? '', { nonNullable: true }),
    targetEntityId: new FormControl(relation?.targetEntityId ?? targetEntityId, { nonNullable: true }),
    cardinality: new FormControl<Cardinality>(relation?.cardinality ?? 'MANY_TO_ONE', { nonNullable: true }),
    required: new FormControl(relation?.required ?? false, { nonNullable: true }),
    inverseName: new FormControl(relation?.inverseName ?? '', { nonNullable: true }),
    joinColumn: new FormControl(relation?.joinColumn ?? '', { nonNullable: true }),
    joinTable: new FormControl(relation?.joinTable ?? '', { nonNullable: true }),
    subresource: new FormControl(relation?.subresource ?? false, { nonNullable: true }),
  });
}

/**
 * Crea el formulario de una superclase.
 * @param superclass superclase existente; sin ella, una nueva sin atributos con id propio
 * @param parentId padre de una superclase nueva; se ignora si se pasa una existente
 * @returns formulario de la superclase
 */
export function superclassForm(superclass?: Superclass, parentId: string | null = null): SuperclassForm {
  return new FormGroup({
    id: new FormControl(superclass?.id ?? newElementId('superclass'), { nonNullable: true }),
    name: new FormControl(superclass?.name ?? '', { nonNullable: true }),
    parentId: new FormControl<string | null>(superclass ? superclass.parentId : parentId),
    attributes: new FormArray((superclass?.attributes ?? []).map((attribute) => attributeForm(attribute))),
  });
}

/**
 * Crea el formulario de la API de una entidad.
 * @param api API existente; sin ella, la de una entidad nueva
 * @returns formulario de la API
 */
export function entityApiForm(api: EntityApi = DEFAULT_ENTITY_API): EntityApiForm {
  return new FormGroup({
    operations: new FormControl<readonly ApiOperation[]>([...api.operations], { nonNullable: true }),
    listing: new FormControl<ListingMode>(api.listing, { nonNullable: true }),
    lookupAttributeIds: new FormControl<readonly string[]>([...api.lookupAttributeIds], { nonNullable: true }),
  });
}

/**
 * Crea el formulario de una entidad.
 * @param entity entidad existente; sin ella, una nueva vacía con id propio
 * @returns formulario de la entidad
 */
export function entityForm(entity?: Entity): EntityForm {
  return new FormGroup({
    id: new FormControl(entity?.id ?? newElementId('entity'), { nonNullable: true }),
    name: new FormControl(entity?.name ?? '', { nonNullable: true }),
    tableName: new FormControl(entity?.tableName ?? '', { nonNullable: true }),
    resourcePath: new FormControl(entity?.resourcePath ?? '', { nonNullable: true }),
    sequenceName: new FormControl(entity?.sequenceName ?? '', { nonNullable: true }),
    superclassId: new FormControl<string | null>(entity?.superclassId ?? null),
    attributes: new FormArray((entity?.attributes ?? []).map((attribute) => attributeForm(attribute))),
    relations: new FormArray((entity?.relations ?? []).map((relation) => relationForm(relation))),
    api: entityApiForm(entity?.api),
  });
}

/**
 * Crea el formulario de un valor de un enum.
 * @param value valor existente; sin él, uno vacío con id propio
 * @returns formulario del valor
 */
export function enumValueForm(value?: EnumValue): EnumValueForm {
  return new FormGroup({
    id: new FormControl(value?.id ?? newElementId('value'), { nonNullable: true }),
    name: new FormControl(value?.name ?? '', { nonNullable: true }),
    label: new FormControl(value?.label ?? '', { nonNullable: true }),
  });
}

/**
 * Crea el formulario de un enum.
 * @param modelEnum enum existente; sin él, uno nuevo sin valores con id propio
 * @returns formulario del enum
 */
export function enumForm(modelEnum?: ModelEnum): EnumForm {
  return new FormGroup({
    id: new FormControl(modelEnum?.id ?? newElementId('enum'), { nonNullable: true }),
    name: new FormControl(modelEnum?.name ?? '', { nonNullable: true }),
    values: new FormArray((modelEnum?.values ?? []).map((value) => enumValueForm(value))),
  });
}

/**
 * Crea el formulario de un campo del DTO de error.
 * @param field campo existente
 * @returns formulario del campo
 */
export function errorFieldForm(field: ErrorField): ErrorFieldForm {
  return new FormGroup({
    id: new FormControl(field.id, { nonNullable: true }),
    name: new FormControl(field.name, { nonNullable: true }),
    kind: new FormControl<ErrorFieldKind>(field.kind, { nonNullable: true }),
    type: new FormControl<ScalarType | null>(field.type),
    fixedValue: new FormControl(field.fixedValue ?? '', { nonNullable: true }),
  });
}

/**
 * Crea el formulario de un caso del DTO de error.
 * @param handler caso existente
 * @returns formulario del caso
 */
export function errorHandlerForm(handler: ErrorHandler): ErrorHandlerForm {
  return new FormGroup({
    id: new FormControl(handler.id, { nonNullable: true }),
    kind: new FormControl<ErrorHandlerKind>(handler.kind, { nonNullable: true }),
    enabled: new FormControl(handler.enabled, { nonNullable: true }),
    status: new FormControl<number | null>(handler.status),
    message: new FormControl(handler.message, { nonNullable: true }),
    exceptionClass: new FormControl(handler.exceptionClass ?? '', { nonNullable: true }),
  });
}

/**
 * Crea el formulario del DTO de error. Como el backend, agrega al final los
 * casos de fábrica que falten.
 * @param response DTO existente; sin él, el de fábrica
 * @returns formulario del DTO
 */
export function errorResponseForm(response: ErrorResponse = DEFAULT_ERROR_RESPONSE): ErrorResponseForm {
  const present = new Set(response.handlers.map((handler) => handler.kind));
  const missing = DEFAULT_ERROR_RESPONSE.handlers.filter((handler) => !present.has(handler.kind));
  return new FormGroup({
    className: new FormControl(response.className, { nonNullable: true }),
    detailFieldName: new FormControl(response.detailFieldName, { nonNullable: true }),
    detailMessageName: new FormControl(response.detailMessageName, { nonNullable: true }),
    fields: new FormArray(response.fields.map((field) => errorFieldForm(field))),
    handlers: new FormArray([...response.handlers, ...missing].map((handler) => errorHandlerForm(handler))),
    format: new FormControl<ErrorFormat>(response.format ?? 'CUSTOM_DTO', { nonNullable: true }),
  });
}

/**
 * Crea el formulario del modelo completo.
 * @param model modelo existente; sin él, el modelo vacío por defecto
 * @returns formulario del modelo
 */
export function modelForm(model: DomainModel = EMPTY_DOMAIN_MODEL): ModelForm {
  return new FormGroup({
    idSettings: new FormGroup({
      type: new FormControl<ScalarType>(model.idSettings.type, { nonNullable: true }),
      generation: new FormControl<IdGeneration>(model.idSettings.generation, { nonNullable: true }),
      placement: new FormControl<IdPlacement>(model.idSettings.placement, { nonNullable: true }),
      sqlType: new FormControl<string | null>(model.idSettings.sqlType ?? null),
    }),
    audit: new FormGroup({
      createdAt: new FormControl(model.audit.createdAt, { nonNullable: true }),
      updatedAt: new FormControl(model.audit.updatedAt, { nonNullable: true }),
    }),
    superclasses: new FormArray(model.superclasses.map((superclass) => superclassForm(superclass))),
    entities: new FormArray(model.entities.map((entity) => entityForm(entity))),
    enums: new FormArray((model.enums ?? []).map((modelEnum) => enumForm(modelEnum))),
    errorResponse: errorResponseForm(model.errorResponse),
  });
}

// ── Conversión a la API ──────────────────────────────────────────────

/**
 * Convierte el formulario en el modelo que espera la API: recorta los
 * nombres, deja `null` los textos opcionales vacíos y solo envía lo que no
 * es el valor de fábrica: tipos SQL, enums, API, acceso, filtros,
 * sub‑recursos y DTO de error.
 * @param form formulario del modelo
 * @returns modelo listo para validar o planificar
 */
export function toDomainModel(form: ModelForm): DomainModel {
  const value = form.getRawValue();
  const { type, generation, placement, sqlType } = value.idSettings;
  const idSettings: IdSettings = { type, generation, placement, ...withSqlType(sqlType) };
  const audit: AuditFields = { createdAt: value.audit.createdAt, updatedAt: value.audit.updatedAt };
  return {
    idSettings,
    audit,
    superclasses: value.superclasses.map(toSuperclass),
    entities: value.entities.map(toEntity),
    ...withEnums(value.enums.map(toEnum)),
    ...withErrorResponse(toErrorResponse(value.errorResponse)),
  };
}

/**
 * Indica si dos valores son iguales al convertirlos a JSON.
 * @param a primer valor
 * @param b segundo valor
 * @returns `true` si su JSON es idéntico
 */
function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Campo del tipo SQL, solo si hay uno elegido; así un modelo sin tipos SQL
 * se envía y se guarda igual que antes.
 * @param sqlType plantilla elegida, o `null`
 * @returns `{ sqlType }`, o un objeto vacío
 */
function withSqlType(sqlType: string | null): SqlTypeField {
  return sqlType === null ? {} : { sqlType };
}

/**
 * Campo de los enums, solo si hay alguno; así un modelo sin enums se envía
 * y se guarda igual que antes.
 * @param enums enums convertidos
 * @returns `{ enums }`, o un objeto vacío
 */
function withEnums(enums: readonly ModelEnum[]): EnumsField {
  return enums.length === 0 ? {} : { enums };
}

/**
 * Campos de la API de un atributo, solo los distintos del de fábrica.
 * @param access acceso elegido
 * @param filter filtro elegido
 * @returns `{ access, filter }` con lo que cambió
 */
function withAttributeApi(access: AttributeAccess, filter: FilterMode): AttributeApiFields {
  return {
    ...(access === 'READ_WRITE' ? {} : { access }),
    ...(filter === 'NONE' ? {} : { filter }),
  };
}

/**
 * Campo del sub‑recurso, solo si está activado.
 * @param subresource si está activado
 * @returns `{ subresource: true }`, o un objeto vacío
 */
function withSubresource(subresource: boolean): SubresourceField {
  return subresource ? { subresource } : {};
}

/**
 * Campo de la API de una entidad, solo si es distinta de la de fábrica.
 * @param api API convertida
 * @returns `{ api }`, o un objeto vacío
 */
function withEntityApi(api: EntityApi): EntityApiField {
  return sameJson(api, DEFAULT_ENTITY_API) ? {} : { api };
}

/**
 * Campo del DTO de error, solo si es distinto del de fábrica.
 * @param errorResponse DTO convertido
 * @returns `{ errorResponse }`, o un objeto vacío
 */
function withErrorResponse(errorResponse: ErrorResponse): ErrorResponseField {
  return sameJson(errorResponse, DEFAULT_ERROR_RESPONSE) ? {} : { errorResponse };
}

/**
 * Recorta un texto opcional.
 * @param value texto del formulario
 * @returns el texto recortado, o `null` si queda vacío
 */
function optionalText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * Convierte una superclase del formulario.
 * @param value valor de la superclase
 * @returns superclase para la API
 */
function toSuperclass(value: SuperclassFormValue): Superclass {
  return {
    id: value.id,
    name: value.name.trim(),
    parentId: value.parentId,
    attributes: value.attributes.map(toAttribute),
  };
}

/**
 * Convierte una entidad del formulario.
 * @param value valor de la entidad
 * @returns entidad para la API
 */
function toEntity(value: EntityFormValue): Entity {
  return {
    id: value.id,
    name: value.name.trim(),
    tableName: optionalText(value.tableName),
    resourcePath: optionalText(value.resourcePath),
    sequenceName: optionalText(value.sequenceName),
    superclassId: value.superclassId,
    attributes: value.attributes.map(toAttribute),
    relations: value.relations.map(toRelation),
    ...withEntityApi({
      operations: API_OPERATIONS.map((option) => option.value).filter((op) => value.api.operations.includes(op)),
      listing: value.api.listing,
      lookupAttributeIds: [...new Set(value.api.lookupAttributeIds)],
    }),
  };
}

/**
 * Convierte un atributo del formulario. Uno enum no lleva tipo simple ni tipo SQL.
 * @param value valor del atributo
 * @returns atributo para la API
 */
function toAttribute(value: AttributeFormValue): Attribute {
  const c = value.constraints;
  const usesEnum = value.enumId !== null;
  return {
    id: value.id,
    name: value.name.trim(),
    columnName: optionalText(value.columnName),
    type: usesEnum ? { scalar: null, enumId: value.enumId } : { scalar: value.type, enumId: null },
    required: value.required,
    unique: value.unique,
    constraints: {
      minLength: c.minLength,
      maxLength: c.maxLength,
      min: c.min,
      max: c.max,
      integerDigits: c.integerDigits,
      fractionDigits: c.fractionDigits,
      pattern: optionalText(c.pattern),
      email: c.email,
      temporal: c.temporal,
    },
    ...withSqlType(usesEnum ? null : value.sqlType),
    ...withAttributeApi(value.access, value.filter),
  };
}

/**
 * Convierte una relación del formulario.
 * @param value valor de la relación
 * @returns relación para la API
 */
function toRelation(value: RelationFormValue): Relation {
  return {
    id: value.id,
    name: value.name.trim(),
    targetEntityId: value.targetEntityId,
    cardinality: value.cardinality,
    required: value.required,
    inverseName: optionalText(value.inverseName),
    joinColumn: optionalText(value.joinColumn),
    joinTable: optionalText(value.joinTable),
    ...withSubresource(value.subresource),
  };
}

/**
 * Convierte un enum del formulario.
 * @param value valor del enum
 * @returns enum para la API, con los nombres recortados y las etiquetas vacías en `null`
 */
function toEnum(value: EnumFormValue): ModelEnum {
  return {
    id: value.id,
    name: value.name.trim(),
    values: value.values.map((enumValue) => ({
      id: enumValue.id,
      name: enumValue.name.trim(),
      label: optionalText(enumValue.label),
    })),
  };
}

/**
 * Convierte el DTO de error del formulario con las mismas reglas que el
 * backend: nombres vacíos de fábrica, código y mensaje de fábrica en los
 * casos que lo exigen, y los casos obligatorios siempre activos. El formato
 * solo se envía si es ProblemDetail; sin él, el backend usa el DTO propio.
 * @param value valor del DTO
 * @returns DTO para la API
 */
function toErrorResponse(value: ErrorResponseFormValue): ErrorResponse {
  return {
    ...(value.format === 'PROBLEM_DETAIL' ? { format: value.format } : {}),
    className: value.className.trim() || DEFAULT_ERROR_RESPONSE.className,
    detailFieldName: value.detailFieldName.trim() || DEFAULT_ERROR_RESPONSE.detailFieldName,
    detailMessageName: value.detailMessageName.trim() || DEFAULT_ERROR_RESPONSE.detailMessageName,
    fields: value.fields.map((field) => {
      const kind = ERROR_FIELD_KINDS.find((option) => option.value === field.kind);
      return {
        id: field.id,
        name: field.name.trim(),
        kind: field.kind,
        type: field.kind === 'DETAILS' ? null : (field.type ?? kind?.defaultType ?? null),
        fixedValue: field.kind === 'CUSTOM' ? optionalText(field.fixedValue) : null,
      };
    }),
    handlers: value.handlers.map((handler) => {
      const kind = ERROR_HANDLER_KINDS.find((option) => option.value === handler.kind);
      const builtIn = handler.kind !== 'CUSTOM';
      return {
        id: handler.id,
        kind: handler.kind,
        enabled: !(kind?.optional ?? true) || handler.enabled,
        status: builtIn ? (kind?.status ?? handler.status) : handler.status,
        message: handler.message.trim() || (kind?.message ?? ''),
        exceptionClass: builtIn ? null : optionalText(handler.exceptionClass),
      };
    }),
  };
}

// ── Edición ──────────────────────────────────────────────────────────

/**
 * Copia en el formulario los tipos SQL de un modelo ajustado a otro motor:
 * el del id y el de cada atributo, por su id interno. Lo demás no cambia.
 * @param form formulario del modelo
 * @param model modelo ajustado, con los mismos ids internos
 */
export function applySqlTypes(form: ModelForm, model: DomainModel): void {
  form.controls.idSettings.controls.sqlType.setValue(model.idSettings.sqlType ?? null);
  const fitted = new Map<string, string | null>(
    [...model.superclasses.flatMap((superclass) => superclass.attributes),
      ...model.entities.flatMap((entity) => entity.attributes)]
      .map((attribute) => [attribute.id, attribute.sqlType ?? null]),
  );
  for (const attribute of allAttributes(form)) {
    const id = attribute.controls.id.value;
    if (fitted.has(id)) {
      attribute.controls.sqlType.setValue(fitted.get(id) ?? null);
    }
  }
}

/**
 * Todos los atributos del modelo: los de las superclases y los de las entidades.
 * @param form formulario del modelo
 * @returns formularios de los atributos, en orden
 */
function allAttributes(form: ModelForm): readonly AttributeForm[] {
  return [
    ...form.controls.superclasses.controls.flatMap((superclass) => superclass.controls.attributes.controls),
    ...form.controls.entities.controls.flatMap((entity) => entity.controls.attributes.controls),
  ];
}

/**
 * Mueve un elemento de una lista una posición arriba o abajo; en los bordes no hace nada.
 * @param array lista del formulario
 * @param index posición del elemento
 * @param step `-1` para subirlo, `1` para bajarlo
 */
function moveAt<T extends FormGroup>(array: FormArray<T>, index: number, step: -1 | 1): void {
  const target = index + step;
  if (index < 0 || index >= array.length || target < 0 || target >= array.length) {
    return;
  }
  const item: T = array.at(index) as T;
  array.removeAt(index, { emitEvent: false });
  array.insert(target, item);
}

/**
 * Agrega una entidad nueva al final.
 * @param form formulario del modelo
 * @returns formulario de la entidad agregada
 */
export function addEntity(form: ModelForm): EntityForm {
  const entity = entityForm();
  form.controls.entities.push(entity);
  return entity;
}

/**
 * Cuenta las relaciones de otras entidades que apuntan a una entidad; se
 * borran con ella, así que la pantalla las anuncia antes de confirmar.
 * @param form formulario del modelo
 * @param entityId id interno de la entidad
 * @returns cuántas relaciones de otras entidades la tienen como destino
 */
export function relationsPointingTo(form: ModelForm, entityId: string): number {
  return form.controls.entities.controls
    .filter((entity) => entity.controls.id.value !== entityId)
    .flatMap((entity) => entity.controls.relations.controls)
    .filter((relation) => relation.controls.targetEntityId.value === entityId).length;
}

/**
 * Borra una entidad y las relaciones de otras entidades que apuntan a ella.
 * @param form formulario del modelo
 * @param entityId id interno de la entidad
 */
export function removeEntity(form: ModelForm, entityId: string): void {
  const entities = form.controls.entities;
  const index = entities.controls.findIndex((entity) => entity.controls.id.value === entityId);
  if (index < 0) {
    return;
  }
  entities.removeAt(index);
  for (const entity of entities.controls) {
    const relations = entity.controls.relations;
    for (let i = relations.length - 1; i >= 0; i--) {
      if (relations.at(i).controls.targetEntityId.value === entityId) {
        relations.removeAt(i);
      }
    }
  }
}

/**
 * Agrega una superclase nueva al final.
 * @param form formulario del modelo
 * @param parentId superclase padre, o `null` para crearla como raíz
 * @returns formulario de la superclase agregada
 */
export function addSuperclass(form: ModelForm, parentId: string | null = null): SuperclassForm {
  const superclass = superclassForm(undefined, parentId);
  form.controls.superclasses.push(superclass);
  return superclass;
}

/**
 * Borra una superclase sin romper el árbol: sus superclases hijas y sus
 * entidades pasan a heredar del padre de la borrada (o de nadie si era raíz).
 * @param form formulario del modelo
 * @param superclassId id interno de la superclase
 */
export function removeSuperclass(form: ModelForm, superclassId: string): void {
  const superclasses = form.controls.superclasses;
  const index = superclasses.controls.findIndex((superclass) => superclass.controls.id.value === superclassId);
  if (index < 0) {
    return;
  }
  const parentId = superclasses.at(index).controls.parentId.value;
  superclasses.removeAt(index);
  for (const superclass of superclasses.controls) {
    if (superclass.controls.parentId.value === superclassId) {
      superclass.controls.parentId.setValue(parentId);
    }
  }
  for (const entity of form.controls.entities.controls) {
    if (entity.controls.superclassId.value === superclassId) {
      entity.controls.superclassId.setValue(parentId);
    }
  }
}

/**
 * Superclases que pueden ser padre de otra: todas menos ella misma y sus
 * descendientes, para no ofrecer ciclos.
 * @param form formulario del modelo
 * @param superclassId id interno de la superclase que elige padre
 * @returns candidatas, en el orden del modelo
 */
export function parentCandidates(form: ModelForm, superclassId: string): readonly SuperclassFormValue[] {
  const all = form.controls.superclasses.getRawValue();
  const excluded = new Set<string>([superclassId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const superclass of all) {
      if (superclass.parentId !== null && excluded.has(superclass.parentId) && !excluded.has(superclass.id)) {
        excluded.add(superclass.id);
        grew = true;
      }
    }
  }
  return all.filter((superclass) => !excluded.has(superclass.id));
}

/**
 * Agrega un enum nuevo, sin valores, al final.
 * @param form formulario del modelo
 * @returns formulario del enum agregado
 */
export function addEnum(form: ModelForm): EnumForm {
  const modelEnum = enumForm();
  form.controls.enums.push(modelEnum);
  return modelEnum;
}

/**
 * Atributos que usan un enum, para anunciarlos antes de borrarlo.
 * @param form formulario del modelo
 * @param enumId id interno del enum
 * @returns ubicación de cada uno, por ejemplo `Pedido › estado`, en el orden del modelo
 */
export function attributesUsingEnum(form: ModelForm, enumId: string): readonly string[] {
  const owners = [
    ...form.controls.superclasses.controls.map((superclass) => superclass.getRawValue()),
    ...form.controls.entities.controls.map((entity) => entity.getRawValue()),
  ];
  return owners.flatMap((owner) =>
    owner.attributes
      .filter((attribute) => attribute.enumId === enumId)
      .map((attribute) => `${displayName(owner.name)} › ${displayName(attribute.name)}`),
  );
}

/**
 * Borra un enum. Los atributos que lo usaban pasan a `String`, sin
 * restricciones ni filtro de igualdad, con el tipo SQL indicado.
 * @param form formulario del modelo
 * @param enumId id interno del enum
 * @param stringSqlType tipo SQL que reciben esos atributos: el predeterminado
 *   de `String` del motor de desarrollo, o `null` sin base de datos
 */
export function removeEnum(form: ModelForm, enumId: string, stringSqlType: string | null = null): void {
  const enums = form.controls.enums;
  const index = enums.controls.findIndex((modelEnum) => modelEnum.controls.id.value === enumId);
  if (index < 0) {
    return;
  }
  enums.removeAt(index);
  for (const attribute of allAttributes(form)) {
    if (attribute.controls.enumId.value === enumId) {
      attribute.controls.enumId.setValue(null);
      attribute.controls.type.setValue('STRING');
      attribute.controls.sqlType.setValue(stringSqlType);
      attribute.controls.constraints.reset(constraintsForm().getRawValue());
      clearUnsupportedFilter(attribute);
    }
  }
}

/**
 * Agrega un valor vacío al final de un enum.
 * @param modelEnum formulario del enum
 * @returns formulario del valor agregado
 */
export function addEnumValue(modelEnum: EnumForm): EnumValueForm {
  const value = enumValueForm();
  modelEnum.controls.values.push(value);
  return value;
}

/**
 * Borra un valor de un enum.
 * @param modelEnum formulario del enum
 * @param index posición del valor
 */
export function removeEnumValue(modelEnum: EnumForm, index: number): void {
  modelEnum.controls.values.removeAt(index);
}

/**
 * Mueve un valor una posición arriba o abajo; en los bordes no hace nada.
 * @param modelEnum formulario del enum
 * @param index posición del valor
 * @param step `-1` para subirlo, `1` para bajarlo
 */
export function moveEnumValue(modelEnum: EnumForm, index: number, step: -1 | 1): void {
  moveAt(modelEnum.controls.values, index, step);
}

/**
 * Indica si un formato escribe un campo de una clase con su propio nombre;
 * igual que `ErrorFormat.writes` del backend.
 * @param format formato del cuerpo
 * @param kind clase de campo
 * @returns siempre en el DTO propio; en ProblemDetail, solo los que no cubre
 *   un miembro estándar (momento, detalles y propios)
 */
export function writesErrorField(format: ErrorFormat, kind: ErrorFieldKind): boolean {
  return format === 'CUSTOM_DTO' || PROBLEM_DETAIL_COVERED[kind] === undefined;
}

/**
 * Clases de campo de fábrica que el DTO de error ya no tiene, para volver a agregarlas.
 * @param errors formulario del DTO de error
 * @returns las que faltan, en el orden del backend
 */
export function missingBuiltInFields(errors: ErrorResponseForm): readonly ErrorFieldKind[] {
  const present = new Set(errors.controls.fields.controls.map((field) => field.controls.kind.value));
  return ERROR_FIELD_KINDS.map((kind) => kind.value).filter((kind) => kind !== 'CUSTOM' && !present.has(kind));
}

/**
 * Agrega un campo al final del DTO de error: uno de fábrica con su nombre y
 * tipo, o uno propio vacío de tipo `String`.
 * @param errors formulario del DTO de error
 * @param kind clase de campo; sin ella, uno propio
 * @returns formulario del campo agregado
 */
export function addErrorField(errors: ErrorResponseForm, kind: ErrorFieldKind = 'CUSTOM'): ErrorFieldForm {
  const option = ERROR_FIELD_KINDS.find((candidate) => candidate.value === kind);
  const ids = new Set(errors.controls.fields.controls.map((field) => field.controls.id.value));
  const fixedId = builtInFieldId(kind);
  const field = errorFieldForm({
    id: kind !== 'CUSTOM' && !ids.has(fixedId) ? fixedId : newElementId('errorField'),
    name: option?.defaultName ?? '',
    kind,
    type: option?.defaultType ?? null,
    fixedValue: null,
  });
  errors.controls.fields.push(field);
  return field;
}

/**
 * Borra un campo del DTO de error; también los de fábrica.
 * @param errors formulario del DTO de error
 * @param index posición del campo
 */
export function removeErrorField(errors: ErrorResponseForm, index: number): void {
  errors.controls.fields.removeAt(index);
}

/**
 * Mueve un campo del DTO de error una posición arriba o abajo.
 * @param errors formulario del DTO de error
 * @param index posición del campo
 * @param step `-1` para subirlo, `1` para bajarlo
 */
export function moveErrorField(errors: ErrorResponseForm, index: number, step: -1 | 1): void {
  moveAt(errors.controls.fields, index, step);
}

/**
 * Agrega al final una excepción propia, activa, con código 400 y sin nombre.
 * @param errors formulario del DTO de error
 * @returns formulario del caso agregado
 */
export function addCustomHandler(errors: ErrorResponseForm): ErrorHandlerForm {
  const handler = errorHandlerForm({
    id: newElementId('errorHandler'),
    kind: 'CUSTOM',
    enabled: true,
    status: 400,
    message: '',
    exceptionClass: null,
  });
  errors.controls.handlers.push(handler);
  return handler;
}

/**
 * Borra una excepción propia; los casos de fábrica no se borran, solo se apagan.
 * @param errors formulario del DTO de error
 * @param index posición del caso
 */
export function removeErrorHandler(errors: ErrorResponseForm, index: number): void {
  if (errors.controls.handlers.at(index)?.controls.kind.value === 'CUSTOM') {
    errors.controls.handlers.removeAt(index);
  }
}

/**
 * Agrega un atributo nuevo al final de una lista.
 * @param attributes atributos de una entidad o superclase
 * @returns formulario del atributo agregado
 */
export function addAttribute(attributes: FormArray<AttributeForm>): AttributeForm {
  const attribute = attributeForm();
  attributes.push(attribute);
  return attribute;
}

/**
 * Agrega una relación nueva al final de una entidad.
 * @param entity entidad que la declara
 * @param targetEntityId entidad destino propuesta; vacía si aún no se elige
 * @returns formulario de la relación agregada
 */
export function addRelation(entity: EntityForm, targetEntityId = ''): RelationForm {
  const relation = relationForm(undefined, targetEntityId);
  entity.controls.relations.push(relation);
  return relation;
}

/**
 * Quita el filtro de un atributo si su tipo actual no lo admite.
 * @param attribute formulario del atributo
 */
function clearUnsupportedFilter(attribute: AttributeForm): void {
  if (!attributeFilterModes(attribute).includes(attribute.controls.filter.value)) {
    attribute.controls.filter.setValue('NONE');
  }
}

/**
 * Limpia las restricciones y el filtro que el tipo actual del atributo no
 * admite; se llama al cambiar el tipo. Un enum no admite restricciones.
 * @param attribute formulario del atributo
 */
export function clearUnsupportedConstraints(attribute: AttributeForm): void {
  const rules = attributeConstraintRules(attribute);
  const c = attribute.controls.constraints.controls;
  if (!rules.length) {
    c.minLength.setValue(null);
    c.maxLength.setValue(null);
  }
  if (!rules.text) {
    c.pattern.setValue('');
    c.email.setValue(false);
  }
  if (!rules.range) {
    c.min.setValue(null);
    c.max.setValue(null);
  }
  if (!rules.digits) {
    c.integerDigits.setValue(null);
    c.fractionDigits.setValue(null);
  }
  if (!rules.temporal) {
    c.temporal.setValue(null);
  }
  clearUnsupportedFilter(attribute);
}

/**
 * Ajusta una relación a su cardinalidad; se llama al cambiarla. Una
 * colección no puede ser obligatoria, solo N‑N usa tabla intermedia y solo
 * 1‑N y N‑1 admiten sub‑recurso.
 * @param relation formulario de la relación
 */
export function applyCardinalityRules(relation: RelationForm): void {
  const cardinality = relation.controls.cardinality.value;
  if (isToMany(cardinality)) {
    relation.controls.required.setValue(false);
  }
  if (cardinality !== 'MANY_TO_MANY') {
    relation.controls.joinTable.setValue('');
  }
  if (!allowsSubresource(cardinality)) {
    relation.controls.subresource.setValue(false);
  }
}

/**
 * Nombre visible de un elemento.
 * @param name nombre escrito
 * @returns el nombre recortado, o `(sin nombre)`
 */
function displayName(name: string): string {
  return name.trim() === '' ? '(sin nombre)' : name.trim();
}