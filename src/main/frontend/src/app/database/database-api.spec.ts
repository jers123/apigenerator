import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { firstValueFrom } from "rxjs";
import { ANSI_COLUMN_TYPES } from "./column-types.testing";
import { DatabaseEngine, DatabaseEngineRequest } from './database.models';
import { DatabaseApi } from './database-api';

describe('DatabaseApi', () => {
  let api: DatabaseApi;
  let http: HttpTestingController;

  const request: DatabaseEngineRequest = {
    id: 'mariadb', label: 'MariaDB', embedded: false, defaultPort: 3306, defaultUsername: 'root',
    jdbcUrlTemplate: 'jdbc:mariadb://{host}:{port}/{database}',
    driverGroup: {
      id: 'mariadb-driver', name: 'MariaDB Driver', category: 'DATABASE', selectedByDefault: false, requiresDatabase: false,
      dependencies: [{ name: 'MariaDB JDBC', groupId: 'org.mariadb.jdbc', artifactId: 'mariadb-java-client',
        version: null, kind: 'LIBRARY', mavenScope: 'RUNTIME', gradleScope: 'RUNTIME_ONLY',
        includedByDefault: true, reactive: false }],
    },
    kind: 'RELATIONAL',
    supportsSequences: true,
    sqlTypes: [{ template: 'uuid', javaType: 'UUID', defaultType: true, idCapable: true }],
  };
  const saved: DatabaseEngine = {
    id: 'mariadb', label: 'MariaDB', driverGroupId: 'mariadb-driver', embedded: false, defaultPort: 3306,
    defaultUsername: 'root', jdbcUrlTemplate: 'jdbc:mariadb://{host}:{port}/{database}',
    kind: 'RELATIONAL', supportsSequences: true, columnTypes: { ...ANSI_COLUMN_TYPES, UUID: 'uuid' },
    sqlTypes: request.sqlTypes, exampleUrl: 'jdbc:mariadb://localhost:3306/mi_base',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(DatabaseApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista los motores con GET /api/v1/databases', async () => {
    const result = firstValueFrom(api.list());

    const call = http.expectOne('/api/v1/databases');
    expect(call.request.method).toBe('GET');
    call.flush([saved]);

    expect(await result).toEqual([saved]);
  });

  it('pide los tipos SQL ANSI con GET /api/v1/databases/default-column-types', async () => {
    const result = firstValueFrom(api.defaultColumnTypes());

    const call = http.expectOne('/api/v1/databases/default-column-types');
    expect(call.request.method).toBe('GET');
    call.flush(ANSI_COLUMN_TYPES);

    expect(await result).toEqual(ANSI_COLUMN_TYPES);
  });

  it('crea un motor con POST sin alterar el cuerpo', async () => {
    const result = firstValueFrom(api.create(request));

    const call = http.expectOne('/api/v1/databases');
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual(request);
    call.flush(saved, { status: 201, statusText: 'Created' });

    expect(await result).toEqual(saved);
  });

  it('edita un motor con PUT a la ruta de su id', async () => {
    const result = firstValueFrom(api.update(request));

    const call = http.expectOne('/api/v1/databases/mariadb');
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual(request);
    call.flush(saved);

    expect(await result).toEqual(saved);
  });
});