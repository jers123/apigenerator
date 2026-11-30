import { ColumnTypes } from "./database.models";

/** Tipos SQL ANSI de los 22 tipos de atributo; iguales a los del backend. */
export const ANSI_COLUMN_TYPES: ColumnTypes = {
  STRING: 'varchar({length})',
  TEXT: 'clob',
  INTEGER: 'integer',
  LONG: 'bigint',
  SHORT: 'smallint',
  BYTE: 'smallint',
  BIG_INTEGER: 'numeric(38,0)',
  BIG_DECIMAL: 'numeric({precision},{scale})',
  DOUBLE: 'double precision',
  FLOAT: 'real',
  BOOLEAN: 'boolean',
  LOCAL_DATE: 'date',
  LOCAL_DATE_TIME: 'timestamp',
  LOCAL_TIME: 'time',
  OFFSET_DATE_TIME: 'timestamp with time zone',
  ZONED_DATE_TIME: 'timestamp with time zone',
  OFFSET_TIME: 'time with time zone',
  INSTANT: 'timestamp with time zone',
  YEAR: 'integer',
  DURATION: 'numeric(21,0)',
  UUID: 'char(36)',
  BYTES: 'varbinary({length})',
};