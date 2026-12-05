import { BuildTool, DependencyKind, GradleScope, MavenScope } from "../catalog/catalog.models";
import { DomainModel, ModelIssue } from "../model/model.models";

/** Estilo de arquitectura del proyecto generado. */
export type ArchitectureStyle =
  | 'LAYERED'
  | 'PACKAGE_BY_FEATURE'
  | 'HEXAGONAL'
  | 'ONION'
  | 'CLEAN'
  | 'VERTICAL_SLICE'
  | 'MODULITH';

/** Reparto del proyecto en uno o varios módulos de build. */
export type ModuleLayout = 'SINGLE_MODULE' | 'MULTI_MODULE';

/** Relación entre un patrón y un estilo. */
export type Compatibility = 'NATIVE' | 'COMPATIBLE' | 'CONTRAINDICATED' | 'NOT_APPLICABLE';

/** Catálogo de origen de un patrón. */
export type PatternFamily = 'CREATIONAL' | 'STRUCTURAL' | 'BEHAVIORAL' | 'ENTERPRISE' | 'ARCHITECTURAL' | 'DISTRIBUTED';

/** Id de un patrón, como `CQRS`; la lista completa llega del servidor. */
export type DesignPatternId = string;

/** Formato de empaquetado. */
export type Packaging = 'JAR' | 'WAR';

/** Formato de los archivos de configuración. */
export type ConfigFormat = 'PROPERTIES' | 'YAML';

/** Dónde guarda los datos el proyecto, en ejecución o en pruebas. */
export type Persistence = 'NONE' | 'IN_MEMORY' | 'DATABASE';

/** Tipo de emisor de tokens. */
export type IssuerType = 'OWN_SERVER' | 'PROVIDER';

/** Herramienta de contenedores (espejo de `ContainerRuntime`). */
export type ContainerRuntime = 'NONE' | 'DOCKER' | 'PODMAN';

/** Opción de herramienta de contenedores para la pantalla. */
export interface ContainerRuntimeOption {
  /** Valor que se envía a la API. */
  readonly value: ContainerRuntime;
  /** Nombre legible. */
  readonly label: string;
  /** Archivo de la imagen, o `null` sin contenedores. */
  readonly imageFile: string | null;
}

/** Herramientas en el orden en que se ofrecen; igual que en el backend. */
export const CONTAINER_RUNTIMES: readonly ContainerRuntimeOption[] = [
  { value: 'NONE', label: 'Ninguno', imageFile: null },
  { value: 'DOCKER', label: 'Docker', imageFile: 'Dockerfile' },
  { value: 'PODMAN', label: 'Podman', imageFile: 'Containerfile' },
];

/** Cómo expone el proyecto sus APIs (espejo de `ApiStyle`). */
export type ApiStyle = 'REST' | 'SOAP' | 'REST_AND_SOAP';

/** Opción de forma de exponer las APIs para la pantalla. */
export interface ApiStyleOption {
  /** Valor que se envía a la API. */
  readonly value: ApiStyle;
  /** Nombre legible, igual que en el backend. */
  readonly label: string;
  /** Qué genera, en una frase. */
  readonly description: string;
}

/** Formas de exponer las APIs en el orden en que se ofrecen. */
export const API_STYLES: readonly ApiStyleOption[] = [
  { value: 'REST', label: 'REST', description: 'Controladores @RestController con JSON, documentados con OpenAPI.' },
  { value: 'SOAP', label: 'SOAP', description: 'Endpoints @Endpoint de Spring Web Services con XML, contrato XSD y WSDL.' },
  { value: 'REST_AND_SOAP', label: 'REST y SOAP', description: 'Cada entidad se expone por las dos, con los mismos servicios.' },
];

/** Diagrama UML que se genera (espejo de `DiagramKind`). */
export type DiagramKind = 'ENTITY_RELATIONSHIP' | 'CLASS' | 'SEQUENCE' | 'PACKAGE';

/** Opción de diagrama para la pantalla. */
export interface DiagramKindOption {
  /** Valor que se envía a la API. */
  readonly value: DiagramKind;
  /** Nombre legible. */
  readonly label: string;
  /** Si necesita una base de desarrollo, porque usa sus tipos SQL. */
  readonly requiresDatabase: boolean;
}

/** Diagramas en el orden en que se ofrecen; igual que en el backend. */
export const DIAGRAM_KINDS: readonly DiagramKindOption[] = [
  { value: 'ENTITY_RELATIONSHIP', label: 'Entidad‑relación', requiresDatabase: true },
  { value: 'CLASS', label: 'Clases', requiresDatabase: false },
  { value: 'SEQUENCE', label: 'Secuencia (uno por entidad)', requiresDatabase: false },
  { value: 'PACKAGE', label: 'Paquetes y componentes', requiresDatabase: false },
];

/** Diagramas marcados en un proyecto nuevo. */
export const DEFAULT_DIAGRAMS: readonly DiagramKind[] = ['ENTITY_RELATIONSHIP', 'CLASS'];

/** Colección Postman (espejo de `PostmanOptions`). */
export interface PostmanOptions {
  /** Si se genera la colección. */
  readonly enabled: boolean;
  /** Si además se genera un archivo de entorno; si no, van como variables de la colección. */
  readonly withEnvironment: boolean;
  /** Si cada petición verifica el código de estado esperado. */
  readonly statusChecks: boolean;
}

/** Sin colección, con las opciones por defecto listas por si se activa. */
export const POSTMAN_DISABLED: PostmanOptions = { enabled: false, withEnvironment: true, statusChecks: true };

// ── Estilo del código Java ───────────────────────────────────────────

/** Cómo se escriben las clases de datos del proyecto generado (espejo de `DataClassStyle`). */
export type DataClassStyle = 'RECORD' | 'CLASS';

/** Opción de clases de datos para la pantalla. */
export interface DataClassStyleOption {
  /** Valor que se envía a la API. */
  readonly value: DataClassStyle;
  /** Nombre legible. */
  readonly label: string;
  /** Cómo se genera. */
  readonly description: string;
}

/** Formas de escribir las clases de datos, en el orden del backend; la primera es la de fábrica. */
export const DATA_CLASS_STYLES: readonly DataClassStyleOption[] = [
  {
    value: 'RECORD', label: 'record',
    description: 'el compilador genera constructor, accesores, equals, hashCode y toString',
  },
  {
    value: 'CLASS', label: 'Clase',
    description: 'con Lombok si agregas esa dependencia; si no, con sus métodos escritos',
  },
];

/** Característica de Java que se elige para el código generado (espejo de `JavaFeature`). */
export type JavaFeature =
  | 'SEALED_EXCEPTIONS'
  | 'TEXT_BLOCKS'
  | 'LOCAL_VAR'
  | 'SWITCH_PATTERNS'
  | 'VIRTUAL_THREADS'
  | 'MARKDOWN_JAVADOC'
  | 'CONTAINER_JVM';

/** Opción de característica de Java para la pantalla. */
export interface JavaFeatureOption {
  /** Valor que se envía a la API. */
  readonly value: JavaFeature;
  /** Nombre legible, igual que en el backend. */
  readonly label: string;
  /** Nombre corto para el resumen. */
  readonly shortLabel: string;
  /** Versión de Java desde la que es definitiva. */
  readonly minJavaVersion: number;
  /** Qué cambia en el código generado. */
  readonly description: string;
}

/** Características en el orden del backend: por la versión que necesitan. */
export const JAVA_FEATURES: readonly JavaFeatureOption[] = [
  {
    value: 'SEALED_EXCEPTIONS', label: 'Excepciones de dominio selladas (sealed)', shortLabel: 'sealed',
    minJavaVersion: 17, description: 'las excepciones del dominio forman una jerarquía cerrada',
  },
  {
    value: 'TEXT_BLOCKS', label: 'Text blocks en consultas y SQL', shortLabel: 'text blocks', minJavaVersion: 17,
    description: 'las @Query largas y el SQL de las pruebas en varias líneas',
  },
  {
    value: 'LOCAL_VAR', label: 'var en variables locales', shortLabel: 'var', minJavaVersion: 17,
    description: 'las variables locales con tipo evidente usan var',
  },
  {
    value: 'SWITCH_PATTERNS', label: 'Pattern matching en switch', shortLabel: 'switch con patrones',
    minJavaVersion: 21, description: 'mappers y manejador de errores con switch en lugar de if e instanceof',
  },
  {
    value: 'VIRTUAL_THREADS', label: 'Virtual threads', shortLabel: 'virtual threads', minJavaVersion: 21,
    description: 'cada petición se atiende en un virtual thread',
  },
  {
    value: 'MARKDOWN_JAVADOC', label: 'Javadoc en Markdown (///)', shortLabel: 'Javadoc ///', minJavaVersion: 25,
    description: 'los comentarios usan /// en lugar de /** */',
  },
  {
    value: 'CONTAINER_JVM', label: 'JVM optimizada en la imagen (caché AOT y Compact Object Headers)',
    shortLabel: 'JVM optimizada', minJavaVersion: 25,
    description: 'la imagen arranca más rápido y usa menos memoria',
  },
];

/** Forma de escribir el código Java (espejo de `CodeStyle`). */
export interface CodeStyle {
  /** Cómo se escriben las clases de datos. */
  readonly dataClasses: DataClassStyle;
  /** Características elegidas, en el orden de {@link JAVA_FEATURES}. */
  readonly features: readonly JavaFeature[];
}

// ── Estilo de las pruebas ────────────────────────────────────────────

/** Opción de estilo de las pruebas generadas (espejo de `TestFeature`). */
export type TestFeature =
  | 'DISPLAY_NAME'
  | 'NESTED'
  | 'ORDERED_INTEGRATION'
  | 'PARAMETERIZED'
  | 'ARGUMENT_CAPTOR'
  | 'TAGS'
  | 'DEFAULT_TIME_ZONE'
  | 'SUITE'
  | 'COVERAGE';

/** Lo que una opción necesita del proyecto (espejo de `TestFeature.Requirement`). */
export type TestRequirement = 'NONE' | 'ENTITIES' | 'VALIDATIONS' | 'INTEGRATION_TESTS' | 'DATES';

/** Opción de estilo de las pruebas para la pantalla. */
export interface TestFeatureOption {
  /** Valor que se envía a la API. */
  readonly value: TestFeature;
  /** Nombre legible, igual que en el backend. */
  readonly label: string;
  /** Nombre corto para el resumen. */
  readonly shortLabel: string;
  /** Si se marca en un proyecto nuevo. */
  readonly recommended: boolean;
  /** Lo que necesita del modelo o de la base de datos. */
  readonly requirement: TestRequirement;
  /** Versión mínima de Spring Boot, o `null` si sirve con cualquiera. */
  readonly minSpringBoot: string | null;
  /** Qué cambia en las pruebas generadas. */
  readonly description: string;
}

/** Opciones en el orden del backend. */
export const TEST_FEATURES: readonly TestFeatureOption[] = [
  {
    value: 'DISPLAY_NAME', label: '@DisplayName en clases y métodos', shortLabel: '@DisplayName',
    recommended: true, requirement: 'NONE', minSpringBoot: null,
    description: 'nombres legibles en español en el IDE y en los reportes',
  },
  {
    value: 'NESTED', label: '@Nested para agrupar por escenario', shortLabel: '@Nested',
    recommended: true, requirement: 'ENTITIES', minSpringBoot: null,
    description: 'las pruebas se agrupan por escenario, como describe',
  },
  {
    value: 'ORDERED_INTEGRATION', label: '@TestMethodOrder y @Order en las pruebas de integración',
    shortLabel: '@Order', recommended: false, requirement: 'INTEGRATION_TESTS', minSpringBoot: null,
    description: 'la de integración recorre el CRUD en orden; las unitarias siguen independientes',
  },
  {
    value: 'PARAMETERIZED', label: '@ParameterizedTest para obligatorios y restricciones',
    shortLabel: '@ParameterizedTest', recommended: true, requirement: 'VALIDATIONS', minSpringBoot: null,
    description: 'cada validación se prueba con varios valores inválidos a la vez',
  },
  {
    value: 'ARGUMENT_CAPTOR', label: '@Captor para verificar lo que se guarda', shortLabel: '@Captor',
    recommended: true, requirement: 'ENTITIES', minSpringBoot: null,
    description: 'los servicios verifican el objeto que envían a save(...)',
  },
  {
    value: 'TAGS', label: '@Tag para separar unitarias e integración', shortLabel: '@Tag',
    recommended: false, requirement: 'NONE', minSpringBoot: null,
    description: 'el build ejecuta por separado las unitarias y las de integración',
  },
  {
    value: 'DEFAULT_TIME_ZONE', label: '@DefaultTimeZone y @DefaultLocale en pruebas con fechas',
    shortLabel: 'zona horaria', recommended: false, requirement: 'DATES', minSpringBoot: '4.2',
    description: 'las pruebas con fechas dan lo mismo en cualquier máquina',
  },
  {
    value: 'SUITE', label: 'Suite con @Suite y @SelectPackages', shortLabel: 'suite',
    recommended: false, requirement: 'NONE', minSpringBoot: null,
    description: 'una clase reúne todas las pruebas; agrega JUnit Platform Suite',
  },
  {
    value: 'COVERAGE', label: 'Cobertura con JaCoCo', shortLabel: 'JaCoCo',
    recommended: false, requirement: 'NONE', minSpringBoot: null,
    description: 'el build genera el informe de cobertura; agrega el plugin de JaCoCo',
  },
];

/** Forma de escribir las pruebas (espejo de `TestStyle`). */
export interface TestStyle {
  /** Opciones elegidas, en el orden de {@link TEST_FEATURES}. */
  readonly features: readonly TestFeature[];
}

/** Grupos que agrega el estilo de las pruebas (espejo de `TestDependencyGroups`). */
export interface TestDependencyGroups {
  /** Grupo de JUnit Platform Suite. */
  readonly suiteGroupId: string;
  /** Grupo de JaCoCo. */
  readonly coverageGroupId: string;
}

/** Grupos que agregan los contenedores (espejo de `ContainerDependencyGroups`). */
export interface ContainerDependencyGroups {
  /** Grupo de Docker Compose Support. */
  readonly dockerComposeGroupId: string;
  /** Grupo de Testcontainers. */
  readonly testcontainersGroupId: string;
}

/** Grupos que dependen de la forma de exponer las APIs (espejo de `ApiDependencyGroups`). */
export interface ApiDependencyGroups {
  /** Grupo de Spring Web Services; entra solo con SOAP. */
  readonly soapGroupId: string;
  /** Grupo de SpringDoc OpenAPI; documenta solo la API REST. */
  readonly openApiGroupId: string;
}

/** Estilo del catálogo de arquitecturas. */
export interface ArchitectureStyleInfo {
  /** Identificador. */
  readonly id: ArchitectureStyle;
  /** Nombre legible. */
  readonly label: string;
  /** Explicación breve. */
  readonly description: string;
  /** Si admite varios módulos de build. */
  readonly multiModule: boolean;
}

/** Reparto en módulos del catálogo de arquitecturas. */
export interface ModuleLayoutInfo {
  /** Identificador. */
  readonly id: ModuleLayout;
  /** Nombre legible. */
  readonly label: string;
}

/** Patrón de diseño con su compatibilidad por estilo. */
export interface DesignPatternInfo {
  /** Identificador. */
  readonly id: DesignPatternId;
  /** Nombre legible. */
  readonly label: string;
  /** Catálogo de origen. */
  readonly family: PatternFamily;
  /** Nombre legible del catálogo de origen. */
  readonly familyLabel: string;
  /** `false` si solo se documenta en el README y el ADR. */
  readonly generatesCode: boolean;
  /** Por qué no se puede elegir en algunos estilos, o `null`. */
  readonly reason: string | null;
  /** Relación con cada estilo. */
  readonly compatibility: Readonly<Record<ArchitectureStyle, Compatibility>>;
}

/** Respuesta de `GET /api/v1/architectures`. */
export interface ArchitectureCatalog {
  /** Estilos, en el orden en que se muestran. */
  readonly styles: readonly ArchitectureStyleInfo[];
  /** Repartos en módulos. */
  readonly layouts: readonly ModuleLayoutInfo[];
  /** Todos los patrones, en el orden del catálogo. */
  readonly patterns: readonly DesignPatternInfo[];
  /** Combinaciones canónicas, en orden; sin el campo, ninguna. */
  readonly combinations?: readonly CanonicalCombinationInfo[];
  /** Combinaciones tóxicas, en orden; sin el campo, ninguna. */
  readonly toxicCombinations?: readonly ToxicCombinationInfo[];
}

/** Combinación canónica de estilo y patrones (espejo de `ArchitectureCatalogResponse.Combination`). */
export interface CanonicalCombinationInfo {
  /** Identificador, por ejemplo `CRUD_COHESIVE`. */
  readonly id: string;
  /** Nombre legible. */
  readonly label: string;
  /** Fórmula, por ejemplo `Capas + Transaction Script + Spring Data + DTO`. */
  readonly formula: string;
  /** Cuándo conviene. */
  readonly whenToUse: string;
  /** Estilo que fija. */
  readonly style: ArchitectureStyle;
  /** Patrones opcionales que marca; los nativos los agrega el estilo. */
  readonly patterns: readonly DesignPatternId[];
}

/** Combinación tóxica de patrones (espejo de `ArchitectureCatalogResponse.Toxic`). */
export interface ToxicCombinationInfo {
  /** Identificador, por ejemplo `CQRS_ON_CRUD`. */
  readonly id: string;
  /** Nombre legible. */
  readonly label: string;
  /** Patrones que la forman. */
  readonly patterns: readonly DesignPatternId[];
  /** Por qué falla. */
  readonly problem: string;
  /** Qué hacer en su lugar. */
  readonly remedy: string;
}

/** Identidad del proyecto en la petición. */
export interface ProjectMetadataRequest {
  /** Organización, en minúsculas separadas por puntos. */
  readonly groupId: string;
  /** Nombre técnico, en minúsculas con guiones. */
  readonly artifactId: string;
  /** Nombre legible. */
  readonly name: string;
  /** Descripción; puede ir vacía. */
  readonly description: string;
}

/** Opciones de construcción en la petición. */
export interface BuildSettingsRequest {
  /** Herramienta de build. */
  readonly buildTool: BuildTool;
  /** Versión de Java. */
  readonly javaVersion: number;
  /** Formato de empaquetado. */
  readonly packaging: Packaging;
  /** Si usa la pila reactiva. */
  readonly reactive: boolean;
  /** Puerto HTTP de la aplicación generada. */
  readonly serverPort: number;
  /** Herramienta de contenedores; omitida equivale a ninguna. */
  readonly container?: ContainerRuntime;
  /** Cómo se exponen las APIs; omitida equivale a REST. */
  readonly apiStyle?: ApiStyle;
}

/** Arquitectura en la petición. */
export interface ArchitectureRequest {
  /** Estilo de arquitectura. */
  readonly style: ArchitectureStyle;
  /** Reparto en módulos. */
  readonly layout: ModuleLayout;
  /** Patrones opcionales elegidos; los nativos los agrega el servidor. */
  readonly patterns: readonly DesignPatternId[];
}

/** Extras de la generación. */
export interface GenerationOptions {
  /** Javadoc en español en cada clase, atributo y método. */
  readonly javadoc: boolean;
  /** Pruebas unitarias y, con base de datos, de integración. */
  readonly unitTests: boolean;
  /** Formato de los archivos de configuración. */
  readonly configFormat: ConfigFormat;
  /** Diagramas UML; omitida equivale a ninguno. */
  readonly diagrams?: readonly DiagramKind[];
  /** Colección Postman; omitida equivale a desactivada. */
  readonly postman?: PostmanOptions;
  /** Estilo del código Java; omitido equivale a records sin características. */
  readonly codeStyle?: CodeStyle;
  /** Estilo de las pruebas; omitido, o sin pruebas, equivale a ninguna opción. */
  readonly testStyle?: TestStyle;
}

/** Conexión a base de datos en la petición. */
export interface DatabaseConnectionRequest {
  /** Id del motor. */
  readonly engineId: string;
  /** Servidor; se ignora en bases embebidas. */
  readonly host: string | null;
  /** Puerto; se ignora en bases embebidas. */
  readonly port: number | null;
  /** Nombre de la base. */
  readonly databaseName: string;
  /** Usuario. */
  readonly username: string;
  /** Contraseña; puede ir vacía. */
  readonly password: string;
}

/** Emisor de tokens en la petición. */
export interface IssuerRequest {
  /** Servidor propio o proveedor externo. */
  readonly type: IssuerType;
  /** Id del proveedor; `null` con el servidor propio. */
  readonly providerId: string | null;
  /** Datos del proveedor por clave; vacío con el servidor propio. */
  readonly values: Readonly<Record<string, string>>;
}

/** Seguridad en la petición. */
export interface SecurityRequest {
  /** Método de autenticación de la API, o `null` si es pública. */
  readonly apiAuthenticationId: string | null;
  /** Método de inicio de sesión, o `null`. */
  readonly browserLoginId: string | null;
  /** Complementos elegidos. */
  readonly addOnIds: readonly string[];
  /** Emisor de tokens, o `null` si ningún método lo usa. */
  readonly issuer: IssuerRequest | null;
}

/** Cuerpo de `POST /api/v1/projects/plan`. */
export interface ProjectRequest {
  /** Identidad del proyecto. */
  readonly metadata: ProjectMetadataRequest;
  /** Opciones de construcción. */
  readonly build: BuildSettingsRequest;
  /** Estilo, reparto y patrones. */
  readonly architecture: ArchitectureRequest;
  /** Javadoc, pruebas, configuración, diagramas, Postman y estilos del código y de las pruebas. */
  readonly options: GenerationOptions;
  /** Ids de los grupos marcados (sin los de base de datos, del modelo, de contenedores ni de pruebas). */
  readonly dependencyGroupIds: readonly string[];
  /** Base de desarrollo, o `null` para trabajar en memoria. */
  readonly database: DatabaseConnectionRequest | null;
  /** Base de pruebas, o `null` para probar en memoria. */
  readonly testDatabase: DatabaseConnectionRequest | null;
  /** Versiones elegidas por clave `groupId:artifactId`; solo lo que cambió el usuario. */
  readonly versions: Readonly<Record<string, string>>;
  /** Seguridad elegida. */
  readonly security: SecurityRequest;
  /** Modelo de dominio. */
  readonly model: DomainModel;
}

/** Dependencia del plan con su versión final. */
export interface PlannedDependency {
  /** Nombre legible. */
  readonly name: string;
  /** groupId de Maven. */
  readonly groupId: string;
  /** artifactId de Maven. */
  readonly artifactId: string;
  /** Tipo de artefacto. */
  readonly kind: DependencyKind;
  /** Ámbito en Maven, o `null` si no es librería. */
  readonly mavenScope: MavenScope | null;
  /** Configuración en Gradle, o `null` si no es librería. */
  readonly gradleScope: GradleScope | null;
  /** Versión que se escribirá, o `null` si es gestionada. */
  readonly version: string | null;
  /** Si la versión la gestiona Spring Boot o un BOM. */
  readonly managed: boolean;
}

/** Conexión del plan, sin contraseña. */
export interface ConnectionSummary {
  /** Id del motor. */
  readonly engineId: string;
  /** URL JDBC final. */
  readonly jdbcUrl: string;
  /** Usuario. */
  readonly username: string;
}

/** Seguridad del plan (espejo de `SecurityPlanResponse`). */
export interface SecuritySummary {
  /** Nombre de la autenticación de la API, o `null`. */
  readonly apiAuthentication: string | null;
  /** Nombre del inicio de sesión, o `null`. */
  readonly browserLogin: string | null;
  /** Nombres de los complementos. */
  readonly addOns: readonly string[];
  /** Tipo de emisor, o `null`. */
  readonly issuerType: IssuerType | null;
  /** Nombre del proveedor, o `null`. */
  readonly providerName: string | null;
  /** URL del emisor, o `null`. */
  readonly issuerUri: string | null;
  /** Si el proyecto guarda usuarios. */
  readonly managesUsers: boolean;
  /** artifactId del segundo proyecto, o `null`. */
  readonly authorizationServerArtifactId: string | null;
  /** Puerto del segundo proyecto, o `null`. */
  readonly authorizationServerPort: number | null;
}

/** Respuesta de `POST /api/v1/projects/plan`. */
export interface ProjectPlan {
  /** groupId del proyecto. */
  readonly groupId: string;
  /** artifactId del proyecto. */
  readonly artifactId: string;
  /** Paquete raíz del código generado. */
  readonly basePackage: string;
  /** Versión de Spring Boot. */
  readonly springBootVersion: string;
  /** Arquitectura con los patrones nativos incluidos. */
  readonly architecture: ArchitectureRequest;
  /** Opciones de generación. */
  readonly options: GenerationOptions;
  /** Herramienta de contenedores. */
  readonly container: ContainerRuntime;
  /** Dónde guarda los datos al ejecutarse. */
  readonly persistence: Persistence;
  /** Dónde guardan los datos las pruebas. */
  readonly testPersistence: Persistence;
  /** Dependencias finales. */
  readonly dependencies: readonly PlannedDependency[];
  /** Base de desarrollo, o `null`. */
  readonly database: ConnectionSummary | null;
  /** Base de pruebas, o `null`. */
  readonly testDatabase: ConnectionSummary | null;
  /** Seguridad y segundo proyecto. */
  readonly security: SecuritySummary;
  /**
   * Tipos SQL que cambian en la base de pruebas porque su motor no tiene los
   * elegidos. El servidor siempre la envía; es opcional por compatibilidad.
   */
  readonly testDatabaseChanges?: readonly ModelIssue[];
  /**
   * Avisos sobre la arquitectura elegida: combinaciones tóxicas y estilos
   * excesivos para el modelo. No impiden generar; sin el campo, ninguno.
   */
  readonly architectureWarnings?: readonly ModelIssue[];
}