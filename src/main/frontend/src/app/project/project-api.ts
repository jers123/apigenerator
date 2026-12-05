import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiDependencyGroups, ArchitectureCatalog, ContainerDependencyGroups, ProjectPlan, ProjectRequest, TestDependencyGroups } from './project.models';

/** Cliente HTTP de las APIs de arquitecturas y del proyecto a generar. */
@Service()
export class ProjectApi {
  /** Cliente HTTP de Angular. */
  private readonly http = inject(HttpClient);

  /**
   * Obtiene los estilos, repartos y patrones con su compatibilidad.
   * @returns flujo que emite el catálogo una vez y termina
   */
  architectures(): Observable<ArchitectureCatalog> {
    return this.http.get<ArchitectureCatalog>('/api/v1/architectures');
  }

  /**
   * Valida el proyecto y calcula su plan sin generarlo.
   * @param request todo lo que eligió el usuario
   * @returns flujo que emite el plan; si la API lo rechaza, emite un
   *   `HttpErrorResponse` con un {@link ProblemDetail}
   */
  plan(request: ProjectRequest): Observable<ProjectPlan> {
    return this.http.post<ProjectPlan>('/api/v1/projects/plan', request);
  }

  /**
   * Obtiene los grupos que Docker o Podman agregan solos al proyecto.
   * @returns flujo que emite los ids de Docker Compose y Testcontainers
   */
  containerGroups(): Observable<ContainerDependencyGroups> {
    return this.http.get<ContainerDependencyGroups>('/api/v1/projects/container-groups');
  }

  /**
   * Obtiene los grupos que agrega solo el estilo de las pruebas.
   * @returns flujo que emite los ids de JUnit Platform Suite y de JaCoCo
   */
  testGroups(): Observable<TestDependencyGroups> {
    return this.http.get<TestDependencyGroups>('/api/v1/projects/test-groups');
  }

  /**
   * Obtiene los grupos que dependen de la forma de exponer las APIs.
   * @returns flujo que emite los ids de Spring Web Services y de SpringDoc OpenAPI
   */
  apiGroups(): Observable<ApiDependencyGroups> {
    return this.http.get<ApiDependencyGroups>('/api/v1/projects/api-groups');
  }
}