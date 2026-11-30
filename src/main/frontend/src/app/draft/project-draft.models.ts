import { ProjectRequest } from "../project/project.models";

/** Fila de la lista de proyectos guardados (espejo de `ProjectDraftSummaryResponse`). */
export interface ProjectDraftSummary {
  /** Identificador: un UUID. */
  readonly id: string;
  /** Nombre del borrador. */
  readonly name: string;
  /** groupId del proyecto, o `null` si aún no tiene. */
  readonly groupId: string | null;
  /** artifactId del proyecto, o `null` si aún no tiene. */
  readonly artifactId: string | null;
  /** Cantidad de entidades del modelo. */
  readonly entityCount: number;
  /** Último guardado, en ISO‑8601. */
  readonly updatedAt: string;
}

/** Borrador completo (espejo de `ProjectDraftResponse`). */
export interface ProjectDraft {
  /** Identificador: un UUID. */
  readonly id: string;
  /** Nombre del borrador. */
  readonly name: string;
  /** Creación, en ISO‑8601. */
  readonly createdAt: string;
  /** Último guardado, en ISO‑8601. */
  readonly updatedAt: string;
  /** Contenido del asistente; puede tener valores a medias. */
  readonly request: ProjectRequest;
}

/** Cuerpo de `POST /api/v1/projects` y `PUT /api/v1/projects/{id}`. */
export interface ProjectDraftRequest {
  /** Nombre del borrador. */
  readonly name: string;
  /** Contenido del asistente tal como está. */
  readonly request: ProjectRequest;
}