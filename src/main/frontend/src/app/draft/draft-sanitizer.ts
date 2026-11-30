import { DatabaseEngine } from "../database/database.models";
import { ProjectRequest } from "../project/project.models";
import { IdentityProviderDefinition, SecurityMechanismDefinition } from "../security/security.models";

/** Catálogos vigentes contra los que se revisa un borrador al abrirlo. */
export interface DraftCatalogs {
  /** Ids de los grupos del catálogo de dependencias. */
  readonly groupIds: readonly string[];
  /** Motores de base de datos registrados. */
  readonly engines: readonly DatabaseEngine[];
  /** Métodos de seguridad del catálogo. */
  readonly mechanisms: readonly SecurityMechanismDefinition[];
  /** Proveedores de identidad del catálogo. */
  readonly providers: readonly IdentityProviderDefinition[];
}

/** Borrador listo para abrir, con lo que se descartó. */
export interface SanitizedDraft {
  /** Petición sin referencias a cosas que ya no existen. */
  readonly request: ProjectRequest;
  /** Explicación de cada cosa descartada, para avisar al usuario. */
  readonly discarded: readonly string[];
}

/**
 * Quita de un borrador lo que ya no existe en los catálogos (grupos,
 * motores, métodos de seguridad y proveedores) y lo que dependía de eso: la
 * base de pruebas sin base de desarrollo, los complementos sin autenticación
 * de la API y el emisor cuando ya ningún método lo necesita.
 * @param request petición completa del borrador
 * @param catalogs catálogos vigentes
 * @returns petición limpia y lista de lo descartado
 */
export function sanitizeDraftRequest(request: ProjectRequest, catalogs: DraftCatalogs): SanitizedDraft {
  const discarded: string[] = [];

  const groups = new Set(catalogs.groupIds);
  const dependencyGroupIds = request.dependencyGroupIds.filter((id) => {
    if (groups.has(id)) {
      return true;
    }
    discarded.push(`Grupo de dependencias «${id}»: ya no está en el catálogo.`);
    return false;
  });

  const engineExists = (engineId: string): boolean => catalogs.engines.some((engine) => engine.id === engineId);
  let database = request.database;
  if (database !== null && !engineExists(database.engineId)) {
    discarded.push(`Base de datos de desarrollo: el motor «${database.engineId}» ya no existe.`);
    database = null;
  }
  let testDatabase = request.testDatabase;
  if (testDatabase !== null && !engineExists(testDatabase.engineId)) {
    discarded.push(`Base de datos de pruebas: el motor «${testDatabase.engineId}» ya no existe.`);
    testDatabase = null;
  } else if (testDatabase !== null && database === null) {
    discarded.push('Base de datos de pruebas: se quitó porque ya no hay base de desarrollo.');
    testDatabase = null;
  }

  const mechanismOf = (id: string): SecurityMechanismDefinition | undefined =>
    catalogs.mechanisms.find((mechanism) => mechanism.id === id);
  const keep = (id: string | null, label: string): string | null => {
    if (id === null || mechanismOf(id)) {
      return id;
    }
    discarded.push(`${label} «${id}»: ya no está en el catálogo de seguridad.`);
    return null;
  };
  const security = request.security;
  const apiAuthenticationId = keep(security.apiAuthenticationId, 'Autenticación de la API');
  const browserLoginId = keep(security.browserLoginId, 'Inicio de sesión');
  let addOnIds = security.addOnIds
    .map((id) => keep(id, 'Complemento de seguridad'))
    .filter((id): id is string => id !== null);
  if (apiAuthenticationId === null && addOnIds.length > 0) {
    discarded.push('Complementos de seguridad: se quitaron porque ya no hay autenticación de la API.');
    addOnIds = [];
  }

  const needsIssuer = [apiAuthenticationId, browserLoginId, ...addOnIds]
    .some((id) => id !== null && mechanismOf(id)?.requiresIssuer === true);
  let issuer = needsIssuer ? security.issuer : null;
  if (issuer?.type === 'PROVIDER' && !catalogs.providers.some((provider) => provider.id === issuer?.providerId)) {
    discarded.push(`Proveedor de identidad «${issuer.providerId}»: ya no existe.`);
    issuer = null;
  }

  return {
    request: {
      ...request,
      dependencyGroupIds,
      database,
      testDatabase,
      security: { apiAuthenticationId, browserLoginId, addOnIds, issuer },
    },
    discarded,
  };
}