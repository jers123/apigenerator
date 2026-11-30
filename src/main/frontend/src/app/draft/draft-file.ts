import { ProjectRequest } from "../project/project.models";

/** Versión del formato de archivo que escribe y entiende esta aplicación. */
export const DRAFT_SCHEMA_VERSION = 1;

/** Extensión de los archivos exportados. */
export const DRAFT_FILE_EXTENSION = '.apigen.json';

/** Contenido de un archivo exportado. */
export interface DraftFile {
  /** Versión del formato. */
  readonly schemaVersion: number;
  /** Nombre del borrador. */
  readonly name: string;
  /** Momento de la exportación, en ISO‑8601. */
  readonly exportedAt: string;
  /** Contenido del asistente. */
  readonly request: ProjectRequest;
}

/** Borrador leído de un archivo, listo para crearlo en el servidor. */
export interface ImportedDraft {
  /** Nombre del borrador. */
  readonly name: string;
  /** Contenido del asistente; puede venir incompleto. */
  readonly request: ProjectRequest;
}

/** Archivo que no se puede importar; el mensaje explica por qué. */
export class DraftFileError extends Error {
  /**
   * Crea el error.
   * @param message explicación para el usuario
   */
  constructor(message: string) {
    super(message);
    this.name = 'DraftFileError';
  }
}

/**
 * Arma el JSON de un archivo exportado, indentado para leerlo a mano.
 * @param name nombre del borrador
 * @param request contenido del asistente
 * @param now momento de la exportación
 * @returns texto del archivo
 */
export function toDraftFileJson(name: string, request: ProjectRequest, now: Date = new Date()): string {
  const file: DraftFile = {
    schemaVersion: DRAFT_SCHEMA_VERSION,
    name,
    exportedAt: now.toISOString(),
    request,
  };
  return JSON.stringify(file, null, 2);
}

/**
 * Nombre del archivo exportado: el nombre del borrador en minúsculas, sin
 * tildes y con guiones.
 * @param name nombre del borrador
 * @returns por ejemplo `api-clientes.apigen.json`
 */
export function draftFileName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'proyecto'}${DRAFT_FILE_EXTENSION}`;
}

/**
 * Indica si un valor es un objeto JSON (no lista ni `null`).
 * @param value valor leído
 * @returns `true` si es un objeto
 */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Lee un archivo para importarlo. Acepta los archivos exportados y los que
 * el servidor guarda en la carpeta `projects`, que tienen los mismos campos.
 * @param text contenido del archivo
 * @returns nombre y contenido del borrador
 * @throws {DraftFileError} si no es JSON, es de una versión más nueva o le
 *   falta el nombre o el contenido
 */
export function parseDraftFile(text: string): ImportedDraft {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new DraftFileError('El archivo no es un JSON válido.');
  }
  if (!isObject(data)) {
    throw new DraftFileError('El archivo no tiene el formato de un proyecto exportado.');
  }
  const version = data['schemaVersion'];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new DraftFileError('El archivo no indica la versión de su formato (schemaVersion).');
  }
  if (version > DRAFT_SCHEMA_VERSION) {
    throw new DraftFileError(
      `El archivo se exportó con una versión más nueva del generador (formato ${version}); `
        + 'actualice la aplicación para importarlo.',
    );
  }
  const name = data['name'];
  if (typeof name !== 'string' || name.trim() === '') {
    throw new DraftFileError('El archivo no tiene el nombre del proyecto.');
  }
  const request = data['request'];
  if (!isObject(request)) {
    throw new DraftFileError('El archivo no tiene el contenido del proyecto (request).');
  }
  return { name: name.trim(), request: request as unknown as ProjectRequest };
}