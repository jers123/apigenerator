import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { firstValueFrom } from "rxjs";
import { EMPTY_DOMAIN_MODEL } from "../model/model.models";
import { ProjectApi } from './project-api';
import { ApiDependencyGroups, ArchitectureCatalog, ProjectRequest, TestDependencyGroups } from "./project.models";

describe('ProjectApi', () => {
  let api: ProjectApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ProjectApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide el catálogo de arquitecturas con GET /api/v1/architectures', async () => {
    const catalog: ArchitectureCatalog = { styles: [], layouts: [], patterns: [] };
    const result = firstValueFrom(api.architectures());

    const call = http.expectOne('/api/v1/architectures');
    expect(call.request.method).toBe('GET');
    call.flush(catalog);

    expect(await result).toEqual(catalog);
  });

  it('pide el plan con POST /api/v1/projects/plan sin alterar el cuerpo', () => {
    const request: ProjectRequest = {
      metadata: { groupId: 'org.jers', artifactId: 'api', name: 'API', description: '' },
      build: {
        buildTool: 'MAVEN', javaVersion: 25, packaging: 'JAR', reactive: false, serverPort: 8080, container: 'DOCKER',
        apiStyle: 'REST_AND_SOAP',
      },
      architecture: { style: 'LAYERED', layout: 'SINGLE_MODULE', patterns: [] },
      options: {
        javadoc: true, unitTests: true, configFormat: 'YAML', diagrams: ['CLASS'],
        postman: { enabled: false, withEnvironment: true, statusChecks: true },
        testStyle: { features: ['DISPLAY_NAME', 'COVERAGE'] },
      },
      dependencyGroupIds: ['spring-boot'],
      database: null,
      testDatabase: null,
      versions: {},
      security: { apiAuthenticationId: null, browserLoginId: null, addOnIds: [], issuer: null },
      model: EMPTY_DOMAIN_MODEL,
    };

    api.plan(request).subscribe();

    const call = http.expectOne('/api/v1/projects/plan');
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual(request);
    call.flush({});
  });

  it('pide los grupos de contenedores con GET /api/v1/projects/container-groups', async () => {
    const groups = { dockerComposeGroupId: 'docker-compose', testcontainersGroupId: 'testcontainers' };
    const result = firstValueFrom(api.containerGroups());

    http.expectOne({ method: 'GET', url: '/api/v1/projects/container-groups' }).flush(groups);

    expect(await result).toEqual(groups);
  });

  it('pide los grupos de las pruebas con GET /api/v1/projects/test-groups', async () => {
    const groups: TestDependencyGroups = { suiteGroupId: 'junit-platform-suite', coverageGroupId: 'jacoco' };
    const result = firstValueFrom(api.testGroups());

    http.expectOne({ method: 'GET', url: '/api/v1/projects/test-groups' }).flush(groups);

    expect(await result).toEqual(groups);
  });

  it('pide los grupos de la API con GET /api/v1/projects/api-groups', async () => {
    const groups: ApiDependencyGroups = { soapGroupId: 'spring-web-services', openApiGroupId: 'springdoc-openapi' };
    const result = firstValueFrom(api.apiGroups());

    http.expectOne({ method: 'GET', url: '/api/v1/projects/api-groups' }).flush(groups);

    expect(await result).toEqual(groups);
  });
});