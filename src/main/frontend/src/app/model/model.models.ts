/** Tipo simple de un atributo (espejo de `ScalarType`). */
export type ScalarType =
  | 'STRING'
  | 'TEXT'
  | 'INTEGER'
  | 'LONG'
  | 'SHORT'
  | 'BYTE'
  | 'BIG_INTEGER'
  | 'BIG_DECIMAL'
  | 'DOUBLE'
  | 'FLOAT'
  | 'BOOLEAN'
  | 'LOCAL_DATE'
  | 'LOCAL_DATE_TIME'
  | 'LOCAL_TIME'
  | 'OFFSET_DATE_TIME'
  | 'ZONED_DATE_TIME'
  | 'OFFSET_TIME'
  | 'INSTANT'
  | 'YEAR'
  | 'DURATION'
  | 'UUID'
  | 'BYTES';

/** Familia de un tipo simple; decide qué restricciones admite (espejo de `ScalarType.Family`). */
export type ScalarFamily =
  | 'TEXT'
  | 'INTEGRAL'
  | 'DECIMAL'
  | 'FLOATING'
  | 'BOOLEAN'
  | 'TEMPORAL'
  | 'TIME'
  | 'DURATION'
  | 'IDENTIFIER'
  | 'BINARY';

/** Opción de tipo simple para los formularios. */
export interface ScalarTypeOption {
  /** Valor que se envía a la API. */
  readonly value: ScalarType;
  /** Nombre de la clase Java, que es lo que se muestra. */
  readonly label: string;
  /** Familia del tipo. */
  readonly family: ScalarFamily;
  /** Si puede ser el tipo del id. */
  readonly idCapable: boolean;
}

/** Tipos simples en el orden del backend. */
export const SCALAR_TYPES: readonly ScalarTypeOption[] = [
  { value: 'STRING', label: 'String', family: 'TEXT', idCapable: true },
  { value: 'TEXT', label: 'String (texto largo)', family: 'TEXT', idCapable: false },
  { value: 'INTEGER', label: 'Integer', family: 'INTEGRAL', idCapable: true },
  { value: 'LONG', label: 'Long', family: 'INTEGRAL', idCapable: true },
  { value: 'SHORT', label: 'Short', family: 'INTEGRAL', idCapable: true },
  { value: 'BYTE', label: 'Byte', family: 'INTEGRAL', idCapable: false },
  { value: 'BIG_INTEGER', label: 'BigInteger', family: 'INTEGRAL', idCapable: false },
  { value: 'BIG_DECIMAL', label: 'BigDecimal', family: 'DECIMAL', idCapable: false },
  { value: 'DOUBLE', label: 'Double', family: 'FLOATING', idCapable: false },
  { value: 'FLOAT', label: 'Float', family: 'FLOATING', idCapable: false },
  { value: 'BOOLEAN', label: 'Boolean', family: 'BOOLEAN', idCapable: false },
  { value: 'LOCAL_DATE', label: 'LocalDate', family: 'TEMPORAL', idCapable: false },
  { value: 'LOCAL_DATE_TIME', label: 'LocalDateTime', family: 'TEMPORAL', idCapable: false },
  { value: 'LOCAL_TIME', label: 'LocalTime', family: 'TIME', idCapable: false },
  { value: 'OFFSET_DATE_TIME', label: 'OffsetDateTime', family: 'TEMPORAL', idCapable: false },
  { value: 'ZONED_DATE_TIME', label: 'ZonedDateTime', family: 'TEMPORAL', idCapable: false },
  { value: 'OFFSET_TIME', label: 'OffsetTime', family: 'TIME', idCapable: false },
  { value: 'INSTANT', label: 'Instant', family: 'TEMPORAL', idCapable: false },
  { value: 'YEAR', label: 'Year', family: 'TEMPORAL', idCapable: false },
  { value: 'DURATION', label: 'Duration', family: 'DURATION', idCapable: false },
  { value: 'UUID', label: 'UUID', family: 'IDENTIFIER', idCapable: true },
  { value: 'BYTES', label: 'byte[]', family: 'BINARY', idCapable: false },
];

/** Cómo se genera el id (espejo de `IdGeneration`). */
export type IdGeneration = 'IDENTITY' | 'SEQUENCE' | 'UUID' | 'ASSIGNED';

/** Opción de estrategia de id para los formularios. */
export interface IdGenerationOption {
  /** Valor que se envía a la API. */
  readonly value: IdGeneration;
  /** Nombre legible. */
  readonly label: string;
  /** Tipos de id con los que funciona. */
  readonly compatibleTypes: readonly ScalarType[];
  /** Si necesita un motor con secuencias. */
  readonly needsSequences: boolean;
}

/** Estrategias de id en el orden del backend. */
export const ID_GENERATIONS: readonly IdGenerationOption[] = [
  {
    value: 'IDENTITY',
    label: 'Autoincremento (IDENTITY)',
    compatibleTypes: ['INTEGER', 'LONG', 'SHORT'],
    needsSequences: false,
  },
  { value: 'SEQUENCE', label: 'Secuencia', compatibleTypes: ['INTEGER', 'LONG', 'SHORT'], needsSequences: true },
  { value: 'UUID', label: 'UUID generado', compatibleTypes: ['UUID', 'STRING'], needsSequences: false },
  {
    value: 'ASSIGNED',
    label: 'Asignado por la aplicación',
    compatibleTypes: ['STRING', 'INTEGER', 'LONG', 'SHORT', 'UUID'],
    needsSequences: false,
  },
];

/** Dónde se declaran el id y la auditoría (espejo de `IdPlacement`). */
export type IdPlacement = 'ENTITY' | 'ROOT_SUPERCLASS';

/** Opción de ubicación del id para los formularios. */
export interface IdPlacementOption {
  /** Valor que se envía a la API. */
  readonly value: IdPlacement;
  /** Nombre legible. */
  readonly label: string;
}

/** Ubicaciones del id en el orden del backend. */
export const ID_PLACEMENTS: readonly IdPlacementOption[] = [
  { value: 'ENTITY', label: 'En cada entidad' },
  { value: 'ROOT_SUPERCLASS', label: 'En la superclase raíz' },
];

/** Cardinalidad vista desde la entidad que declara la relación (espejo de `Cardinality`). */
export type Cardinality = 'ONE_TO_ONE' | 'MANY_TO_ONE' | 'ONE_TO_MANY' | 'MANY_TO_MANY';

/** Opción de cardinalidad para los formularios. */
export interface CardinalityOption {
  /** Valor que se envía a la API. */
  readonly value: Cardinality;
  /** Nombre corto, por ejemplo `N‑1`. */
  readonly label: string;
  /** Si del lado que declara hay una colección; las colecciones no pueden ser obligatorias. */
  readonly toMany: boolean;
}

/** Cardinalidades en el orden del backend. */
export const CARDINALITIES: readonly CardinalityOption[] = [
  { value: 'ONE_TO_ONE', label: '1‑1', toMany: false },
  { value: 'MANY_TO_ONE', label: 'N‑1', toMany: false },
  { value: 'ONE_TO_MANY', label: '1‑N', toMany: true },
  { value: 'MANY_TO_MANY', label: 'N‑N', toMany: true },
];

/** Restricción de tiempo de una fecha o instante (espejo de `TemporalRule`). */
export type TemporalRule = 'PAST' | 'PAST_OR_PRESENT' | 'FUTURE' | 'FUTURE_OR_PRESENT';

/** Opción de restricción de tiempo para los formularios. */
export interface TemporalRuleOption {
  /** Valor que se envía a la API. */
  readonly value: TemporalRule;
  /** Nombre legible. */
  readonly label: string;
}

/** Restricciones de tiempo en el orden del backend. */
export const TEMPORAL_RULES: readonly TemporalRuleOption[] = [
  { value: 'PAST', label: 'En el pasado' },
  { value: 'PAST_OR_PRESENT', label: 'En el pasado o ahora' },
  { value: 'FUTURE', label: 'En el futuro' },
  { value: 'FUTURE_OR_PRESENT', label: 'En el futuro o ahora' },
];

// ── API de las entidades ─────────────────────────────────────────────

/** Operación REST de una entidad (espejo de `ApiOperation`). */
export type ApiOperation = 'LIST' | 'GET' | 'CREATE' | 'REPLACE' | 'UPDATE' | 'DELETE';

/** Opción de operación para los formularios. */
export interface ApiOperationOption {
  /** Valor que se envía a la API. */
  readonly value: ApiOperation;
  /** Nombre legible. */
  readonly label: string;
  /** Método HTTP. */
  readonly httpMethod: string;
  /** Lo que se agrega a la ruta: vacío o `/{id}`. */
  readonly pathSuffix: string;
  /** Código HTTP si sale bien. */
  readonly successStatus: number;
}

/** Operaciones en el orden del backend. */
export const API_OPERATIONS: readonly ApiOperationOption[] = [
  { value: 'LIST', label: 'Listar', httpMethod: 'GET', pathSuffix: '', successStatus: 200 },
  { value: 'GET', label: 'Obtener por id', httpMethod: 'GET', pathSuffix: '/{id}', successStatus: 200 },
  { value: 'CREATE', label: 'Crear', httpMethod: 'POST', pathSuffix: '', successStatus: 201 },
  { value: 'REPLACE', label: 'Reemplazar', httpMethod: 'PUT', pathSuffix: '/{id}', successStatus: 200 },
  { value: 'UPDATE', label: 'Actualizar en parte', httpMethod: 'PATCH', pathSuffix: '/{id}', successStatus: 200 },
  { value: 'DELETE', label: 'Borrar', httpMethod: 'DELETE', pathSuffix: '/{id}', successStatus: 204 },
];

/** Cómo se devuelve el listado (espejo de `ListingMode`). */
export type ListingMode = 'FULL' | 'PAGED';

/** Opción de listado para los formularios. */
export interface ListingModeOption {
  /** Valor que se envía a la API. */
  readonly value: ListingMode;
  /** Nombre legible. */
  readonly label: string;
}

/** Modos de listado en el orden del backend. */
export const LISTING_MODES: readonly ListingModeOption[] = [
  { value: 'FULL', label: 'Lista completa' },
  { value: 'PAGED', label: 'Paginado (page, size, sort)' },
];

/** Qué expone la API de una entidad (espejo de `EntityApi`). */
export interface EntityApi {
  /** Operaciones activadas, en el orden de {@link API_OPERATIONS}. */
  readonly operations: readonly ApiOperation[];
  /** Cómo se devuelve el listado. */
  readonly listing: ListingMode;
  /** Ids internos de los atributos únicos con búsqueda propia. */
  readonly lookupAttributeIds: readonly string[];
}

/** API de una entidad nueva: todo menos `PATCH`, lista completa y sin búsquedas. */
export const DEFAULT_ENTITY_API: EntityApi = {
  operations: ['LIST', 'GET', 'CREATE', 'REPLACE', 'DELETE'],
  listing: 'FULL',
  lookupAttributeIds: [],
};

/** Cómo aparece un atributo en la API (espejo de `AttributeAccess`). */
export type AttributeAccess = 'READ_WRITE' | 'READ_ONLY' | 'WRITE_ONLY';

/** Opción de acceso para los formularios. */
export interface AttributeAccessOption {
  /** Valor que se envía a la API. */
  readonly value: AttributeAccess;
  /** Nombre legible. */
  readonly label: string;
}

/** Accesos en el orden del backend. */
export const ATTRIBUTE_ACCESSES: readonly AttributeAccessOption[] = [
  { value: 'READ_WRITE', label: 'Lectura y escritura' },
  { value: 'READ_ONLY', label: 'Solo lectura' },
  { value: 'WRITE_ONLY', label: 'Solo escritura' },
];

/** Cómo filtra el listado un atributo (espejo de `FilterMode`). */
export type FilterMode = 'NONE' | 'EQUALS' | 'CONTAINS' | 'RANGE';

/** Opción de filtro para los formularios. */
export interface FilterModeOption {
  /** Valor que se envía a la API. */
  readonly value: FilterMode;
  /** Nombre legible. */
  readonly label: string;
}

/** Modos de filtro en el orden del backend. */
export const FILTER_MODES: readonly FilterModeOption[] = [
  { value: 'NONE', label: 'Sin filtro' },
  { value: 'EQUALS', label: 'Igual a' },
  { value: 'CONTAINS', label: 'Contiene' },
  { value: 'RANGE', label: 'Rango' },
];

/** Ruta que expondrá la API de una entidad (espejo de `ApiRoute`). */
export interface ApiRoute {
  /** Método HTTP. */
  readonly httpMethod: string;
  /** Ruta completa, por ejemplo `/clientes/{id}`. */
  readonly path: string;
  /** Código HTTP si sale bien. */
  readonly successStatus: number;
  /** Qué hace. */
  readonly description: string;
  /** Atributo de una búsqueda o relación de un sub‑recurso, o `null`. */
  readonly sourceId: string | null;
}

// ── Modelo ───────────────────────────────────────────────────────────

/** Tipo de un atributo: un tipo simple o un enum del modelo (espejo de `AttributeType`). */
export interface AttributeType {
  /** Tipo simple, o `null` si usa un enum. */
  readonly scalar: ScalarType | null;
  /** Id interno del enum, o `null` si es simple. */
  readonly enumId: string | null;
}

/** Restricciones de un atributo; cada una es opcional (espejo de `AttributeConstraints`). */
export interface AttributeConstraints {
  /** Longitud mínima de un texto o de unos bytes. */
  readonly minLength: number | null;
  /** Longitud máxima de un texto o de unos bytes. */
  readonly maxLength: number | null;
  /** Valor mínimo de un número. */
  readonly min: number | null;
  /** Valor máximo de un número. */
  readonly max: number | null;
  /** Dígitos enteros de un decimal. */
  readonly integerDigits: number | null;
  /** Dígitos decimales de un decimal. */
  readonly fractionDigits: number | null;
  /** Expresión regular que debe cumplir un texto. */
  readonly pattern: string | null;
  /** Si un texto debe ser un correo. */
  readonly email: boolean;
  /** Restricción de tiempo de una fecha. */
  readonly temporal: TemporalRule | null;
}

/** Atributo simple de una entidad o superclase (espejo de `Attribute`). */
export interface Attribute {
  /** Id interno estable; lo crea la pantalla. */
  readonly id: string;
  /** Nombre en camelCase. */
  readonly name: string;
  /** Columna escrita por el usuario, o `null` para derivarla. */
  readonly columnName: string | null;
  /** Tipo del atributo. */
  readonly type: AttributeType;
  /** Si es obligatorio. */
  readonly required: boolean;
  /** Si su valor no se puede repetir. */
  readonly unique: boolean;
  /** Restricciones. */
  readonly constraints: AttributeConstraints;
  /**
   * Plantilla del tipo SQL elegido en el motor de desarrollo. Sin ella (o
   * en `null`), la columna usa el predeterminado de su tipo Java. Un enum
   * nunca tiene.
   */
  readonly sqlType?: string | null;
  /** Cómo aparece en la API; sin el campo es lectura y escritura. */
  readonly access?: AttributeAccess;
  /** Cómo filtra el listado; sin el campo no filtra. */
  readonly filter?: FilterMode;
}

/** Relación de una entidad con otra (espejo de `Relation`). */
export interface Relation {
  /** Id interno estable; lo crea la pantalla. */
  readonly id: string;
  /** Nombre en camelCase. */
  readonly name: string;
  /** Id interno de la entidad destino. */
  readonly targetEntityId: string;
  /** Cardinalidad vista desde la entidad que la declara. */
  readonly cardinality: Cardinality;
  /** Si es obligatoria; solo vale en 1‑1 y N‑1. */
  readonly required: boolean;
  /** Nombre del lado inverso, o `null` si es unidireccional. */
  readonly inverseName: string | null;
  /** Columna de la clave foránea escrita por el usuario, o `null` para derivarla. */
  readonly joinColumn: string | null;
  /** Tabla intermedia escrita por el usuario (solo N‑N), o `null` para derivarla. */
  readonly joinTable: string | null;
  /** Si el lado «uno» expone la ruta del lado «muchos»; sin el campo, no. */
  readonly subresource?: boolean;
}

/** Superclase con `@MappedSuperclass` (espejo de `Superclass`). */
export interface Superclass {
  /** Id interno estable; lo crea la pantalla. */
  readonly id: string;
  /** Nombre en PascalCase. */
  readonly name: string;
  /** Id interno de la superclase padre, o `null` si es raíz. */
  readonly parentId: string | null;
  /** Atributos que aporta. */
  readonly attributes: readonly Attribute[];
}

/** Entidad del modelo (espejo de `Entity`). */
export interface Entity {
  /** Id interno estable; lo crea la pantalla. */
  readonly id: string;
  /** Nombre en PascalCase. */
  readonly name: string;
  /** Tabla escrita por el usuario, o `null` para derivarla. */
  readonly tableName: string | null;
  /** Ruta REST escrita por el usuario, o `null` para derivarla. */
  readonly resourcePath: string | null;
  /** Secuencia escrita por el usuario, o `null` para derivarla. */
  readonly sequenceName: string | null;
  /** Id interno de la superclase de la que hereda, o `null`. */
  readonly superclassId: string | null;
  /** Atributos propios. */
  readonly attributes: readonly Attribute[];
  /** Relaciones que declara. */
  readonly relations: readonly Relation[];
  /** Qué expone su API; sin el campo, la de una entidad nueva. */
  readonly api?: EntityApi;
}

/** Valor de un enum del modelo (espejo de `EnumValue`). */
export interface EnumValue {
  /** Id interno estable; lo crea la pantalla. */
  readonly id: string;
  /** Constante en mayúsculas con guion bajo, por ejemplo `PENDIENTE_PAGO`. */
  readonly name: string;
  /** Texto legible, o `null` para derivarlo de la constante. */
  readonly label: string | null;
}

/** Enum del modelo (espejo de `ModelEnum`). */
export interface ModelEnum {
  /** Id interno estable; lo crea la pantalla. */
  readonly id: string;
  /** Nombre en PascalCase. */
  readonly name: string;
  /** Valores, en el orden en que se declaran. */
  readonly values: readonly EnumValue[];
}

// ── DTO de error ─────────────────────────────────────────────────────

/** Clase de campo del DTO de error (espejo de `ErrorFieldKind`). */
export type ErrorFieldKind = 'TIMESTAMP' | 'STATUS' | 'ERROR' | 'MESSAGE' | 'PATH' | 'DETAILS' | 'CUSTOM';

/** Opción de clase de campo para los formularios. */
export interface ErrorFieldKindOption {
  /** Valor que se envía a la API. */
  readonly value: ErrorFieldKind;
  /** Nombre legible. */
  readonly label: string;
  /** Nombre en un DTO de fábrica; vacío en un campo propio. */
  readonly defaultName: string;
  /** Tipo si no se elige otro, o `null` en los detalles. */
  readonly defaultType: ScalarType | null;
  /** Tipos que admite, en el orden del backend. */
  readonly allowedTypes: readonly ScalarType[];
}

/** Clases de campo en el orden del backend. */
export const ERROR_FIELD_KINDS: readonly ErrorFieldKindOption[] = [
  {
    value: 'TIMESTAMP', label: 'Momento', defaultName: 'timestamp', defaultType: 'INSTANT',
    allowedTypes: ['LOCAL_DATE_TIME', 'OFFSET_DATE_TIME', 'ZONED_DATE_TIME', 'INSTANT'],
  },
  { value: 'STATUS', label: 'Código HTTP', defaultName: 'status', defaultType: 'INTEGER', allowedTypes: ['STRING', 'INTEGER'] },
  { value: 'ERROR', label: 'Texto del código', defaultName: 'error', defaultType: 'STRING', allowedTypes: ['STRING'] },
  { value: 'MESSAGE', label: 'Mensaje', defaultName: 'message', defaultType: 'STRING', allowedTypes: ['STRING'] },
  { value: 'PATH', label: 'Ruta', defaultName: 'path', defaultType: 'STRING', allowedTypes: ['STRING'] },
  { value: 'DETAILS', label: 'Detalles de validación', defaultName: 'details', defaultType: null, allowedTypes: [] },
  {
    value: 'CUSTOM', label: 'Propio', defaultName: '', defaultType: 'STRING',
    allowedTypes: ['STRING', 'INTEGER', 'LONG', 'BIG_DECIMAL', 'BOOLEAN', 'INSTANT', 'UUID'],
  },
];

/** Campo del DTO de error (espejo de `ErrorField`). */
export interface ErrorField {
  /** Id interno estable. */
  readonly id: string;
  /** Nombre en camelCase. */
  readonly name: string;
  /** Qué contiene. */
  readonly kind: ErrorFieldKind;
  /** Tipo Java, o `null` en los detalles. */
  readonly type: ScalarType | null;
  /** Valor fijo de un campo propio, o `null`. */
  readonly fixedValue: string | null;
}

/** Caso del `@RestControllerAdvice` generado (espejo de `ErrorHandlerKind`). */
export type ErrorHandlerKind =
  | 'NOT_FOUND'
  | 'ROUTE_NOT_FOUND'
  | 'VALIDATION'
  | 'MALFORMED_JSON'
  | 'METHOD_NOT_ALLOWED'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'CONFLICT'
  | 'UNEXPECTED'
  | 'CUSTOM';

/** Opción de caso para los formularios. */
export interface ErrorHandlerKindOption {
  /** Valor que se envía a la API. */
  readonly value: ErrorHandlerKind;
  /** Nombre legible. */
  readonly label: string;
  /** Código HTTP; en el propio es solo el que se propone. */
  readonly status: number;
  /** Mensaje de fábrica. */
  readonly message: string;
  /** Si se puede apagar. */
  readonly optional: boolean;
  /** Marcadores que admite el mensaje, sin llaves. */
  readonly placeholders: readonly string[];
}

/** Casos en el orden del backend. */
export const ERROR_HANDLER_KINDS: readonly ErrorHandlerKindOption[] = [
  {
    value: 'NOT_FOUND', label: 'Recurso no existe', status: 404, message: 'No existe {entidad} con id {id}',
    optional: true, placeholders: ['entidad', 'id'],
  },
  {
    value: 'ROUTE_NOT_FOUND', label: 'Ruta inexistente', status: 404, message: 'La ruta {ruta} no existe',
    optional: true, placeholders: ['ruta'],
  },
  {
    value: 'VALIDATION', label: 'Validación', status: 400, message: 'Los datos no son válidos',
    optional: false, placeholders: [],
  },
  {
    value: 'MALFORMED_JSON', label: 'JSON mal formado', status: 400,
    message: 'El cuerpo de la petición no es un JSON válido', optional: true, placeholders: [],
  },
  {
    value: 'METHOD_NOT_ALLOWED', label: 'Método no permitido', status: 405,
    message: 'El método {metodo} no está permitido en {ruta}', optional: true, placeholders: ['metodo', 'ruta'],
  },
  {
    value: 'UNSUPPORTED_MEDIA_TYPE', label: 'Tipo de contenido', status: 415,
    message: 'Solo se acepta application/json', optional: true, placeholders: [],
  },
  {
    value: 'CONFLICT', label: 'Valor único repetido', status: 409, message: 'Ya existe un registro con ese valor',
    optional: true, placeholders: [],
  },
  {
    value: 'UNEXPECTED', label: 'Error inesperado', status: 500, message: 'Ocurrió un error inesperado',
    optional: false, placeholders: [],
  },
  {
    value: 'CUSTOM', label: 'Excepción propia', status: 400, message: 'Error de la aplicación',
    optional: true, placeholders: [],
  },
];

/** Caso del DTO de error (espejo de `ErrorHandler`). */
export interface ErrorHandler {
  /** Id interno estable. */
  readonly id: string;
  /** Qué caso es. */
  readonly kind: ErrorHandlerKind;
  /** Si se genera. */
  readonly enabled: boolean;
  /** Código HTTP, o `null` si a una excepción propia le falta. */
  readonly status: number | null;
  /** Mensaje. */
  readonly message: string;
  /** Excepción de un caso propio, o `null`. */
  readonly exceptionClass: string | null;
}

/** Formato del cuerpo de las respuestas de error (espejo de `ErrorFormat`). */
export type ErrorFormat = 'CUSTOM_DTO' | 'PROBLEM_DETAIL';

/** Opción de formato para los formularios. */
export interface ErrorFormatOption {
  /** Valor que se envía a la API. */
  readonly value: ErrorFormat;
  /** Nombre legible. */
  readonly label: string;
  /** Explicación breve. */
  readonly description: string;
}

/** Formatos en el orden del backend; el primero es el de fábrica. */
export const ERROR_FORMATS: readonly ErrorFormatOption[] = [
  { value: 'CUSTOM_DTO', label: 'DTO propio', description: 'una clase propia con los campos que elijas' },
  {
    value: 'PROBLEM_DETAIL', label: 'ProblemDetail (RFC 9457)',
    description: 'el estándar que trae Spring: type, title, status, detail e instance, más las propiedades que agregues',
  },
];

/** Miembros estándar de ProblemDetail, en orden (espejo de `ErrorFormat.getStandardMembers`). */
export const PROBLEM_DETAIL_MEMBERS: readonly string[] = ['type', 'title', 'status', 'detail', 'instance'];

/** Miembro de ProblemDetail que cubre cada clase de campo; las demás van como propiedades extra. */
export const PROBLEM_DETAIL_COVERED: Readonly<Partial<Record<ErrorFieldKind, string>>> = {
  STATUS: 'status',
  ERROR: 'title',
  MESSAGE: 'detail',
  PATH: 'instance',
};

/** DTO de error de la API generada (espejo de `ErrorResponse`). */
export interface ErrorResponse {
  /** Nombre de la clase. */
  readonly className: string;
  /** Campo con el atributo que falló en cada detalle. */
  readonly detailFieldName: string;
  /** Campo con el mensaje en cada detalle. */
  readonly detailMessageName: string;
  /** Campos, en orden. */
  readonly fields: readonly ErrorField[];
  /** Casos, en orden. */
  readonly handlers: readonly ErrorHandler[];
  /** Formato del cuerpo; sin el campo, DTO propio. Con ProblemDetail la clase no se usa. */
  readonly format?: ErrorFormat;
}

/**
 * Id fijo de un campo de fábrica, igual que `ErrorResponse.builtInFieldId`.
 * @param kind clase de campo
 * @returns por ejemplo `ef-timestamp`
 */
export function builtInFieldId(kind: ErrorFieldKind): string {
  return `ef-${kind.toLowerCase().replaceAll('_', '-')}`;
}

/**
 * Id fijo de un caso de fábrica, igual que `ErrorResponse.builtInHandlerId`.
 * @param kind caso
 * @returns por ejemplo `eh-not-found`
 */
export function builtInHandlerId(kind: ErrorHandlerKind): string {
  return `eh-${kind.toLowerCase().replaceAll('_', '-')}`;
}

/** DTO de error de fábrica, igual que `ErrorResponse.defaults()`. */
export const DEFAULT_ERROR_RESPONSE: ErrorResponse = {
  className: 'ErrorResponse',
  detailFieldName: 'field',
  detailMessageName: 'message',
  fields: ERROR_FIELD_KINDS.filter((kind) => kind.value !== 'CUSTOM').map((kind) => ({
    id: builtInFieldId(kind.value),
    name: kind.defaultName,
    kind: kind.value,
    type: kind.defaultType,
    fixedValue: null,
  })),
  handlers: ERROR_HANDLER_KINDS.filter((kind) => kind.value !== 'CUSTOM').map((kind) => ({
    id: builtInHandlerId(kind.value),
    kind: kind.value,
    enabled: true,
    status: kind.status,
    message: kind.message,
    exceptionClass: null,
  })),
};

/** Ejemplo de una respuesta de error (espejo de `ErrorExample`). */
export interface ErrorExample {
  /** Caso. */
  readonly label: string;
  /** Código HTTP. */
  readonly status: number;
  /** Cuerpo JSON. */
  readonly body: Readonly<Record<string, unknown>>;
}

// ── Modelo completo y respuestas ─────────────────────────────────────

/** Campos de auditoría; van donde va el id (espejo de `AuditFields`). */
export interface AuditFields {
  /** Si se agrega la fecha de creación. */
  readonly createdAt: boolean;
  /** Si se agrega la fecha de última modificación. */
  readonly updatedAt: boolean;
}

/** Id de todas las entidades (espejo de `IdSettings`). */
export interface IdSettings {
  /** Tipo del id. */
  readonly type: ScalarType;
  /** Cómo se genera. */
  readonly generation: IdGeneration;
  /** Dónde se declaran el id y la auditoría. */
  readonly placement: IdPlacement;
  /**
   * Plantilla del tipo SQL de la columna del id en el motor de desarrollo.
   * Sin ella (o en `null`), usa el predeterminado de su tipo Java.
   */
  readonly sqlType?: string | null;
}

/** Modelo de dominio completo (espejo de `DomainModel`). */
export interface DomainModel {
  /** Tipo, generación y ubicación del id. */
  readonly idSettings: IdSettings;
  /** Campos de auditoría. */
  readonly audit: AuditFields;
  /** Superclases, en el orden en que se muestran. */
  readonly superclasses: readonly Superclass[];
  /** Entidades, en el orden en que se muestran. */
  readonly entities: readonly Entity[];
  /** Enums, en el orden en que se muestran; sin el campo equivale a ninguno. */
  readonly enums?: readonly ModelEnum[];
  /** DTO de error; sin el campo, el de fábrica. */
  readonly errorResponse?: ErrorResponse;
}

/** Modelo vacío con los valores por defecto del backend. */
export const EMPTY_DOMAIN_MODEL: DomainModel = {
  idSettings: { type: 'LONG', generation: 'IDENTITY', placement: 'ENTITY' },
  audit: { createdAt: false, updatedAt: false },
  superclasses: [],
  entities: [],
};

/** Gravedad de un problema del modelo (espejo de `IssueSeverity`). */
export type IssueSeverity = 'ERROR' | 'WARNING';

/** Problema del modelo (espejo de `ModelIssue`). */
export interface ModelIssue {
  /** Error impide generar; aviso no. */
  readonly severity: IssueSeverity;
  /** Id interno del elemento afectado, o `null` si es del modelo en general. */
  readonly elementId: string | null;
  /** Ubicación legible, por ejemplo `Pedido › cliente`. */
  readonly location: string;
  /** Explicación. */
  readonly message: string;
}

/** Elemento de los problemas del DTO de error en general (espejo de `ErrorResponseRules.ELEMENT_ID`). */
export const ERROR_RESPONSE_ELEMENT_ID = 'error-response';

/** Respuesta de `POST /api/v1/models/fit` (espejo de `SqlTypeFit`). */
export interface SqlTypeFit {
  /** Modelo con los tipos SQL ajustados al motor. */
  readonly model: DomainModel;
  /** Un aviso por cada tipo SQL que cambió. */
  readonly changes: readonly ModelIssue[];
}

/** Lado inverso de una relación bidireccional (espejo de `InverseRelation`). */
export interface InverseRelation {
  /** Nombre del inverso en la entidad destino. */
  readonly name: string;
  /** Id interno de la entidad que declara la relación. */
  readonly sourceEntityId: string;
  /** Id interno de la relación. */
  readonly relationId: string;
  /** Cardinalidad vista desde el destino. */
  readonly cardinality: Cardinality;
}

/** Mapeo relacional de una relación (espejo de `RelationMapping`). */
export interface RelationMapping {
  /** Id interno de la relación. */
  readonly relationId: string;
  /** Id interno de la entidad cuya tabla tiene la clave foránea o es dueña de la tabla intermedia. */
  readonly ownerEntityId: string;
  /** Columna de la clave foránea efectiva. */
  readonly joinColumn: string;
  /** Tabla intermedia efectiva, o `null` si no es N‑N. */
  readonly joinTable: string | null;
  /** Columna del otro lado en la tabla intermedia, o `null` si no es N‑N. */
  readonly inverseJoinColumn: string | null;
}

/** Nombres efectivos de una entidad (espejo de `EntityNamesResponse`). */
export interface EntityNames {
  /** Id interno de la entidad. */
  readonly entityId: string;
  /** Tabla efectiva. */
  readonly tableName: string;
  /** Ruta REST efectiva. */
  readonly resourcePath: string;
  /** Secuencia efectiva. */
  readonly sequenceName: string;
  /** Columna efectiva por id interno de atributo. */
  readonly columns: Readonly<Record<string, string>>;
  /** Inversos que llegan a esta entidad. */
  readonly inverses: readonly InverseRelation[];
  /** Rutas de su API; sin el campo, ninguna conocida. */
  readonly routes?: readonly ApiRoute[];
}

/** Nombres efectivos de una superclase (espejo de `SuperclassNamesResponse`). */
export interface SuperclassNames {
  /** Id interno de la superclase. */
  readonly superclassId: string;
  /** Columna efectiva por id interno de atributo. */
  readonly columns: Readonly<Record<string, string>>;
}

/** Respuesta de `POST /api/v1/models/validate` (espejo de `ModelValidationResponse`). */
export interface ModelValidationResult {
  /** `true` si no hay errores; los avisos no cuentan. */
  readonly valid: boolean;
  /** Problemas, en el orden en que se encontraron. */
  readonly issues: readonly ModelIssue[];
  /** Nombres efectivos de cada entidad. */
  readonly entities: readonly EntityNames[];
  /** Nombres efectivos de cada superclase. */
  readonly superclasses: readonly SuperclassNames[];
  /** Mapeo de cada relación cuyo destino existe. */
  readonly relations: readonly RelationMapping[];
  /** Ejemplos de las respuestas de error; sin el campo, ninguno. */
  readonly errorExamples?: readonly ErrorExample[];
}

/** Grupos del catálogo que el modelo agrega solos (espejo de `ModelDependencyGroups`). */
export interface ModelDependencyGroups {
  /** Grupo de persistencia: entra si hay entidades y base de desarrollo. */
  readonly persistenceGroupId: string;
  /** Grupo de validación: entra si algo es obligatorio o tiene restricciones. */
  readonly validationGroupId: string;
}

/** Tabla o clase de un diagrama con su elemento del modelo (espejo de `DiagramNode`). */
export interface DiagramNode {
  /** Identificador en el texto Mermaid, por ejemplo `cliente`. */
  readonly name: string;
  /** Id interno de la entidad, superclase o enum. */
  readonly elementId: string;
}

/** Diagrama en texto Mermaid (espejo de `Diagram`). */
export interface Diagram {
  /** Texto Mermaid, listo para dibujar. */
  readonly source: string;
  /** Tablas o clases, en el orden en que aparecen. */
  readonly nodes: readonly DiagramNode[];
}

/** Respuesta de `POST /api/v1/models/diagrams` (espejo de `ModelDiagrams`). */
export interface ModelDiagrams {
  /** Diagrama entidad‑relación con los tipos del motor, o `null` sin motor. */
  readonly er: Diagram | null;
  /** Diagrama de clases con los tipos Java. */
  readonly classes: Diagram;
}