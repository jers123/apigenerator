import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ProjectDraft, ProjectDraftRequest, ProjectDraftSummary } from './project-draft.models';

/** Cliente HTTP de la API de proyectos guardados. */
@Service()
export class ProjectDraftApi {
  /** Ruta base de los borradores. */
  private static readonly baseUrl = '/api/v1/projects';

  /** Cliente HTTP de Angular. */
  private readonly http = inject(HttpClient);

  /**
   * Lista los proyectos guardados.
   * @returns flujo que emite las filas, del más reciente al más antiguo
   */
  list(): Observable<readonly ProjectDraftSummary[]> {
    return this.http.get<readonly ProjectDraftSummary[]>(ProjectDraftApi.baseUrl);
  }

  /**
   * Abre un proyecto guardado.
   * @param id identificador
   * @returns flujo que emite el borrador; si no existe, emite un
   *   `HttpErrorResponse` 404 con un {@link ProblemDetail}
   */
  get(id: string): Observable<ProjectDraft> {
    return this.http.get<ProjectDraft>(ProjectDraftApi.urlOf(id));
  }

  /**
   * Guarda un proyecto nuevo.
   * @param draft nombre y contenido
   * @returns flujo que emite el borrador creado, con su id
   */
  create(draft: ProjectDraftRequest): Observable<ProjectDraft> {
    return this.http.post<ProjectDraft>(ProjectDraftApi.baseUrl, draft);
  }

  /**
   * Guarda encima de un proyecto existente.
   * @param id identificador
   * @param draft nombre y contenido nuevos
   * @returns flujo que emite el borrador guardado
   */
  update(id: string, draft: ProjectDraftRequest): Observable<ProjectDraft> {
    return this.http.put<ProjectDraft>(ProjectDraftApi.urlOf(id), draft);
  }

  /**
   * Duplica un proyecto guardado.
   * @param id identificador del proyecto a copiar
   * @returns flujo que emite la copia
   */
  duplicate(id: string): Observable<ProjectDraft> {
    return this.http.post<ProjectDraft>(`${ProjectDraftApi.urlOf(id)}/duplicate`, null);
  }

  /**
   * Borra un proyecto guardado.
   * @param id identificador
   * @returns flujo que termina sin valor al borrarlo
   */
  remove(id: string): Observable<void> {
    return this.http.delete<void>(ProjectDraftApi.urlOf(id));
  }

  /**
   * Ruta de un borrador.
   * @param id identificador
   * @returns la ruta con el id codificado
   */
  private static urlOf(id: string): string {
    return `${ProjectDraftApi.baseUrl}/${encodeURIComponent(id)}`;
  }
}