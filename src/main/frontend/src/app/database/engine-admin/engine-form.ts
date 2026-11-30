import { FormArray, FormControl, FormGroup, ValidatorFn, Validators } from "@angular/forms";
import { ColumnTypes, DatabaseEngine, DatabaseEngineRequest, DatabaseKind, SqlType } from "../database.models";
import { groupForm, GroupForm, notBlank, SLUG_PATTERN, toGroupDefinition } from "../../catalog/group-editor/group-form";
import { GroupDefinition } from "../../catalog/catalog.models";
import { SCALAR_TYPES, ScalarType, ScalarTypeOption } from "../../model/model.models";

/** Mayor número de puerto TCP válido. */
const MAX_PORT = 65_535;

/** Longitud de ejemplo de un texto sin longitud máxima; igual que en el backend. */
const EXAMPLE_LENGTH = 255;

/** Precisión de ejemplo de un decimal; igual que en el backend. */
const EXAMPLE_PRECISION = 38;

/** Escala de ejemplo de un decimal; igual que en el backend. */
const EXAMPLE_SCALE = 2;

/** Marcador de una plantilla de tipo SQL, con lo que va entre llaves. */
const PLACEHOLDER = /\{([^{}]*)\}/g;

/** Marcadores admitidos en un tipo SQL, sin llaves. */
const ALLOWED_PLACEHOLDERS: ReadonlySet<string> = new Set(['length', 'precision', 'scale']);

/** Coordenadas sin versión, con espacios alrededor permitidos; igual que en el backend. */
const COORDINATES_PATTERN = /^\s*[^:\s]+:[^:\s]+\s*$/;

/** Formulario de una fila de tipo SQL. */
export type SqlTypeRowForm = FormGroup<{
  /** Plantilla del tipo SQL. */
  template: FormControl<string>;
  /** Tipo Java; `null` mientras no se elige. */
  javaType: FormControl<ScalarType | null>;
  /** Si es el predeterminado de su tipo Java. */
  defaultType: FormControl<boolean>;
  /** Si sirve como id; deshabilitado si el tipo Java no admite id. */
  idCapable: FormControl<boolean>;
}>;

/** Tabla de tipos SQL de un motor. */
export type SqlTypesForm = FormArray<SqlTypeRowForm>;

/** Formulario de un motor con su grupo de driver. */
export type EngineForm = FormGroup<{
  /** Identificador estable, con formato slug. */
  id: FormControl<string>;
  /** Nombre legible. */
  label: FormControl<string>;
  /** Tipo de base. */
  kind: FormControl<DatabaseKind>;
  /** Si tiene secuencias. */
  supportsSequences: FormControl<boolean>;
  /** Si corre dentro de la aplicación, sin servidor. */
  embedded: FormControl<boolean>;
  /** Puerto por defecto; obligatorio si no es embebida. */
  defaultPort: FormControl<number | null>;
  /** Usuario por defecto. */
  defaultUsername: FormControl<string>;
  /** Plantilla de la URL JDBC. */
  jdbcUrlTemplate: FormControl<string>;
  /** Módulo de Testcontainers como `groupId:artifactId`; vacío si no tiene. */
  testcontainersModule: FormControl<string>;
  /** Tipos SQL del motor. */
  sqlTypes: SqlTypesForm;
  /** Grupo de base de datos con el driver. */
  driverGroup: GroupForm;
}>;

/** Lo que decide el orden de una fila: su plantilla y su tipo Java. */
interface SortKey {
  /** Plantilla escrita. */
  readonly template: string;
  /** Tipo Java, o `null` si aún no se elige. */
  readonly javaType: ScalarType | null;
}

/**
 * Compara dos textos como el archivo del backend: sin distinguir
 * mayúsculas, carácter por carácter; si empatan, decide el texto exacto.
 * @param a primer texto
 * @param b segundo texto
 * @returns negativo si `a` va antes, positivo si va después, 0 si son iguales
 */
export function compareText(a: string, b: string): number {
  const lowerA = a.toLowerCase();
  const lowerB = b.toLowerCase();
  if (lowerA !== lowerB) {
    return lowerA < lowerB ? -1 : 1;
  }
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

/** Tipos Java en orden alfabético de su nombre, para los selectores. */
export const SCALAR_TYPES_ALPHABETICAL: readonly ScalarTypeOption[] =
  [...SCALAR_TYPES].sort((a, b) => compareText(a.label, b.label));

/**
 * Posición de un tipo Java en el orden del backend.
 * @param type tipo Java, o `null`
 * @returns su posición; `null` va al final
 */
function javaTypeOrder(type: ScalarType | null): number {
  const index = SCALAR_TYPES.findIndex((option) => option.value === type);
  return index < 0 ? SCALAR_TYPES.length : index;
}

/**
 * Orden de las filas, igual al del archivo del backend: alfabético por
 * plantilla y, si empatan, por tipo Java. Las filas sin plantilla van al
 * final, en el orden en que se agregaron.
 * @param a primera fila
 * @param b segunda fila
 * @returns negativo si `a` va antes, positivo si va después
 */
function compareSqlTypes(a: SortKey, b: SortKey): number {
  const templateA = a.template.trim();
  const templateB = b.template.trim();
  if ((templateA === '') !== (templateB === '')) {
    return templateA === '' ? 1 : -1;
  }
  return compareText(templateA, templateB) || javaTypeOrder(a.javaType) - javaTypeOrder(b.javaType);
}

/**
 * Exige el puerto cuando el motor tiene servidor.
 * @param control formulario del motor
 * @returns `{ portRequired: true }` si no es embebida y no tiene puerto
 */
const portWhenServer: ValidatorFn = (control) => {
  const { embedded, defaultPort } = (control as EngineForm).getRawValue();
  return !embedded && defaultPort === null ? { portRequired: true } : null;
};

/**
 * Admite solo los marcadores `{length}`, `{precision}` y `{scale}`; igual que
 * `ColumnTypeTemplates` del backend.
 * @param control campo de un tipo SQL
 * @returns `{ placeholder: '{x}' }` con el primer marcador desconocido, o `null`
 */
export const columnTypeTemplate: ValidatorFn = (control) => {
  const value = typeof control.value === 'string' ? control.value : '';
  for (const match of value.matchAll(PLACEHOLDER)) {
    if (!ALLOWED_PLACEHOLDERS.has(match[1])) {
      return { placeholder: match[0] };
    }
  }
  return null;
};

/**
 * Reglas de la tabla, iguales a las del backend: ninguna fila repetida y
 * exactamente un predeterminado por tipo Java con filas.
 * @param control tabla de tipos SQL
 * @returns `{ duplicate }`, `{ missingDefault }` o `{ multipleDefaults }` con
 *   el texto a mostrar, o `null`
 */
export const sqlTypeRules: ValidatorFn = (control) => {
  const rows = (control as SqlTypesForm).getRawValue();
  const seen = new Set<string>();
  for (const row of rows) {
    const template = row.template.trim();
    if (row.javaType === null || template === '') {
      continue;
    }
    const key = `${row.javaType}\u0000${template}`;
    if (seen.has(key)) {
      return { duplicate: sqlTypeLabel(template, row.javaType) };
    }
    seen.add(key);
  }
  for (const type of new Set(rows.flatMap((row) => (row.javaType === null ? [] : [row.javaType])))) {
    const defaults = rows.filter((row) => row.javaType === type && row.defaultType).length;
    if (defaults === 0) {
      return { missingDefault: javaTypeLabel(type) };
    }
    if (defaults > 1) {
      return { multipleDefaults: javaTypeLabel(type) };
    }
  }
  return null;
};

/**
 * Indica si un tipo Java puede ser id.
 * @param type tipo Java
 * @returns `true` para String, Integer, Long, Short y UUID
 */
export function isIdCapable(type: ScalarType): boolean {
  return SCALAR_TYPES.find((option) => option.value === type)?.idCapable ?? false;
}

/**
 * Nombre legible de un tipo Java.
 * @param type tipo Java
 * @returns por ejemplo `String` o `String (texto largo)`
 */
export function javaTypeLabel(type: ScalarType): string {
  return SCALAR_TYPES.find((option) => option.value === type)?.label ?? type;
}

/**
 * Texto de un tipo SQL con su tipo Java, como se muestra en las listas.
 * @param template plantilla
 * @param javaType tipo Java
 * @returns por ejemplo `varchar({length}) - (String)`
 */
export function sqlTypeLabel(template: string, javaType: ScalarType): string {
  return `${template} - (${javaTypeLabel(javaType)})`;
}

/**
 * Tipo SQL de ejemplo, con los mismos valores por defecto que usa el backend
 * cuando el atributo no tiene longitud ni dígitos.
 * @param template plantilla del tipo
 * @returns por ejemplo `varchar(255)` o `numeric(38,2)`
 */
export function columnTypeExample(template: string): string {
  return template
    .trim()
    .replaceAll('{length}', String(EXAMPLE_LENGTH))
    .replaceAll('{precision}', String(EXAMPLE_PRECISION))
    .replaceAll('{scale}', String(EXAMPLE_SCALE));
}

/**
 * Filas predeterminadas a partir de un tipo SQL por tipo Java, como los
 * tipos ANSI o un motor guardado antes de las listas.
 * @param types plantilla por tipo Java; los que falten no tienen fila
 * @returns una fila predeterminada por tipo, en el orden de los tipos;
 *   sirve como id si el tipo Java lo admite
 */
export function sqlTypesFromColumnTypes(types: Partial<ColumnTypes>): SqlType[] {
  return SCALAR_TYPES.flatMap((option) => {
    const template = types[option.value];
    return template === undefined
      ? []
      : [{ template, javaType: option.value, defaultType: true, idCapable: option.idCapable }];
  });
}

/**
 * Crea el formulario de una fila.
 * @param row fila existente; sin ella, una vacía
 * @returns formulario; "sirve como id" queda deshabilitado si el tipo Java no lo admite
 */
export function sqlTypeRowForm(row?: Partial<SqlType>): SqlTypeRowForm {
  const javaType = row?.javaType ?? null;
  const allowed = javaType !== null && isIdCapable(javaType);
  return new FormGroup({
    template: new FormControl(row?.template ?? '', { nonNullable: true, validators: [notBlank, columnTypeTemplate] }),
    javaType: new FormControl<ScalarType | null>(javaType, { validators: Validators.required }),
    defaultType: new FormControl(row?.defaultType ?? false, { nonNullable: true }),
    idCapable: new FormControl(
      { value: allowed && (row?.idCapable ?? false), disabled: !allowed },
      { nonNullable: true },
    ),
  });
}

/**
 * Crea la tabla de tipos SQL.
 * @param types filas iniciales
 * @returns tabla en orden alfabético, con las reglas del backend
 */
export function sqlTypesForm(types: readonly SqlType[]): SqlTypesForm {
  return new FormArray([...types].sort(compareSqlTypes).map((type) => sqlTypeRowForm(type)),
    { validators: sqlTypeRules });
}

/**
 * Pone las filas en orden alfabético por plantilla, como en el archivo del
 * backend; las filas sin plantilla quedan al final. Si ya están en orden,
 * no hace nada.
 * @param rows tabla de tipos SQL
 */
export function sortSqlTypes(rows: SqlTypesForm): void {
  const sorted = [...rows.controls].sort((a, b) => compareSqlTypes(a.getRawValue(), b.getRawValue()));
  if (sorted.every((row, index) => row === rows.at(index))) {
    return;
  }
  rows.clear({ emitEvent: false });
  sorted.forEach((row) => rows.push(row, { emitEvent: false }));
  rows.updateValueAndValidity();
}

/**
 * Deja un predeterminado en cada tipo Java con filas: si no hay, el primero;
 * si hay varios, se queda el primero. Las filas sin tipo Java no lo son.
 * @param rows tabla de tipos SQL
 */
function normalizeDefaults(rows: SqlTypesForm): void {
  const groups = new Map<ScalarType, SqlTypeRowForm[]>();
  for (const row of rows.controls) {
    const javaType = row.controls.javaType.value;
    if (javaType === null) {
      if (row.controls.defaultType.value) {
        row.controls.defaultType.setValue(false);
      }
      continue;
    }
    groups.set(javaType, [...(groups.get(javaType) ?? []), row]);
  }
  for (const group of groups.values()) {
    const defaults = group.filter((row) => row.controls.defaultType.value);
    if (defaults.length === 0) {
      group[0].controls.defaultType.setValue(true);
    } else {
      defaults.slice(1).forEach((row) => row.controls.defaultType.setValue(false));
    }
  }
}

/**
 * Agrega una fila en su lugar alfabético; una vacía queda al final. Si su
 * tipo Java no tenía filas, pasa a ser el predeterminado.
 * @param rows tabla de tipos SQL
 * @param row fila; sin ella, una vacía
 * @returns formulario de la fila agregada
 */
export function addSqlType(rows: SqlTypesForm, row?: Partial<SqlType>): SqlTypeRowForm {
  const form = sqlTypeRowForm(row);
  rows.push(form);
  normalizeDefaults(rows);
  sortSqlTypes(rows);
  return form;
}

/**
 * Borra una fila. Si era el predeterminado, la siguiente de su tipo Java pasa a serlo.
 * @param rows tabla de tipos SQL
 * @param index posición de la fila
 */
export function removeSqlType(rows: SqlTypesForm, index: number): void {
  rows.removeAt(index);
  normalizeDefaults(rows);
}

/**
 * Marca una fila como la predeterminada de su tipo Java y desmarca las demás de ese tipo.
 * @param rows tabla de tipos SQL
 * @param index posición de la fila
 */
export function setDefaultSqlType(rows: SqlTypesForm, index: number): void {
  const javaType = rows.at(index).controls.javaType.value;
  if (javaType === null) {
    return;
  }
  rows.controls.forEach((row, i) => {
    if (row.controls.javaType.value === javaType) {
      row.controls.defaultType.setValue(i === index);
    }
  });
}

/**
 * Ajusta la tabla después de cambiar el tipo Java de una fila: habilita o
 * quita "sirve como id", reacomoda los predeterminados del tipo anterior y
 * del nuevo, y deja la tabla en orden.
 * @param rows tabla de tipos SQL
 * @param index posición de la fila que cambió
 */
export function applyJavaType(rows: SqlTypesForm, index: number): void {
  const row = rows.at(index);
  const javaType = row.controls.javaType.value;
  const id = row.controls.idCapable;
  if (javaType !== null && isIdCapable(javaType)) {
    if (id.disabled) {
      id.enable();
      id.setValue(true);
    }
  } else {
    id.setValue(false);
    id.disable();
  }
  row.controls.defaultType.setValue(false);
  normalizeDefaults(rows);
  sortSqlTypes(rows);
}

/**
 * Reemplaza todas las filas.
 * @param rows tabla de tipos SQL
 * @param types filas nuevas; quedan en orden alfabético
 */
export function replaceSqlTypes(rows: SqlTypesForm, types: readonly SqlType[]): void {
  rows.clear();
  [...types].sort(compareSqlTypes).forEach((type) => rows.push(sqlTypeRowForm(type)));
}

/**
 * Tipos Java que no tienen ninguna fila: el modelo no podrá usarlos con este motor.
 * @param rows tabla de tipos SQL
 * @returns tipos en el orden del backend
 */
export function javaTypesWithoutRows(rows: SqlTypesForm): readonly ScalarTypeOption[] {
  const present = new Set(rows.getRawValue().map((row) => row.javaType));
  return SCALAR_TYPES.filter((option) => !present.has(option.value));
}

/**
 * Filas iniciales de un motor.
 * @param engine motor existente, o nada para uno nuevo
 * @returns su lista; uno guardado antes de las listas usa sus tipos como
 *   predeterminados; uno nuevo arranca sin filas
 */
function initialSqlTypes(engine?: DatabaseEngine): readonly SqlType[] {
  if (engine?.sqlTypes) {
    return engine.sqlTypes;
  }
  return engine?.columnTypes ? sqlTypesFromColumnTypes(engine.columnTypes) : [];
}

/**
 * Crea el formulario de un motor.
 * @param engine motor existente; sin él, uno nuevo relacional, con servidor,
 *   sin secuencias y sin tipos SQL
 * @param driverGroup grupo de driver del motor existente; sin él, uno nuevo
 * @returns formulario con las reglas del motor y de su grupo
 */
export function engineForm(engine?: DatabaseEngine, driverGroup?: GroupDefinition): EngineForm {
  return new FormGroup(
    {
      id: new FormControl(engine?.id ?? '', {
        nonNullable: true,
        validators: [notBlank, Validators.pattern(SLUG_PATTERN)],
      }),
      label: new FormControl(engine?.label ?? '', { nonNullable: true, validators: notBlank }),
      kind: new FormControl<DatabaseKind>(engine?.kind ?? 'RELATIONAL', { nonNullable: true }),
      supportsSequences: new FormControl(engine?.supportsSequences ?? false, { nonNullable: true }),
      embedded: new FormControl(engine?.embedded ?? false, { nonNullable: true }),
      defaultPort: new FormControl<number | null>(engine?.defaultPort ?? null, {
        validators: [Validators.min(1), Validators.max(MAX_PORT)],
      }),
      defaultUsername: new FormControl(engine?.defaultUsername ?? '', { nonNullable: true, validators: notBlank }),
      jdbcUrlTemplate: new FormControl(engine?.jdbcUrlTemplate ?? '', { nonNullable: true, validators: notBlank }),
      testcontainersModule: new FormControl(engine?.testcontainersModule ?? '', {
        nonNullable: true,
        validators: Validators.pattern(COORDINATES_PATTERN),
      }),
      sqlTypes: sqlTypesForm(initialSqlTypes(engine)),
      driverGroup: groupForm('DATABASE', driverGroup),
    },
    { validators: portWhenServer },
  );
}

/**
 * Convierte el formulario en el cuerpo que espera la API. Si el motor es
 * embebido, el puerto y el módulo de Testcontainers se envían como `null`;
 * si no, el módulo va recortado y vacío lo quita.
 * @param form formulario del motor, válido
 * @returns petición lista para `POST` o `PUT`, con la tabla de tipos SQL recortada
 */
export function toEngineRequest(form: EngineForm): DatabaseEngineRequest {
  const value = form.getRawValue();
  const sqlTypes: SqlType[] = value.sqlTypes.flatMap((row) =>
    row.javaType === null
      ? []
      : [{ template: row.template.trim(), javaType: row.javaType, defaultType: row.defaultType, idCapable: row.idCapable }],
  );
  return {
    id: value.id.trim(),
    label: value.label.trim(),
    embedded: value.embedded,
    defaultPort: value.embedded ? null : value.defaultPort,
    defaultUsername: value.defaultUsername.trim(),
    jdbcUrlTemplate: value.jdbcUrlTemplate.trim(),
    driverGroup: toGroupDefinition(form.controls.driverGroup),
    kind: value.kind,
    supportsSequences: value.supportsSequences,
    sqlTypes,
    testcontainersModule: value.embedded ? null : value.testcontainersModule.trim(),
  };
}