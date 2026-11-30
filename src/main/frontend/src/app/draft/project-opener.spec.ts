import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { firstValueFrom } from "rxjs";
import { TestBed } from "@angular/core/testing";
import { defaultGroupIds, NEW_PROJECT_NAME, OpeningCatalogs, openProject, ProjectOpener } from "./project-opener";
import { ProjectDraft } from "./project-draft.models";
import { Catalog, DependencyCategory, DependencyGroup } from "../catalog/catalog.models";
import { DatabaseEngine } from "../database/database.models";
import { DomainModel, SqlTypeFit } from "../model/model.models";
import { ProjectRequest } from "../project/project.models";

describe('project-opener', () => {
  const ID = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';

  /** Grupo de prueba sin dependencias. */
  const group = (id: string, category: DependencyCategory, selectedByDefault = false): DependencyGroup => ({
    id, name: id, category, categoryLabel: category, selectedByDefault, requiresDatabase: false,
    standardDependencies: [], reactiveDependencies: [],
  });

  const catalog: Catalog = {
    groups: [
      group('maven', 'MAVEN', true),
      group('spring-web', 'SPRING', true),
      group('lombok', 'OTHER'),
      group('h2-database', 'DATABASE', true),
    ],
  };
  const h2: DatabaseEngine = {
    id: 'h2', label: 'H2', driverGroupId: 'h2-database', embedded: true, defaultPort: null,
    defaultUsername: 'sa', jdbcUrlTemplate: 'jdbc:h2:mem:{database}',
    kind: 'RELATIONAL', supportsSequences: true, exampleUrl: '',
  };
  const catalogs: OpeningCatalogs = { catalog, engines: [h2], mechanisms: [], providers: [] };

  /** Borrador a medias: le faltan partes y usa un grupo que ya no existe. */
  const draft: ProjectDraft = {
    id: ID,
    name: 'API Ventas',
    createdAt: '2026-11-20T17:00:00Z',
    updatedAt: '2026-11-20T17:00:00Z',
    request: {
      metadata: { artifactId: 'api-ventas' },
      dependencyGroupIds: ['lombok', 'kafka'],
      database: { engineId: 'h2', databaseName: 'ventas' },
    } as unknown as ProjectRequest,
  };

  /** El mismo borrador con un tipo SQL elegido para el id que H2 ya no tiene. */
  const typedDraft: ProjectDraft = {
    ...draft,
    request: {
      ...draft.request,
      model: { idSettings: { type: 'LONG', generation: 'IDENTITY', placement: 'ENTITY', sqlType: 'serial8' } },
    } as unknown as ProjectRequest,
  };

  /**
   * Ajuste que cambia el tipo SQL del id.
   * @param model modelo enviado
   * @returns modelo con `bigint` y el aviso del cambio
   */
  const fitOf = (model: DomainModel): SqlTypeFit => ({
    model: { ...model, idSettings: { ...model.idSettings, sqlType: 'bigint' } },
    changes: [{ severity: 'WARNING', elementId: null, location: 'Id', message: '«serial8» no sirve como id en H2: se cambió por «bigint»' }],
  });

  it('los grupos por defecto son los marcados que se eligen con casilla', () => {
    expect(defaultGroupIds(catalog)).toEqual(['spring-web']);
  });

  it('un proyecto nuevo trae los grupos por defecto ya en el formulario', () => {
    const project = openProject(null, catalogs);

    expect(project.id).toBeNull();
    expect(project.name).toBe(NEW_PROJECT_NAME);
    expect(project.discarded).toEqual([]);
    expect(project.form.controls.dependencies.getRawValue()).toEqual({
      groupIds: ['spring-web'], versions: {}, fromDraft: true,
    });
  });

  it('un borrador se completa, se limpia y llena el formulario', () => {
    const project = openProject(draft, catalogs);
    const database = project.form.controls.databases.controls.database;

    expect(project.id).toBe(ID);
    expect(project.name).toBe('API Ventas');
    expect(project.form.controls.basics.controls.artifactId.value).toBe('api-ventas');
    expect(project.form.controls.dependencies.controls.groupIds.value).toEqual(['lombok']);
    expect(database.enabled).toBe(true);
    expect(database.controls.driverGroupId.value).toBe('h2-database');
    expect(database.controls.host.disabled).toBe(true);
    expect(project.discarded).toEqual(['Grupo de dependencias «kafka»: ya no está en el catálogo.']);
  });

  it('con el modelo ajustado usa sus tipos SQL y avisa cada cambio con lo descartado', () => {
    const sent = openProject(typedDraft, catalogs).form.controls.model;
    const fitted = fitOf({
      idSettings: { type: 'LONG', generation: 'IDENTITY', placement: 'ENTITY', sqlType: 'serial8' },
      audit: { createdAt: false, updatedAt: false },
      superclasses: [],
      entities: [],
    });

    const project = openProject(typedDraft, catalogs, fitted);

    expect(sent.controls.idSettings.controls.sqlType.value).toBe('serial8');
    expect(project.form.controls.model.controls.idSettings.controls.sqlType.value).toBe('bigint');
    expect(project.discarded).toContain('Tipo SQL en Id: «serial8» no sirve como id en H2: se cambió por «bigint».');
  });

  describe('ProjectOpener', () => {
    let http: HttpTestingController;

    beforeEach(() => {
      TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
      http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    /** Responde las cargas de los catálogos. */
    function flushCatalogs(): void {
      http.expectOne('/api/v1/catalog').flush(catalog);
      http.expectOne('/api/v1/databases').flush([h2]);
      http.expectOne('/api/v1/security/mechanisms').flush([]);
      http.expectOne('/api/v1/security/identity-providers').flush([]);
    }

    it('para un proyecto nuevo carga solo los catálogos', async () => {
      const result = firstValueFrom(TestBed.inject(ProjectOpener).open(null));

      flushCatalogs();

      expect((await result).name).toBe(NEW_PROJECT_NAME);
    });

    it('para un borrador sin tipos SQL elegidos también lo carga del servidor y no lo ajusta', async () => {
      const result = firstValueFrom(TestBed.inject(ProjectOpener).open(ID));

      http.expectOne(`/api/v1/projects/${ID}`).flush(draft);
      flushCatalogs();

      expect((await result).name).toBe('API Ventas');
      http.expectNone((request) => request.url === '/api/v1/models/fit');
    });

    it('un borrador con tipos SQL elegidos se ajusta a su motor de desarrollo antes de abrirlo', async () => {
      const result = firstValueFrom(TestBed.inject(ProjectOpener).open(ID));

      http.expectOne(`/api/v1/projects/${ID}`).flush(typedDraft);
      flushCatalogs();
      const call = http.expectOne((request) => request.url === '/api/v1/models/fit');
      expect(call.request.params.get('engineId')).toBe('h2');
      call.flush(fitOf(call.request.body as DomainModel));

      const project = await result;
      expect(project.form.controls.model.controls.idSettings.controls.sqlType.value).toBe('bigint');
      expect(project.discarded).toContain('Tipo SQL en Id: «serial8» no sirve como id en H2: se cambió por «bigint».');
    });
  });
});