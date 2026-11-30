import { HttpClient, HttpParams } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import { Observable } from "rxjs";
import { DomainModel, ModelDependencyGroups, ModelDiagrams, ModelValidationResult, SqlTypeFit } from "./model.models";

/** Cliente HTTP de la API del modelo de dominio. */
@Service()
export class ModelApi {
  /** Ruta base del modelo. */
  private static readonly baseUrl = '/api/v1/models';

  /** Cliente HTTP de Angular. */
  private readonly http = inject(HttpClient);

  /**
   * Parámetro del motor.
   * @param engineId id del motor, o `null`
   * @returns el parámetro, o nada sin motor
   */
  private static engineParams(engineId: string | null): HttpParams | undefined {
    return engineId ? new HttpParams().set('engineId', engineId) : undefined;
  }

  /**
   * Valida el modelo y calcula sus nombres derivados. Tener errores no es un
   * fallo: llegan en `issues` con `valid` en `false`.
   * @param model modelo tal como está en la pantalla
   * @param engineId motor de la base de desarrollo, o `null`; con él también
   *   se revisan los tipos SQL
   * @returns flujo que emite el resultado; si falta un id interno o el motor
   *   no existe, emite un `HttpErrorResponse` con un {@link ProblemDetail}
   */
  validate(model: DomainModel, engineId: string | null = null): Observable<ModelValidationResult> {
    return this.http.post<ModelValidationResult>(`${ModelApi.baseUrl}/validate`, model,
      { params: ModelApi.engineParams(engineId) });
  }

  /**
   * Ajusta los tipos SQL del modelo a un motor: conserva los que tiene y
   * cambia los demás por el predeterminado de su tipo Java.
   * @param model modelo tal como está en la pantalla
   * @param engineId motor nuevo, o `null` para quitar los tipos SQL
   * @returns flujo que emite el modelo ajustado y un aviso por cada cambio
   */
  fit(model: DomainModel, engineId: string | null): Observable<SqlTypeFit> {
    return this.http.post<SqlTypeFit>(`${ModelApi.baseUrl}/fit`, model, { params: ModelApi.engineParams(engineId) });
  }

  /**
   * Dibuja los diagramas del modelo en Mermaid. Con errores dibuja lo que
   * se puede.
   * @param model modelo tal como está en la pantalla
   * @param engineId motor de la base de desarrollo, o `null`; sin él solo
   *   llega el diagrama de clases
   * @returns flujo que emite los diagramas; si el motor no existe, emite un
   *   `HttpErrorResponse` 404 con un {@link ProblemDetail}
   */
  diagrams(model: DomainModel, engineId: string | null): Observable<ModelDiagrams> {
    return this.http.post<ModelDiagrams>(`${ModelApi.baseUrl}/diagrams`, model,
      { params: ModelApi.engineParams(engineId) });
  }

  /**
   * Obtiene los grupos del catálogo que el modelo agrega solos al proyecto.
   * @returns flujo que emite los ids una vez y termina
   */
  dependencyGroups(): Observable<ModelDependencyGroups> {
    return this.http.get<ModelDependencyGroups>(`${ModelApi.baseUrl}/dependency-groups`);
  }
}