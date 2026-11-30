import { DomainModel, ScalarType } from "./model.models";
import { DatabaseEngine, SqlType } from "../database/database.models";
import { compareText, SCALAR_TYPES_ALPHABETICAL, sqlTypeLabel } from "../database/engine-admin/engine-form";

/** Separa el tipo Java y la plantilla en la clave de una opción; no aparece en las plantillas. */
const KEY_SEPARATOR = '\n';

/** Tipo SQL que se puede elegir en el modelo. */
export interface SqlTypeChoice {
  /** Clave única de la opción: tipo Java y plantilla. */
  readonly key: string;
  /** Plantilla del tipo SQL. */
  readonly template: string;
  /** Tipo Java al que sirve. */
  readonly javaType: ScalarType;
  /** Si es el predeterminado de su tipo Java en el motor. */
  readonly defaultType: boolean;
  /** Texto de la opción, por ejemplo `varchar({length}) (predeterminado)`. */
  readonly label: string;
}

/** Tipos SQL de un tipo Java, para un grupo de la lista. */
export interface SqlTypeGroup {
  /** Tipo Java del grupo. */
  readonly javaType: ScalarType;
  /** Nombre del tipo Java, que es el título del grupo. */
  readonly label: string;
  /** Opciones: el predeterminado primero y luego el resto en orden alfabético. */
  readonly choices: readonly SqlTypeChoice[];
}

/**
 * Clave de una opción.
 * @param javaType tipo Java
 * @param template plantilla del tipo SQL
 * @returns clave única
 */
export function sqlTypeKey(javaType: ScalarType, template: string): string {
  return `${javaType}${KEY_SEPARATOR}${template}`;
}

/**
 * Opciones de un tipo Java: el predeterminado primero, el resto en orden alfabético.
 * @param rows filas del motor de un mismo tipo Java
 * @returns opciones listas para la lista
 */
function choicesOf(rows: readonly SqlType[]): SqlTypeChoice[] {
  return [...rows]
    .sort((a, b) => Number(b.defaultType) - Number(a.defaultType) || compareText(a.template, b.template))
    .map((row) => ({
      key: sqlTypeKey(row.javaType, row.template),
      template: row.template,
      javaType: row.javaType,
      defaultType: row.defaultType,
      label: row.defaultType ? `${row.template} (predeterminado)` : row.template,
    }));
}

/**
 * Tipos SQL del motor agrupados por tipo Java, en orden alfabético del tipo Java.
 * @param engine motor de desarrollo, o `null`
 * @param idOnly si solo van las filas que sirven como id, de los tipos que pueden ser id
 * @returns grupos con al menos una opción; ninguno sin motor
 */
export function sqlTypeGroups(engine: DatabaseEngine | null, idOnly = false): readonly SqlTypeGroup[] {
  const rows = (engine?.sqlTypes ?? []).filter((row) => !idOnly || row.idCapable);
  return SCALAR_TYPES_ALPHABETICAL
    .filter((option) => !idOnly || option.idCapable)
    .map((option) => ({
      javaType: option.value,
      label: option.label,
      choices: choicesOf(rows.filter((row) => row.javaType === option.value)),
    }))
    .filter((group) => group.choices.length > 0);
}

/**
 * Busca una opción por su clave.
 * @param groups grupos de la lista
 * @param key clave elegida
 * @returns la opción, o `undefined` si no está
 */
export function findChoice(groups: readonly SqlTypeGroup[], key: string): SqlTypeChoice | undefined {
  for (const group of groups) {
    const choice = group.choices.find((candidate) => candidate.key === key);
    if (choice) {
      return choice;
    }
  }
  return undefined;
}

/**
 * Plantilla que usa una columna: la elegida o, sin ella, la predeterminada del motor.
 * @param engine motor de desarrollo, o `null`
 * @param javaType tipo Java de la columna
 * @param sqlType plantilla elegida, o `null`
 * @returns la plantilla, o `null` si no hay ninguna
 */
function chosenTemplate(engine: DatabaseEngine | null, javaType: ScalarType, sqlType: string | null): string | null {
  if (sqlType !== null) {
    return sqlType;
  }
  return engine?.sqlTypes?.find((row) => row.javaType === javaType && row.defaultType)?.template ?? null;
}

/**
 * Clave de lo que usa una columna, para marcarla en la lista.
 * @param engine motor de desarrollo, o `null`
 * @param javaType tipo Java de la columna
 * @param sqlType plantilla elegida, o `null`
 * @returns la clave, o `null` si no hay tipo SQL
 */
export function chosenKey(engine: DatabaseEngine | null, javaType: ScalarType, sqlType: string | null): string | null {
  const template = chosenTemplate(engine, javaType, sqlType);
  return template === null ? null : sqlTypeKey(javaType, template);
}

/**
 * Texto de lo que usa una columna, para el selector cerrado.
 * @param engine motor de desarrollo, o `null`
 * @param javaType tipo Java de la columna
 * @param sqlType plantilla elegida, o `null`
 * @returns por ejemplo `varchar({length}) - (String)`, o vacío si no hay tipo SQL
 */
export function chosenLabel(engine: DatabaseEngine | null, javaType: ScalarType, sqlType: string | null): string {
  const template = chosenTemplate(engine, javaType, sqlType);
  return template === null ? '' : sqlTypeLabel(template, javaType);
}

/**
 * Indica si el modelo tiene algún tipo SQL elegido; si no, ajustarlo a otro
 * motor no cambia nada.
 * @param model modelo
 * @returns `true` si el id o algún atributo tiene tipo SQL
 */
export function hasExplicitSqlTypes(model: DomainModel): boolean {
  const attributes = [
    ...model.superclasses.flatMap((superclass) => superclass.attributes),
    ...model.entities.flatMap((entity) => entity.attributes),
  ];
  return (model.idSettings.sqlType ?? null) !== null
    || attributes.some((attribute) => (attribute.sqlType ?? null) !== null);
}