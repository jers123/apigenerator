import { DatabaseEngine } from "../database/database.models";
import { completeRequest } from "../project/project-form";
import { ProjectRequest } from "../project/project.models";
import { IdentityProviderDefinition, SecurityMechanismDefinition, SecurityRole } from "../security/security.models";
import { DraftCatalogs, sanitizeDraftRequest } from "./draft-sanitizer";

describe('draft-sanitizer', () => {
  const engine = (id: string, embedded = false): DatabaseEngine => ({
    id, label: id, driverGroupId: `${id}-driver`, embedded, defaultPort: embedded ? null : 5432,
    defaultUsername: 'u', jdbcUrlTemplate: '', kind: 'RELATIONAL', supportsSequences: true, exampleUrl: '',
  });
  const mechanism = (id: string, role: SecurityRole, requiresIssuer = false): SecurityMechanismDefinition => ({
    id, name: id, description: '', role, reactiveSupported: true, requiresIssuer, managesUsers: false,
    soapSupported: true, conflictsWith: [], dependencies: [],
  });
  const keycloak: IdentityProviderDefinition = {
    id: 'keycloak', name: 'Keycloak', description: '', hosting: 'SELF_HOSTED', issuerUriTemplate: '{realm}',
    parameters: [{ key: 'realm', label: 'Realm', example: '' }],
    supportsResourceServer: true, supportsLogin: true, documentationUrl: null,
  };

  const catalogs: DraftCatalogs = {
    groupIds: ['spring-web', 'lombok'],
    engines: [engine('postgresql'), engine('h2', true)],
    mechanisms: [
      mechanism('http-basic', 'API_AUTHENTICATION'),
      mechanism('oauth2-resource-server', 'API_AUTHENTICATION', true),
      mechanism('cors', 'ADD_ON'),
    ],
    providers: [keycloak],
  };

  /** Borrador que usa todo lo de los catálogos: dos grupos, dos bases y OAuth2 con Keycloak. */
  const request: ProjectRequest = completeRequest({
    dependencyGroupIds: ['spring-web', 'lombok'],
    database: { engineId: 'postgresql', host: 'localhost', port: 5432 },
    testDatabase: { engineId: 'h2' },
    security: {
      apiAuthenticationId: 'oauth2-resource-server',
      addOnIds: ['cors'],
      issuer: { type: 'PROVIDER', providerId: 'keycloak', values: { realm: 'ventas' } },
    },
  });

  it('si todo existe, el borrador queda igual y no se descarta nada', () => {
    expect(sanitizeDraftRequest(request, catalogs)).toEqual({ request, discarded: [] });
  });

  it('quita los grupos que ya no están en el catálogo', () => {
    const result = sanitizeDraftRequest(request, { ...catalogs, groupIds: ['spring-web'] });

    expect(result.request.dependencyGroupIds).toEqual(['spring-web']);
    expect(result.discarded).toEqual(['Grupo de dependencias «lombok»: ya no está en el catálogo.']);
  });

  it('sin el motor de desarrollo quita las dos bases y explica cada una', () => {
    const result = sanitizeDraftRequest(request, { ...catalogs, engines: [engine('h2', true)] });

    expect(result.request.database).toBeNull();
    expect(result.request.testDatabase).toBeNull();
    expect(result.discarded).toEqual([
      'Base de datos de desarrollo: el motor «postgresql» ya no existe.',
      'Base de datos de pruebas: se quitó porque ya no hay base de desarrollo.',
    ]);
  });

  it('sin el motor de pruebas solo quita la base de pruebas', () => {
    const result = sanitizeDraftRequest(request, { ...catalogs, engines: [engine('postgresql')] });

    expect(result.request.database).not.toBeNull();
    expect(result.request.testDatabase).toBeNull();
    expect(result.discarded).toEqual(['Base de datos de pruebas: el motor «h2» ya no existe.']);
  });

  it('sin la autenticación de la API quita también los complementos y el emisor', () => {
    const result = sanitizeDraftRequest(request, {
      ...catalogs,
      mechanisms: catalogs.mechanisms.filter((m) => m.id !== 'oauth2-resource-server'),
    });

    expect(result.request.security).toEqual({
      apiAuthenticationId: null, browserLoginId: null, addOnIds: [], issuer: null,
    });
    expect(result.discarded).toEqual([
      'Autenticación de la API «oauth2-resource-server»: ya no está en el catálogo de seguridad.',
      'Complementos de seguridad: se quitaron porque ya no hay autenticación de la API.',
    ]);
  });

  it('sin el proveedor quita el emisor y lo avisa', () => {
    const result = sanitizeDraftRequest(request, { ...catalogs, providers: [] });

    expect(result.request.security.issuer).toBeNull();
    expect(result.request.security.apiAuthenticationId).toBe('oauth2-resource-server');
    expect(result.discarded).toEqual(['Proveedor de identidad «keycloak»: ya no existe.']);
  });

  it('quita sin avisar un emisor que ningún método elegido necesita', () => {
    const withBasic = completeRequest({
      ...request,
      security: { ...request.security, apiAuthenticationId: 'http-basic' },
    });

    const result = sanitizeDraftRequest(withBasic, catalogs);

    expect(result.request.security.issuer).toBeNull();
    expect(result.discarded).toEqual([]);
  });
});