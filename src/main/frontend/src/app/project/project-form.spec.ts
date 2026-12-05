import { DatabaseEngine } from '../database/database.models';
import { addAttribute, addCustomHandler, addEntity, addEnum, addEnumValue, addRelation, NO_CONSTRAINTS } from '../model/model-form';
import { Attribute, DEFAULT_ENTITY_API, DEFAULT_ERROR_RESPONSE, DomainModel, EMPTY_DOMAIN_MODEL, Entity, ModelDependencyGroups } from '../model/model.models';
import { IdentityProviderDefinition } from '../security/security.models';
import { applyEngine, applyProvider, basePackageOf, chooseIssuerType, codeStyleContext, completeRequest, containerDependencies, contextOf, DEFAULT_ARCHITECTURE_STYLE, enginesWithoutSequences, jdbcUrlPreview, modelDependencyGroupIds, NO_CONTAINER_DEPENDENCIES, projectForm, setConnectionEnabled, setIssuerEnabled, testStyleContext, toArchitectureRequest, toBuildRequest, toConnectionRequest, toMetadataRequest, toPlanRequest, toProjectRequest, toSecurityRequest } from './project-form';
import { ContainerDependencyGroups, JavaFeature, ProjectRequest, TestFeature } from './project.models';

describe('project-form', () => {
  /** Lo que sirve en Java 25 sin WebFlux, sin contenedores y con Javadoc: todo menos la JVM optimizada. */
  const JAVA_25_FEATURES: readonly JavaFeature[] = [
    'SEALED_EXCEPTIONS', 'TEXT_BLOCKS', 'LOCAL_VAR', 'SWITCH_PATTERNS', 'VIRTUAL_THREADS', 'MARKDOWN_JAVADOC',
  ];

  /** Lo que sirve en Java 17. */
  const JAVA_17_FEATURES: readonly JavaFeature[] = ['SEALED_EXCEPTIONS', 'TEXT_BLOCKS', 'LOCAL_VAR'];

  /** Opciones de las pruebas recomendadas en un proyecto nuevo. */
  const RECOMMENDED_TESTS: readonly TestFeature[] = ['DISPLAY_NAME', 'NESTED', 'PARAMETERIZED', 'ARGUMENT_CAPTOR'];

  it('empieza con valores válidos y su paquete base', () => {
    const form = projectForm();

    expect(form.valid).toBe(true);
    expect(basePackageOf(form.controls.basics)).toBe('com.example.demo');
    expect(form.controls.dependencies.controls.fromDraft.value).toBe(false);
  });

  it('un proyecto nuevo empieza en Package-by-feature, el estilo recomendado', () => {
    expect(DEFAULT_ARCHITECTURE_STYLE).toBe('PACKAGE_BY_FEATURE');
    expect(projectForm().controls.architecture.controls.style.value).toBe('PACKAGE_BY_FEATURE');
  });

  it('un proyecto nuevo usa records y marca todo el estilo del código que permite su versión', () => {
    const form = projectForm();

    expect(codeStyleContext(form)).toEqual({ javaVersion: 25, reactive: false, container: 'NONE', javadoc: true });
    expect(form.controls.options.controls.codeStyle.getRawValue()).toEqual({
      dataClasses: 'RECORD', features: JAVA_25_FEATURES,
    });
  });

  it('el paquete base quita los guiones del artifactId, como el backend', () => {
    const form = projectForm();
    form.controls.basics.patchValue({ groupId: 'org.jers', artifactId: 'api-clientes' });

    expect(basePackageOf(form.controls.basics)).toBe('org.jers.apiclientes');
  });

  it('sin groupId o artifactId válidos no hay paquete base', () => {
    const form = projectForm();
    form.controls.basics.controls.groupId.setValue('Org.Jers');

    expect(form.controls.basics.controls.groupId.hasError('pattern')).toBe(true);
    expect(basePackageOf(form.controls.basics)).toBeNull();
  });

  it('el artifactId usa el mismo formato que los ids del catálogo', () => {
    const artifactId = projectForm().controls.basics.controls.artifactId;

    artifactId.setValue('API Clientes');
    expect(artifactId.valid).toBe(false);

    artifactId.setValue('api-clientes');
    expect(artifactId.valid).toBe(true);
  });

  it('el puerto es obligatorio y debe estar entre 1 y 65535', () => {
    const port = projectForm().controls.basics.controls.serverPort;

    port.setValue(null);
    expect(port.hasError('required')).toBe(true);

    port.setValue(70_000);
    expect(port.hasError('max')).toBe(true);
  });

  it('convierte los pasos en las partes de la petición', () => {
    const form = projectForm();
    form.controls.basics.patchValue({
      name: '  API  ', description: ' Gestión ', container: 'PODMAN', apiStyle: 'REST_AND_SOAP',
    });
    form.controls.architecture.patchValue({ style: 'HEXAGONAL', layout: 'MULTI_MODULE', patterns: ['CQRS'] });

    expect(toMetadataRequest(form.controls.basics)).toEqual({
      groupId: 'com.example', artifactId: 'demo', name: 'API', description: 'Gestión',
    });
    expect(toBuildRequest(form.controls.basics)).toEqual({
      buildTool: 'MAVEN', javaVersion: 25, packaging: 'JAR', reactive: false, serverPort: 8080, container: 'PODMAN',
      apiStyle: 'REST_AND_SOAP',
    });
    expect(toArchitectureRequest(form.controls.architecture)).toEqual({
      style: 'HEXAGONAL', layout: 'MULTI_MODULE', patterns: ['CQRS'],
    });
  });

  const postgresql: DatabaseEngine = {
    id: 'postgresql', label: 'PostgreSQL', driverGroupId: 'postgresql-driver', embedded: false, defaultPort: 5432,
    defaultUsername: 'postgres', jdbcUrlTemplate: 'jdbc:postgresql://{host}:{port}/{database}',
    kind: 'RELATIONAL', supportsSequences: true, exampleUrl: 'jdbc:postgresql://localhost:5432/mi_base',
    testcontainersModule: 'org.testcontainers:testcontainers-postgresql',
  };
  const h2: DatabaseEngine = {
    id: 'h2', label: 'H2', driverGroupId: 'h2-database', embedded: true, defaultPort: null,
    defaultUsername: 'sa', jdbcUrlTemplate: 'jdbc:h2:mem:{database}',
    kind: 'RELATIONAL', supportsSequences: true, exampleUrl: 'jdbc:h2:mem:mi_base',
  };
  const mysql: DatabaseEngine = {
    id: 'mysql', label: 'MySQL', driverGroupId: 'mysql-driver', embedded: false, defaultPort: 3306,
    defaultUsername: 'root', jdbcUrlTemplate: 'jdbc:mysql://{host}:{port}/{database}',
    kind: 'RELATIONAL', supportsSequences: false, exampleUrl: 'jdbc:mysql://localhost:3306/mi_base',
    testcontainersModule: null,
  };
  const keycloak: IdentityProviderDefinition = {
    id: 'keycloak', name: 'Keycloak', description: '', hosting: 'SELF_HOSTED', issuerUriTemplate: '{baseUrl}/realms/{realm}',
    parameters: [
      { key: 'baseUrl', label: 'URL', example: '' },
      { key: 'realm', label: 'Realm', example: '' },
    ],
    supportsResourceServer: true, supportsLogin: true, documentationUrl: null,
  };

  it('sin bases de datos el paso es válido y no envía conexiones', () => {
    const databases = projectForm().controls.databases;

    expect(databases.valid).toBe(true);
    expect(toConnectionRequest(databases.controls.database)).toBeNull();
    expect(toConnectionRequest(databases.controls.testDatabase)).toBeNull();
  });

  it('una base activada sin motor no es válida', () => {
    const connection = projectForm().controls.databases.controls.database;

    setConnectionEnabled(connection, true, undefined);

    expect(connection.controls.engineId.hasError('required')).toBe(true);
  });

  it('elegir un motor con servidor copia su puerto y usuario y arma la URL', () => {
    const connection = projectForm().controls.databases.controls.database;
    setConnectionEnabled(connection, true, undefined);

    applyEngine(connection, postgresql);

    expect(connection.valid).toBe(true);
    expect(connection.getRawValue()).toMatchObject({ engineId: 'postgresql', port: 5432, username: 'postgres' });
    expect(jdbcUrlPreview(connection, postgresql)).toBe('jdbc:postgresql://localhost:5432/app');
  });

  it('un motor embebido no envía servidor ni puerto', () => {
    const connection = projectForm().controls.databases.controls.database;
    setConnectionEnabled(connection, true, undefined);

    applyEngine(connection, h2);

    expect(connection.valid).toBe(true);
    expect(toConnectionRequest(connection)).toMatchObject({ engineId: 'h2', host: null, port: null });
  });

  it('al volver a activar una base embebida, servidor y puerto siguen ocultos', () => {
    const connection = projectForm().controls.databases.controls.database;
    setConnectionEnabled(connection, true, undefined);
    applyEngine(connection, h2);

    setConnectionEnabled(connection, false, h2);
    setConnectionEnabled(connection, true, h2);

    expect(connection.controls.host.disabled).toBe(true);
    expect(connection.controls.port.disabled).toBe(true);
  });

  it('el nombre de la base debe empezar por letra', () => {
    const connection = projectForm().controls.databases.controls.database;
    setConnectionEnabled(connection, true, undefined);

    connection.controls.databaseName.setValue('1clientes');

    expect(connection.controls.databaseName.hasError('pattern')).toBe(true);
  });

  it('arma la petición completa con los valores iniciales', () => {
    expect(toProjectRequest(projectForm())).toEqual({
      metadata: { groupId: 'com.example', artifactId: 'demo', name: 'Demo', description: '' },
      build: {
        buildTool: 'MAVEN', javaVersion: 25, packaging: 'JAR', reactive: false, serverPort: 8080, container: 'NONE',
        apiStyle: 'REST',
      },
      architecture: { style: 'PACKAGE_BY_FEATURE', layout: 'SINGLE_MODULE', patterns: [] },
      options: {
        javadoc: true, unitTests: true, configFormat: 'YAML', diagrams: ['ENTITY_RELATIONSHIP', 'CLASS'],
        postman: { enabled: false, withEnvironment: true, statusChecks: true },
        codeStyle: { dataClasses: 'RECORD', features: JAVA_25_FEATURES },
        testStyle: { features: RECOMMENDED_TESTS },
      },
      dependencyGroupIds: [],
      database: null,
      testDatabase: null,
      versions: {},
      security: { apiAuthenticationId: null, browserLoginId: null, addOnIds: [], issuer: null },
      model: EMPTY_DOMAIN_MODEL,
    });
  });

  it('la petición lleva el modelo del paso Modelo', () => {
    const form = projectForm();
    addEntity(form.controls.model).controls.name.setValue('Cliente');

    expect(toProjectRequest(form).model.entities.map((entity) => entity.name)).toEqual(['Cliente']);
  });

  it('con base de pruebas pide pruebas aunque la opción esté apagada', () => {
    const form = projectForm();
    const { database, testDatabase } = form.controls.databases.controls;
    setConnectionEnabled(database, true, undefined);
    applyEngine(database, postgresql);
    setConnectionEnabled(testDatabase, true, undefined);
    applyEngine(testDatabase, h2);
    form.controls.options.controls.unitTests.setValue(false);

    const request = toProjectRequest(form);

    expect(request.options.unitTests).toBe(true);
    expect(request.database).toMatchObject({ engineId: 'postgresql' });
    expect(request.testDatabase).toMatchObject({ engineId: 'h2', host: null });
  });

  describe('petición para el plan', () => {
    it('sin base de desarrollo quita el entidad‑relación, pero el borrador lo conserva', () => {
      const form = projectForm();

      expect(toPlanRequest(form).options.diagrams).toEqual(['CLASS']);
      expect(toProjectRequest(form).options.diagrams).toEqual(['ENTITY_RELATIONSHIP', 'CLASS']);
    });

    it('con base de desarrollo envía todos los diagramas elegidos', () => {
      const form = projectForm();
      const database = form.controls.databases.controls.database;
      setConnectionEnabled(database, true, undefined);
      applyEngine(database, postgresql);
      form.controls.options.controls.diagrams.setValue(['ENTITY_RELATIONSHIP', 'SEQUENCE']);

      expect(toPlanRequest(form).options.diagrams).toEqual(['ENTITY_RELATIONSHIP', 'SEQUENCE']);
    });

    it('sin entidades apaga la colección Postman; con entidades la envía con sus opciones', () => {
      const form = projectForm();
      form.controls.options.controls.postman.setValue({ enabled: true, withEnvironment: false, statusChecks: true });

      expect(toPlanRequest(form).options.postman?.enabled).toBe(false);
      expect(toProjectRequest(form).options.postman?.enabled).toBe(true);

      addEntity(form.controls.model).controls.name.setValue('Cliente');

      expect(toPlanRequest(form).options.postman).toEqual({ enabled: true, withEnvironment: false, statusChecks: true });
    });

    it('del estilo del código solo envía lo que sirve para el proyecto, pero el borrador lo conserva', () => {
      const form = projectForm();
      form.controls.basics.controls.javaVersion.setValue(21);
      form.controls.options.controls.javadoc.setValue(false);

      expect(toPlanRequest(form).options.codeStyle).toEqual({
        dataClasses: 'RECORD',
        features: ['SEALED_EXCEPTIONS', 'TEXT_BLOCKS', 'LOCAL_VAR', 'SWITCH_PATTERNS', 'VIRTUAL_THREADS'],
      });
      expect(toProjectRequest(form).options.codeStyle?.features).toEqual(JAVA_25_FEATURES);
    });
  });

  describe('estilo de las pruebas', () => {
    /** Proyecto con una entidad con un atributo obligatorio de fecha. */
    function withDatedEntity() {
      const form = projectForm();
      const client = addEntity(form.controls.model);
      client.controls.name.setValue('Cliente');
      const birth = addAttribute(client.controls.attributes);
      birth.patchValue({ name: 'nacimiento', required: true });
      birth.controls.type.setValue('LOCAL_DATE');
      return form;
    }

    it('un proyecto nuevo marca las recomendadas aunque todavía no apliquen', () => {
      expect(projectForm().controls.options.controls.testStyle.getRawValue()).toEqual({ features: RECOMMENDED_TESTS });
    });

    it('sin entidades el plan solo envía lo que sirve, pero el borrador conserva todo', () => {
      const form = projectForm();

      expect(toPlanRequest(form).options.testStyle).toEqual({ features: ['DISPLAY_NAME'] });
      expect(toProjectRequest(form).options.testStyle).toEqual({ features: RECOMMENDED_TESTS });
    });

    it('con una entidad con obligatorios y fechas envía las recomendadas y las que se marquen', () => {
      const form = withDatedEntity();
      form.controls.options.controls.testStyle.controls.features
        .setValue([...RECOMMENDED_TESTS, 'DEFAULT_TIME_ZONE', 'ORDERED_INTEGRATION']);

      expect(testStyleContext(form, null)).toMatchObject({ entities: true, validations: true, dates: true });
      expect(toPlanRequest(form).options.testStyle).toEqual({
        features: ['DISPLAY_NAME', 'NESTED', 'PARAMETERIZED', 'ARGUMENT_CAPTOR', 'DEFAULT_TIME_ZONE'],
      });
    });

    it('con Spring Boot anterior a 4.2 el plan no envía la zona horaria', () => {
      const form = withDatedEntity();
      form.controls.options.controls.testStyle.controls.features.setValue(['DEFAULT_TIME_ZONE']);

      expect(toPlanRequest(form, '4.1.2').options.testStyle).toEqual({ features: [] });
      expect(toPlanRequest(form, '4.2.0').options.testStyle).toEqual({ features: ['DEFAULT_TIME_ZONE'] });
    });

    it('sin pruebas el plan no envía opciones', () => {
      const form = withDatedEntity();
      form.controls.options.controls.unitTests.setValue(false);

      expect(toPlanRequest(form).options.testStyle).toEqual({ features: [] });
    });
  });

  describe('dependencias de los contenedores', () => {
    const groups: ContainerDependencyGroups = { dockerComposeGroupId: 'docker-compose', testcontainersGroupId: 'testcontainers' };

    /** Proyecto con el contenedor y los motores indicados para desarrollo y pruebas. */
    function withDatabases(container: 'NONE' | 'DOCKER' | 'PODMAN', development?: DatabaseEngine, test?: DatabaseEngine) {
      const form = projectForm();
      form.controls.basics.controls.container.setValue(container);
      const databases = form.controls.databases.controls;
      if (development) {
        setConnectionEnabled(databases.database, true, undefined);
        applyEngine(databases.database, development);
      }
      if (test) {
        setConnectionEnabled(databases.testDatabase, true, undefined);
        applyEngine(databases.testDatabase, test);
      }
      return form;
    }

    const engines = [postgresql, h2, mysql];

    it('sin contenedor o sin los ids del servidor no agrega nada', () => {
      expect(containerDependencies(withDatabases('NONE', postgresql, postgresql), engines, groups))
        .toEqual(NO_CONTAINER_DEPENDENCIES);
      expect(containerDependencies(withDatabases('DOCKER', postgresql, postgresql), engines, null))
        .toEqual(NO_CONTAINER_DEPENDENCIES);
    });

    it('con bases con servidor y módulo agrega Docker Compose, Testcontainers y el módulo', () => {
      expect(containerDependencies(withDatabases('DOCKER', postgresql, postgresql), engines, groups)).toEqual({
        groupIds: ['docker-compose', 'testcontainers'],
        testcontainersModule: 'org.testcontainers:testcontainers-postgresql',
      });
    });

    it('una base de pruebas embebida o sin módulo no usa Testcontainers', () => {
      expect(containerDependencies(withDatabases('PODMAN', postgresql, h2), engines, groups).groupIds)
        .toEqual(['docker-compose']);
      expect(containerDependencies(withDatabases('PODMAN', postgresql, mysql), engines, groups).groupIds)
        .toEqual(['docker-compose']);
    });

    it('una base de desarrollo embebida no usa Docker Compose', () => {
      expect(containerDependencies(withDatabases('DOCKER', h2), engines, groups)).toEqual(NO_CONTAINER_DEPENDENCIES);
    });
  });

  it('el emisor solo cuenta habilitado; el servidor propio no lleva proveedor', () => {
    const security = projectForm().controls.security;
    security.controls.apiAuthenticationId.setValue('oauth2-resource-server');

    setIssuerEnabled(security.controls.issuer, true);
    expect(security.valid).toBe(false);

    chooseIssuerType(security.controls.issuer, 'OWN_SERVER');
    expect(security.valid).toBe(true);
    expect(toSecurityRequest(security).issuer).toEqual({ type: 'OWN_SERVER', providerId: null, values: {} });

    setIssuerEnabled(security.controls.issuer, false);
    expect(toSecurityRequest(security).issuer).toBeNull();
  });

  it('con proveedor exige cada dato y los envía recortados', () => {
    const security = projectForm().controls.security;
    const issuer = security.controls.issuer;
    security.controls.apiAuthenticationId.setValue('oauth2-resource-server');
    setIssuerEnabled(issuer, true);
    chooseIssuerType(issuer, 'PROVIDER');
    applyProvider(issuer, {
      id: 'auth0', name: 'Auth0', description: '', hosting: 'CLOUD', issuerUriTemplate: 'https://{domain}/',
      parameters: [{ key: 'domain', label: 'Dominio', example: '' }],
      supportsResourceServer: true, supportsLogin: true, documentationUrl: null,
    });
    expect(security.valid).toBe(false);

    issuer.controls.values.controls['domain'].setValue('  t.us.auth0.com ');

    expect(security.valid).toBe(true);
    expect(toSecurityRequest(security).issuer).toEqual({
      type: 'PROVIDER', providerId: 'auth0', values: { domain: 't.us.auth0.com' },
    });
  });

  describe('grupos que agrega el modelo', () => {
    const groups: ModelDependencyGroups = { persistenceGroupId: 'spring-data', validationGroupId: 'validation' };
    const optional: Attribute = {
      id: 'a-1', name: 'nombre', columnName: null, type: { scalar: 'STRING', enumId: null },
      required: false, unique: false, constraints: NO_CONSTRAINTS,
    };
    const entity: Entity = {
      id: 'e-1', name: 'Etiqueta', tableName: null, resourcePath: null, sequenceName: null, superclassId: null,
      attributes: [optional], relations: [],
    };
    const withEntity: DomainModel = { ...EMPTY_DOMAIN_MODEL, entities: [entity] };

    it('sin entidades no agrega nada', () => {
      expect(modelDependencyGroupIds(EMPTY_DOMAIN_MODEL, true, groups)).toEqual([]);
    });

    it('con entidades agrega persistencia solo si hay base de desarrollo', () => {
      expect(modelDependencyGroupIds(withEntity, true, groups)).toEqual(['spring-data']);
      expect(modelDependencyGroupIds(withEntity, false, groups)).toEqual([]);
    });

    it('un atributo obligatorio o con restricciones agrega validación, también en superclases', () => {
      const required: DomainModel = { ...withEntity, entities: [{ ...entity, attributes: [{ ...optional, required: true }] }] };
      const inSuperclass: DomainModel = {
        ...withEntity,
        superclasses: [{
          id: 's-1', name: 'Base', parentId: null,
          attributes: [{ ...optional, id: 'a-2', constraints: { ...NO_CONSTRAINTS, maxLength: 50 } }],
        }],
      };

      expect(modelDependencyGroupIds(required, false, groups)).toEqual(['validation']);
      expect(modelDependencyGroupIds(inSuperclass, true, groups)).toEqual(['spring-data', 'validation']);
    });

    it('una relación obligatoria agrega validación', () => {
      const model: DomainModel = {
        ...withEntity,
        entities: [{
          ...entity,
          relations: [{
            id: 'r-1', name: 'padre', targetEntityId: 'e-1', cardinality: 'MANY_TO_ONE', required: true,
            inverseName: null, joinColumn: null, joinTable: null,
          }],
        }],
      };

      expect(modelDependencyGroupIds(model, false, groups)).toEqual(['validation']);
    });

    it('mientras no llegan los ids del servidor no agrega nada', () => {
      expect(modelDependencyGroupIds(withEntity, true, null)).toEqual([]);
    });
  });

  it('lista los motores elegidos que no tienen secuencias', () => {
    const databases = projectForm().controls.databases;
    const engines = [postgresql, h2, mysql];
    expect(enginesWithoutSequences(databases, engines)).toEqual([]);

    setConnectionEnabled(databases.controls.database, true, undefined);
    applyEngine(databases.controls.database, mysql);
    setConnectionEnabled(databases.controls.testDatabase, true, undefined);
    applyEngine(databases.controls.testDatabase, h2);

    expect(enginesWithoutSequences(databases, engines)).toEqual(['MySQL']);

    setConnectionEnabled(databases.controls.database, false, mysql);
    expect(enginesWithoutSequences(databases, engines)).toEqual([]);
  });

  describe('borradores', () => {
    /** Formulario con todos los pasos llenos: bases con y sin servidor, proveedor, modelo, dependencias y opciones. */
    function fullForm() {
      const form = projectForm();
      form.controls.basics.patchValue({
        groupId: 'org.jers', artifactId: 'api-clientes', name: 'API Clientes', description: 'Gestión',
        buildTool: 'GRADLE', javaVersion: 21, packaging: 'WAR', serverPort: 9090, container: 'DOCKER',
        apiStyle: 'SOAP',
      });
      form.controls.architecture.patchValue({ style: 'HEXAGONAL', layout: 'MULTI_MODULE', patterns: ['CQRS'] });

      const databases = form.controls.databases.controls;
      databases.useDatabase.setValue(true);
      setConnectionEnabled(databases.database, true, undefined);
      applyEngine(databases.database, postgresql);
      databases.database.controls.password.setValue('secreto');
      databases.useTestDatabase.setValue(true);
      setConnectionEnabled(databases.testDatabase, true, undefined);
      applyEngine(databases.testDatabase, h2);

      const security = form.controls.security.controls;
      security.apiAuthenticationId.setValue('oauth2-resource-server');
      security.addOnIds.setValue(['cors']);
      setIssuerEnabled(security.issuer, true);
      chooseIssuerType(security.issuer, 'PROVIDER');
      applyProvider(security.issuer, keycloak);
      security.issuer.controls.values.controls['baseUrl'].setValue('https://kc.example.com');
      security.issuer.controls.values.controls['realm'].setValue('ventas');

      addEntity(form.controls.model).controls.name.setValue('Cliente');
      form.controls.dependencies.patchValue({
        groupIds: ['lombok'], versions: { 'org.projectlombok:lombok': '1.18.42' },
      });
      form.controls.options.patchValue({
        javadoc: false, configFormat: 'PROPERTIES', diagrams: ['SEQUENCE', 'PACKAGE'],
        postman: { enabled: true, withEnvironment: false, statusChecks: false },
        codeStyle: { dataClasses: 'CLASS', features: ['TEXT_BLOCKS', 'SWITCH_PATTERNS'] },
        testStyle: { features: ['TAGS', 'DISPLAY_NAME', 'COVERAGE'] },
      });
      return form;
    }

    it('un borrador vuelve a armar exactamente la misma petición', () => {
      const original = toProjectRequest(fullForm());

      expect(toProjectRequest(projectForm(original, [postgresql, h2]))).toEqual(original);
      expect(original.options.codeStyle).toEqual({ dataClasses: 'CLASS', features: ['TEXT_BLOCKS', 'SWITCH_PATTERNS'] });
      expect(original.options.testStyle).toEqual({ features: ['DISPLAY_NAME', 'TAGS', 'COVERAGE'] });
    });

    it('un borrador con enums vuelve a armar la misma petición', () => {
      const form = fullForm();
      const status = addEnum(form.controls.model);
      status.controls.name.setValue('EstadoCliente');
      addEnumValue(status).patchValue({ name: 'ACTIVO', label: 'Cliente activo' });
      const attribute = addAttribute(form.controls.model.controls.entities.at(0).controls.attributes);
      attribute.controls.name.setValue('estado');
      attribute.controls.enumId.setValue(status.controls.id.value);
      const original = toProjectRequest(form);

      expect(toProjectRequest(projectForm(original, [postgresql, h2]))).toEqual(original);
      expect(original.model.enums?.[0].values[0].label).toBe('Cliente activo');
    });

    it('recupera el driver, el estado de cada conexión y del emisor, y marca que viene de un borrador', () => {
      const form = projectForm(toProjectRequest(fullForm()), [postgresql, h2]);
      const databases = form.controls.databases.controls;

      expect(databases.useDatabase.value).toBe(true);
      expect(databases.database.controls.driverGroupId.value).toBe('postgresql-driver');
      expect(databases.database.controls.host.enabled).toBe(true);
      expect(databases.testDatabase.controls.driverGroupId.value).toBe('h2-database');
      expect(databases.testDatabase.controls.host.disabled).toBe(true);
      expect(form.controls.security.controls.issuer.controls.values.enabled).toBe(true);
      expect(form.controls.dependencies.controls.fromDraft.value).toBe(true);
      expect(form.controls.basics.controls.container.value).toBe('DOCKER');
      expect(form.controls.basics.controls.apiStyle.value).toBe('SOAP');
      expect(form.valid).toBe(true);
    });

    it('completa un contenido vacío o que no es objeto con los valores de un proyecto nuevo', () => {
      const defaults = toProjectRequest(projectForm());

      expect(completeRequest({})).toEqual(defaults);
      expect(completeRequest(null)).toEqual(defaults);
      expect(completeRequest('texto')).toEqual(defaults);
    });

    it('un borrador anterior a X4 recibe sin contenedor, ER y Clases, y Postman apagado', () => {
      const request = completeRequest({
        build: { buildTool: 'GRADLE' },
        options: { javadoc: false, unitTests: true, configFormat: 'YAML' },
      });

      expect(request.build.container).toBe('NONE');
      expect(request.build.apiStyle).toBe('REST');
      expect(request.options.javadoc).toBe(false);
      expect(request.options.diagrams).toEqual(['ENTITY_RELATIONSHIP', 'CLASS']);
      expect(request.options.postman).toEqual({ enabled: false, withEnvironment: true, statusChecks: true });
    });

    it('conserva la forma de exponer las APIs y descarta una desconocida', () => {
      expect(completeRequest({ build: { apiStyle: 'REST_AND_SOAP' } }).build.apiStyle).toBe('REST_AND_SOAP');
      expect(completeRequest({ build: { apiStyle: 'GRAPHQL' } }).build.apiStyle).toBe('REST');
    });

    it('un borrador reactivo con SOAP vuelve a REST, porque SOAP no funciona en reactivo', () => {
      const request = completeRequest({ build: { reactive: true, apiStyle: 'SOAP' } });

      expect(request.build.apiStyle).toBe('REST');
      expect(projectForm(request).controls.basics.controls.apiStyle.value).toBe('REST');
    });

    it('un borrador sin estilo del código recibe el recomendado para su versión y su Javadoc', () => {
      const request = completeRequest({ build: { javaVersion: 17 }, options: { javadoc: false } });
      const java25 = completeRequest({ options: { javadoc: false } });

      expect(request.options.codeStyle).toEqual({ dataClasses: 'RECORD', features: JAVA_17_FEATURES });
      expect(java25.options.codeStyle?.features).toEqual(JAVA_25_FEATURES.filter((f) => f !== 'MARKDOWN_JAVADOC'));
    });

    it('conserva el estilo guardado, lo ordena y descarta lo desconocido', () => {
      const saved = completeRequest({
        options: { codeStyle: { dataClasses: 'CLASS', features: ['SWITCH_PATTERNS', 'STRING_TEMPLATES', 'TEXT_BLOCKS'] } },
      });
      const unknown = completeRequest({ options: { codeStyle: { dataClasses: 'XML' } } });

      expect(saved.options.codeStyle).toEqual({ dataClasses: 'CLASS', features: ['TEXT_BLOCKS', 'SWITCH_PATTERNS'] });
      expect(unknown.options.codeStyle).toEqual({ dataClasses: 'RECORD', features: [] });
    });

    it('un borrador sin estilo de pruebas recibe las recomendadas', () => {
      expect(completeRequest({ options: { unitTests: true } }).options.testStyle).toEqual({ features: RECOMMENDED_TESTS });
    });

    it('conserva el estilo de pruebas guardado, lo ordena y descarta lo desconocido', () => {
      const saved = completeRequest({ options: { testStyle: { features: ['COVERAGE', 'MUTATION', 'NESTED', 4] } } });
      const empty = completeRequest({ options: { testStyle: {} } });

      expect(saved.options.testStyle).toEqual({ features: ['NESTED', 'COVERAGE'] });
      expect(empty.options.testStyle).toEqual({ features: [] });
    });

    it('una petición sin estilo del código lo recibe al crear el formulario', () => {
      const request = toProjectRequest(projectForm());
      const withoutStyle: ProjectRequest = {
        ...request,
        build: { buildTool: 'MAVEN', javaVersion: 17, packaging: 'JAR', reactive: false, serverPort: 8080 },
        options: { javadoc: true, unitTests: true, configFormat: 'YAML' },
      };

      expect(contextOf(withoutStyle.build, true).container).toBe('NONE');
      expect(projectForm(withoutStyle).controls.options.controls.codeStyle.getRawValue())
        .toEqual({ dataClasses: 'RECORD', features: JAVA_17_FEATURES });
      expect(projectForm(withoutStyle).controls.options.controls.testStyle.getRawValue())
        .toEqual({ features: RECOMMENDED_TESTS });
    });

    it('conserva los diagramas y la colección guardados, y descarta diagramas desconocidos', () => {
      const request = completeRequest({
        options: { diagrams: ['CLASS', 'OTRO', 7], postman: { enabled: true } },
      });

      expect(request.options.diagrams).toEqual(['CLASS']);
      expect(request.options.postman).toEqual({ enabled: true, withEnvironment: true, statusChecks: true });
    });

    it('completa lo que falte sin perder lo que trae, también dentro del modelo', () => {
      const request = completeRequest({
        metadata: { artifactId: 'api-x' },
        database: { engineId: 'postgresql' },
        security: { apiAuthenticationId: 'http-basic', issuer: { type: 'OWN_SERVER' } },
        dependencyGroupIds: ['lombok', 7],
        versions: { 'a:b': '1.0', 'c:d': 2 },
        model: {
          entities: [{
            id: 'e-1', name: 'Cliente',
            attributes: [{ id: 'a-1', name: 'nombre', type: { scalar: 'INTEGER' }, constraints: { max: 9 } }],
          }],
        },
      });

      expect(request.metadata).toEqual({ groupId: 'com.example', artifactId: 'api-x', name: 'Demo', description: '' });
      expect(request.database).toEqual({
        engineId: 'postgresql', host: null, port: null, databaseName: 'app', username: '', password: '',
      });
      expect(request.security).toEqual({
        apiAuthenticationId: 'http-basic', browserLoginId: null, addOnIds: [],
        issuer: { type: 'OWN_SERVER', providerId: null, values: {} },
      });
      expect(request.dependencyGroupIds).toEqual(['lombok']);
      expect(request.versions).toEqual({ 'a:b': '1.0' });
      const [entity] = request.model.entities;
      expect(entity.relations).toEqual([]);
      expect(entity.superclassId).toBeNull();
      expect(entity.attributes[0].type).toEqual({ scalar: 'INTEGER', enumId: null });
      expect(entity.attributes[0].constraints).toEqual({ ...NO_CONSTRAINTS, max: 9 });
      expect(entity.attributes[0].required).toBe(false);
      expect(entity.api).toBeUndefined();
      expect(request.model.errorResponse).toBeUndefined();
      expect(() => projectForm(request)).not.toThrow();
    });

    it('conserva los enums del modelo y completa sus valores', () => {
      const request = completeRequest({
        model: {
          entities: [{
            id: 'e-1', name: 'Pedido',
            attributes: [{ id: 'a-1', name: 'estado', type: { scalar: null, enumId: 'n-1' } }],
          }],
          enums: [{ id: 'n-1', name: 'Estado', values: [{ id: 'v-1', name: 'PENDIENTE' }, { id: 'v-2' }] }],
        },
      });

      expect(request.model.enums).toEqual([{
        id: 'n-1', name: 'Estado', values: [
          { id: 'v-1', name: 'PENDIENTE', label: null },
          { id: 'v-2', name: '', label: null },
        ],
      }]);
      expect(request.model.entities[0].attributes[0].type).toEqual({ scalar: null, enumId: 'n-1' });
      expect(projectForm(request).controls.model.controls.enums.length).toBe(1);
    });

    it('un borrador con API, acceso, filtro, sub‑recurso y DTO de error propio vuelve a armar la misma petición', () => {
      const form = fullForm();
      const client = form.controls.model.controls.entities.at(0);
      const order = addEntity(form.controls.model);
      order.controls.name.setValue('Pedido');
      addRelation(order, client.controls.id.value).patchValue({
        name: 'cliente', inverseName: 'pedidos', subresource: true,
      });
      const email = addAttribute(client.controls.attributes);
      email.patchValue({ name: 'email', unique: true, access: 'READ_ONLY', filter: 'CONTAINS' });
      client.controls.api.setValue({
        operations: ['LIST', 'GET', 'UPDATE'], listing: 'PAGED', lookupAttributeIds: [email.controls.id.value],
      });
      const errors = form.controls.model.controls.errorResponse;
      errors.controls.className.setValue('ApiError');
      addCustomHandler(errors).patchValue({ exceptionClass: 'SaldoInsuficienteException', status: 422 });
      const original = toProjectRequest(form);

      expect(toProjectRequest(projectForm(original, [postgresql, h2]))).toEqual(original);
      expect(original.model.entities[0].api?.listing).toBe('PAGED');
      expect(original.model.errorResponse?.className).toBe('ApiError');
    });

    it('completa una API y un DTO de error incompletos', () => {
      const request = completeRequest({
        model: {
          entities: [{ id: 'e-1', name: 'Cliente', api: { listing: 'PAGED' } }],
          errorResponse: {
            className: 'ApiError',
            handlers: [{ id: 'h-1', kind: 'CUSTOM', status: 422, exceptionClass: 'LimiteException' }],
          },
        },
      });

      expect(request.model.entities[0].api).toEqual({ ...DEFAULT_ENTITY_API, listing: 'PAGED' });
      expect(request.model.errorResponse?.className).toBe('ApiError');
      expect(request.model.errorResponse?.detailFieldName).toBe('field');
      expect(request.model.errorResponse?.fields).toEqual(DEFAULT_ERROR_RESPONSE.fields);

      const rebuilt = toProjectRequest(projectForm(request)).model.errorResponse;
      expect(rebuilt?.handlers).toHaveLength(9);
      expect(rebuilt?.handlers[0]).toEqual({
        id: 'h-1', kind: 'CUSTOM', enabled: true, status: 422, message: 'Error de la aplicación',
        exceptionClass: 'LimiteException',
      });
    });

    it('conserva el formato ProblemDetail del DTO de error y descarta uno desconocido', () => {
      const problem = completeRequest({ model: { errorResponse: { format: 'PROBLEM_DETAIL' } } });
      const unknown = completeRequest({ model: { errorResponse: { format: 'XML' } } });

      expect(problem.model.errorResponse).toMatchObject({ format: 'PROBLEM_DETAIL', className: 'ErrorResponse' });
      expect(unknown.model.errorResponse).not.toHaveProperty('format');
    });

    it('descarta las operaciones desconocidas y un listado que no es válido', () => {
      const request = completeRequest({
        model: { entities: [{ id: 'e-1', name: 'Cliente', api: { operations: ['LIST', 'BORRAR', 3], listing: 'TODO' } }] },
      });

      expect(request.model.entities[0].api).toEqual({ operations: ['LIST'], listing: 'FULL', lookupAttributeIds: [] });
    });
  });
});