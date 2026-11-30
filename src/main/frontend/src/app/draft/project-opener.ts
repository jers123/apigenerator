import { inject, Service } from '@angular/core';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { SanitizedDraft, sanitizeDraftRequest } from './draft-sanitizer';
import { ProjectDraftApi } from './project-draft-api';
import { ProjectDraft } from './project-draft.models';
import { CatalogApi } from '../catalog/catalog-api';
import { Catalog, DependencyCategory } from '../catalog/catalog.models';
import { DatabaseApi } from '../database/database-api';
import { DatabaseEngine } from '../database/database.models';
import { SqlTypeFit } from '../model/model.models';
import { ModelApi } from '../model/model-api';
import { hasExplicitSqlTypes } from '../model/sql-type-choices';
import { completeRequest, projectForm, ProjectForm } from '../project/project-form';
import { IdentityProviderDefinition, SecurityMechanismDefinition } from '../security/security.models';
import { SecurityApi } from '../security/security-api';

/** Nombre que recibe un proyecto nuevo hasta que el usuario lo cambie. */
export const NEW_PROJECT_NAME = 'Nuevo proyecto';

/** Categorías que no se eligen con casilla en el paso "Dependencias". */
const NOT_CHOOSABLE: ReadonlySet<DependencyCategory> = new Set<DependencyCategory>(['MAVEN', 'GRADLE', 'DATABASE']);

/** Catálogos vigentes que hacen falta para abrir un proyecto. */
export interface OpeningCatalogs {
  /** Catálogo de dependencias. */
  readonly catalog: Catalog;
  /** Motores de base de datos. */
  readonly engines: readonly DatabaseEngine[];
  /** Métodos de seguridad. */
  readonly mechanisms: readonly SecurityMechanismDefinition[];
  /** Proveedores de identidad. */
  readonly providers: readonly IdentityProviderDefinition[];
}

/** Proyecto listo para editar en el asistente. */
export interface OpenedProject {
  /** Id del borrador, o `null` si aún no se guarda. */
  readonly id: string | null;
  /** Nombre del borrador. */
  readonly name: string;
  /** Formulario del asistente, ya lleno. */
  readonly form: ProjectForm;
  /** Lo que se quitó o cambió porque ya no está en los catálogos. */
  readonly discarded: readonly string[];
}

/**
 * Grupos que el catálogo marca por defecto y se eligen con casilla.
 * @param catalog catálogo de dependencias
 * @returns ids en el orden del catálogo
 */
export function defaultGroupIds(catalog: Catalog): readonly string[] {
  return catalog.groups
    .filter((group) => group.selectedByDefault && !NOT_CHOOSABLE.has(group.category))
    .map((group) => group.id);
}

/**
 * Contenido de un borrador completo y limpio de lo que ya no existe.
 * @param draft borrador guardado
 * @param catalogs catálogos vigentes
 * @returns petición limpia y lo descartado
 */
export function draftRequest(draft: ProjectDraft, catalogs: OpeningCatalogs): SanitizedDraft {
  return sanitizeDraftRequest(completeRequest(draft.request), {
    groupIds: catalogs.catalog.groups.map((group) => group.id),
    engines: catalogs.engines,
    mechanisms: catalogs.mechanisms,
    providers: catalogs.providers,
  });
}

/**
 * Arma el proyecto que se edita. Uno nuevo arranca con los grupos por
 * defecto ya en el formulario; un borrador se completa, se limpia de lo que
 * ya no existe y llena el formulario. Si llega el modelo ajustado al motor
 * de desarrollo, se usa ese y sus cambios se avisan con lo descartado.
 * @param draft borrador guardado, o `null` para un proyecto nuevo
 * @param catalogs catálogos vigentes
 * @param fitted modelo del borrador ajustado a su motor de desarrollo, o `null`
 * @returns proyecto listo para el asistente
 */
export function openProject(
  draft: ProjectDraft | null,
  catalogs: OpeningCatalogs,
  fitted: SqlTypeFit | null = null,
): OpenedProject {
  if (draft === null) {
    const form = projectForm();
    form.controls.dependencies.patchValue({ groupIds: defaultGroupIds(catalogs.catalog), fromDraft: true });
    return { id: null, name: NEW_PROJECT_NAME, form, discarded: [] };
  }
  const sanitized = draftRequest(draft, catalogs);
  const request = fitted ? { ...sanitized.request, model: fitted.model } : sanitized.request;
  const discarded = [
    ...sanitized.discarded,
    ...(fitted?.changes ?? []).map((change) => `Tipo SQL en ${change.location}: ${change.message}.`),
  ];
  return { id: draft.id, name: draft.name, form: projectForm(request, catalogs.engines), discarded };
}

/** Carga lo necesario para abrir un proyecto en el asistente. */
@Service()
export class ProjectOpener {
  /** Cliente de la API de borradores. */
  private readonly drafts = inject(ProjectDraftApi);

  /** Cliente de la API del catálogo. */
  private readonly catalogApi = inject(CatalogApi);

  /** Cliente de la API de motores. */
  private readonly databaseApi = inject(DatabaseApi);

  /** Cliente de la API de seguridad. */
  private readonly securityApi = inject(SecurityApi);

  /** Cliente de la API del modelo, para ajustar los tipos SQL del borrador. */
  private readonly modelApi = inject(ModelApi);

  /**
   * Carga el borrador, si hay, y los catálogos, y arma el proyecto. Si el
   * modelo del borrador tiene tipos SQL elegidos, primero los ajusta a su
   * motor de desarrollo, que pudo cambiar desde que se guardó.
   * @param id id del borrador, o `null` para un proyecto nuevo
   * @returns flujo que emite el proyecto; si el borrador no existe, emite el
   *   `HttpErrorResponse` 404
   */
  open(id: string | null): Observable<OpenedProject> {
    return forkJoin({
      draft: id === null ? of(null) : this.drafts.get(id),
      catalog: this.catalogApi.getCatalog(),
      engines: this.databaseApi.list(),
      mechanisms: this.securityApi.mechanisms(),
      providers: this.securityApi.providers(),
    }).pipe(
      switchMap(({ draft, ...catalogs }) => {
        if (draft === null) {
          return of(openProject(null, catalogs));
        }
        const { request } = draftRequest(draft, catalogs);
        if (!hasExplicitSqlTypes(request.model)) {
          return of(openProject(draft, catalogs));
        }
        return this.modelApi.fit(request.model, request.database?.engineId ?? null)
          .pipe(map((fitted) => openProject(draft, catalogs, fitted)));
      }),
    );
  }
}