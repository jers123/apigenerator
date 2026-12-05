import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { CatalogApi } from '../../catalog/catalog-api';
import { BuildTool, Dependency, DependencyCategory, DependencyDefinition, DependencyGroup, ResolveRequest } from '../../catalog/catalog.models';
import { ChosenSecurityMechanism } from '../../security/security.models';
import { problemMessage } from '../../shared/problem-detail';
import { VersionApi } from '../../version/version-api';
import { ArtifactCoordinates, ArtifactVersions, coordinatesKey, sameArtifacts } from '../../version/version.models';
import { DEFAULT_API_STYLE, hasRestApi, hasSoapApi } from '../api-style';
import { DependenciesForm } from '../project-form';
import { ApiDependencyGroups, ApiStyle, ContainerDependencyGroups, TestDependencyGroups, TestFeature } from '../project.models';
import { testFeatureOption } from '../test-style';

/** Grupos de una misma categoría, tal como se muestran en pantalla. */
interface CategorySection {
  /** Categoría de los grupos. */
  readonly category: DependencyCategory;
  /** Nombre legible de la categoría. */
  readonly label: string;
  /** Grupos de la categoría, en el orden del catálogo. */
  readonly groups: readonly DependencyGroup[];
}

/** Categorías que decide la herramienta de build y no se muestran como casillas. */
const BUILD_TOOL_CATEGORIES: ReadonlySet<DependencyCategory> = new Set<DependencyCategory>(['MAVEN', 'GRADLE']);

/**
 * Compara dos listas de ids, para no repetir cálculos cuando no cambian.
 * @param a lista anterior
 * @param b lista nueva
 * @returns `true` si tienen los mismos ids en el mismo orden
 */
function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

/**
 * Paso "Dependencias" del asistente: grupos, versiones y vista previa en vivo
 * de las dependencias finales que calcula el servidor.
 *
 * Los drivers los decide el paso "Bases de datos", las librerías de
 * seguridad el paso "Seguridad", los grupos de persistencia y validación el
 * paso "Modelo", los de contenedores el contenedor elegido en "Proyecto" y
 * los de suite y cobertura el estilo de las pruebas en "Opciones": aquí se
 * muestran bloqueados y no se guardan en el formulario. Los grupos de
 * contenedores y de pruebas siempre están bloqueados y se marcan cuando
 * aplican, igual que Spring Security. Spring Web Services también está
 * siempre bloqueado y se marca con una API SOAP; SpringDoc se bloquea si el
 * proyecto solo tiene SOAP y, con REST y SOAP, aclara que documenta solo la
 * API REST. Sin base de desarrollo, los grupos que la necesitan quedan
 * bloqueados. Si el formulario viene de un borrador,
 * arranca con sus grupos y versiones en lugar de los del catálogo.
 */
@Component({
  imports: [MatCheckboxModule, MatFormFieldModule, MatProgressBarModule, MatSelectModule],
  selector: 'app-dependency-step',
  styleUrl: './dependency-step.css',
  templateUrl: './dependency-step.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DependencyStep {
  /** Formulario del paso. */
  readonly form = input.required<DependenciesForm>();

  /** Herramienta de build elegida en el paso "Proyecto". */
  readonly buildTool = input.required<BuildTool>();

  /** Modo reactivo elegido en el paso "Proyecto". */
  readonly reactive = input.required<boolean>();

  /** Grupo del driver de la base de desarrollo, o `null` si no hay. */
  readonly databaseDriver = input<string | null>(null);

  /** Grupo del driver de la base de pruebas, o `null` si no hay. */
  readonly testDatabaseDriver = input<string | null>(null);

  /** Dependencias base de seguridad, que entran si hay algún método elegido. */
  readonly securityBase = input<readonly DependencyDefinition[]>([]);

  /** Métodos elegidos en el paso "Seguridad", con sus dependencias propias. */
  readonly securityMechanisms = input<readonly ChosenSecurityMechanism[]>([]);

  /** Coordenadas `groupId:artifactId` de todas las librerías de seguridad. */
  readonly securityArtifacts = input<readonly string[]>([]);

  /** Grupos que agrega el paso "Modelo". */
  readonly modelGroupIds = input<readonly string[]>([]);

  /** Ids de los grupos de contenedores, o `null` mientras no llegan. */
  readonly containerGroups = input<ContainerDependencyGroups | null>(null);

  /** Grupos de contenedores que entran por lo elegido. */
  readonly containerGroupIds = input<readonly string[]>([]);

  /** Módulo de Testcontainers del motor de pruebas, o `null`. */
  readonly testcontainersModule = input<string | null>(null);

  /** Ids de los grupos de suite y de cobertura, o `null` mientras no llegan. */
  readonly testGroups = input<TestDependencyGroups | null>(null);

  /** Grupos de las pruebas que entran por el estilo elegido. */
  readonly testGroupIds = input<readonly string[]>([]);

  /** Ids de los grupos de Spring Web Services y de SpringDoc, o `null` mientras no llegan. */
  readonly apiGroups = input<ApiDependencyGroups | null>(null);

  /** Forma de exponer las APIs elegida en el paso "Proyecto". */
  readonly apiStyle = input<ApiStyle>(DEFAULT_API_STYLE);

  /** Cliente de la API del catálogo. */
  private readonly catalogApi = inject(CatalogApi);

  /** Cliente de la API de versiones. */
  private readonly versionApi = inject(VersionApi);

  /** Catálogo cargado al abrir el asistente. */
  protected readonly catalog = rxResource({ stream: () => this.catalogApi.getCatalog() });

  /** Grupos del catálogo, o vacía mientras carga o si falló. */
  private readonly catalogGroups = computed<readonly DependencyGroup[]>(() =>
    this.catalog.hasValue() ? this.catalog.value().groups : [],
  );

  /** Si el proyecto tiene base de datos de desarrollo. */
  protected readonly hasDatabase = computed(() => this.databaseDriver() !== null);

  /** Si se eligió algún método de seguridad. */
  protected readonly securityEnabled = computed(() => this.securityMechanisms().length > 0);

  /** Librerías de seguridad que entran: la base y las propias de cada método, sin repetir. */
  protected readonly securityLibraries = computed<readonly DependencyDefinition[]>(() => {
    if (!this.securityEnabled()) {
      return [];
    }
    const unique = new Map<string, DependencyDefinition>();
    const all = [...this.securityBase(), ...this.securityMechanisms().flatMap((mechanism) => mechanism.dependencies)];
    for (const dependency of all) {
      if (!unique.has(coordinatesKey(dependency))) {
        unique.set(coordinatesKey(dependency), dependency);
      }
    }
    return [...unique.values()];
  });

  /** Librerías de seguridad, para buscar rápido. */
  private readonly securityArtifactSet = computed(() => new Set(this.securityArtifacts()));

  /** Grupos del modelo, para buscar rápido. */
  private readonly modelGroupSet = computed(() => new Set(this.modelGroupIds()));

  /** Drivers de las bases elegidas, sin repetir y ordenados. */
  private readonly driverGroupIds = computed<readonly string[]>(
    () =>
      [...new Set([this.databaseDriver(), this.testDatabaseDriver()].filter((id): id is string => id !== null))].sort(),
    { equal: sameIds },
  );

  /** Grupo de Spring Web Services si el proyecto tiene API SOAP; si no, ninguno. */
  private readonly apiGroupIds = computed<readonly string[]>(
    () => {
      const groups = this.apiGroups();
      return groups !== null && hasSoapApi(this.apiStyle()) ? [groups.soapGroupId] : [];
    },
    { equal: sameIds },
  );

  /**
   * Grupos que entran solos: drivers y grupos del modelo, de contenedores, de
   * pruebas y de la API, sin repetir y ordenados.
   */
  private readonly includedGroupIds = computed<readonly string[]>(
    () => [...new Set([
      ...this.driverGroupIds(), ...this.modelGroupIds(), ...this.containerGroupIds(), ...this.testGroupIds(),
      ...this.apiGroupIds(),
    ])].sort(),
    { equal: sameIds },
  );

  /**
   * Grupos que marcó el usuario. Cuando llega el catálogo empieza con los
   * del borrador, si el formulario viene de uno, o con los marcados por
   * defecto. Los bloqueados se conservan aquí, pero no cuentan.
   */
  protected readonly selectedGroups = linkedSignal<ReadonlySet<string>>(() => {
    const form = this.form();
    const choosable = this.catalogGroups().filter((group) => this.isChoosable(group));
    if (form.controls.fromDraft.value) {
      const saved = new Set(form.controls.groupIds.value);
      return new Set(choosable.filter((group) => saved.has(group.id)).map((group) => group.id));
    }
    return new Set(choosable.filter((group) => group.selectedByDefault).map((group) => group.id));
  });

  /** Grupos marcados que cuentan: sin bloqueados, en el orden del catálogo. */
  private readonly chosenGroupIds = computed<readonly string[]>(
    () =>
      this.catalogGroups()
        .filter((group) => this.selectedGroups().has(group.id) && this.isChoosable(group) && !this.isLocked(group))
        .map((group) => group.id),
    { equal: sameIds },
  );

  /** Secciones visibles, en el orden del catálogo y sin las categorías de herramienta de build. */
  protected readonly sections = computed<readonly CategorySection[]>(() => {
    const byCategory = new Map<DependencyCategory, DependencyGroup[]>();
    for (const group of this.catalogGroups()) {
      if (!BUILD_TOOL_CATEGORIES.has(group.category)) {
        byCategory.set(group.category, [...(byCategory.get(group.category) ?? []), group]);
      }
    }
    return [...byCategory].map(([category, groups]) => ({ category, label: groups[0].categoryLabel, groups }));
  });

  /** Petición al servidor: grupos marcados más los que entran solos; `undefined` sin catálogo. */
  private readonly resolveRequest = computed<ResolveRequest | undefined>(() =>
    this.catalog.hasValue()
      ? {
          groupIds: [...new Set([...this.chosenGroupIds(), ...this.includedGroupIds()])].sort(),
          buildTool: this.buildTool(),
          reactive: this.reactive(),
        }
      : undefined,
  );

  /** Dependencias finales calculadas por el servidor. */
  protected readonly resolution = rxResource({
    params: () => this.resolveRequest(),
    stream: ({ params }) => this.catalogApi.resolve(params),
  });

  /** Últimas dependencias resueltas; conserva las anteriores mientras llegan las nuevas. */
  protected readonly resolvedDependencies = linkedSignal<readonly Dependency[] | undefined, readonly Dependency[]>({
    source: () => (this.resolution.hasValue() ? this.resolution.value().dependencies : undefined),
    computation: (dependencies, previous) => dependencies ?? previous?.value ?? [],
  });

  /** Artefactos cuya versión se puede elegir: todos menos los que siguen al parent. */
  private readonly versionTargets = computed<readonly ArtifactCoordinates[]>(
    () =>
      this.resolvedDependencies()
        .filter((dependency) => !dependency.followsSpringBoot)
        .map(({ groupId, artifactId }) => ({ groupId, artifactId })),
    { equal: sameArtifacts },
  );

  /** Versiones publicadas en Maven Central. */
  protected readonly versions = rxResource({
    params: () => (this.versionTargets().length > 0 ? { artifacts: this.versionTargets() } : undefined),
    stream: ({ params }) => this.versionApi.lookup(params),
  });

  /** Versiones por artefacto; conserva las anteriores mientras llega una consulta. */
  private readonly versionsByKey = linkedSignal<readonly ArtifactVersions[] | undefined, ReadonlyMap<string, ArtifactVersions>>({
    source: () => (this.versions.hasValue() ? this.versions.value().artifacts : undefined),
    computation: (artifacts, previous) =>
      artifacts ? new Map(artifacts.map((artifact) => [coordinatesKey(artifact), artifact])) : (previous?.value ?? new Map()),
  });

  /**
   * Versiones que eligió el usuario, por clave `groupId:artifactId`. Empieza
   * con las del formulario, que en un borrador son las guardadas.
   */
  private readonly chosenVersions = linkedSignal<ReadonlyMap<string, string>>(
    () => new Map(Object.entries(this.form().controls.versions.getRawValue())),
  );

  /** Versión de Spring Boot del proyecto: la del parent. */
  protected readonly springBootVersion = computed(() => {
    const parent = this.resolvedDependencies().find((dependency) => dependency.kind === 'PARENT');
    return parent ? this.versionOf(parent) : null;
  });

  /**
   * Versiones que se envían al servidor: solo las que cambió el usuario,
   * distintas de la del catálogo y de artefactos que siguen en el proyecto.
   */
  private readonly overrides = computed<Readonly<Record<string, string>>>(() => {
    const result: Record<string, string> = {};
    for (const dependency of this.resolvedDependencies()) {
      const chosen = this.chosenVersions().get(coordinatesKey(dependency));
      if (!dependency.followsSpringBoot && chosen && chosen !== dependency.version) {
        result[coordinatesKey(dependency)] = chosen;
      }
    }
    return result;
  });

  /** Mensaje del último error, o `null`. */
  protected readonly errorMessage = computed(() => {
    const error = this.catalog.error() ?? this.resolution.error() ?? this.versions.error();
    return error ? problemMessage(error) : null;
  });

  /**
   * Mantiene el formulario al día con lo que se ve en pantalla. Los grupos se
   * escriben cuando llegó el catálogo y las versiones cuando llegó la
   * resolución, para no borrar lo que trae un borrador mientras se carga.
   */
  constructor() {
    effect(() => {
      const form = this.form();
      if (this.catalog.hasValue()) {
        form.controls.groupIds.setValue(this.chosenGroupIds());
      }
      if (this.resolution.hasValue()) {
        form.controls.versions.setValue(this.overrides());
      }
    });
  }

  /**
   * Indica si un grupo se elige con casilla: ni de build ni de base de datos.
   * @param group grupo del catálogo
   * @returns `true` si el usuario puede marcarlo en algún caso
   */
  private isChoosable(group: DependencyGroup): boolean {
    return !BUILD_TOOL_CATEGORIES.has(group.category) && group.category !== 'DATABASE';
  }

  /**
   * Indica si un grupo lo agrega el paso "Modelo".
   * @param group grupo del catálogo
   * @returns `true` si el modelo lo necesita
   */
  private isModelGroup(group: DependencyGroup): boolean {
    return this.modelGroupSet().has(group.id);
  }

  /**
   * Indica si un grupo es de los que agregan los contenedores.
   * @param group grupo del catálogo
   * @returns `true` para Docker Compose y Testcontainers, apliquen o no
   */
  private isContainerGroup(group: DependencyGroup): boolean {
    const groups = this.containerGroups();
    return groups !== null && (group.id === groups.dockerComposeGroupId || group.id === groups.testcontainersGroupId);
  }

  /**
   * Indica si un grupo es de los que agrega el estilo de las pruebas.
   * @param group grupo del catálogo
   * @returns `true` para la suite y la cobertura, apliquen o no
   */
  private isTestGroup(group: DependencyGroup): boolean {
    const groups = this.testGroups();
    return groups !== null && (group.id === groups.suiteGroupId || group.id === groups.coverageGroupId);
  }

  /**
   * Indica si un grupo es el de Spring Web Services.
   * @param group grupo del catálogo
   * @returns `true` si es el grupo que agrega la API SOAP, aplique o no
   */
  private isSoapGroup(group: DependencyGroup): boolean {
    return group.id === this.apiGroups()?.soapGroupId;
  }

  /**
   * Indica si un grupo es el de SpringDoc OpenAPI.
   * @param group grupo del catálogo
   * @returns `true` si es el grupo que documenta la API REST
   */
  private isOpenApiGroup(group: DependencyGroup): boolean {
    return group.id === this.apiGroups()?.openApiGroupId;
  }

  /**
   * Indica si un grupo trae alguna librería del catálogo de seguridad.
   * @param group grupo del catálogo
   * @returns `true` si alguno de sus artefactos es de seguridad
   */
  private hasSecurityArtifacts(group: DependencyGroup): boolean {
    return [...group.standardDependencies, ...group.reactiveDependencies]
      .some((dependency) => this.securityArtifactSet().has(coordinatesKey(dependency)));
  }

  /**
   * Indica si la casilla de un grupo está bloqueada.
   * @param group grupo del catálogo
   * @returns `true` para los de base de datos, de contenedores, de pruebas,
   *   Spring Web Services, SpringDoc sin API REST, los del modelo, los que
   *   traen librerías de seguridad y, sin base de desarrollo, los que la
   *   necesitan
   */
  protected isLocked(group: DependencyGroup): boolean {
    return (
      group.category === 'DATABASE' ||
      this.isContainerGroup(group) ||
      this.isTestGroup(group) ||
      this.isSoapGroup(group) ||
      (this.isOpenApiGroup(group) && !hasRestApi(this.apiStyle())) ||
      this.isModelGroup(group) ||
      this.hasSecurityArtifacts(group) ||
      (group.requiresDatabase && !this.hasDatabase())
    );
  }

  /**
   * Indica si un grupo entra en el proyecto.
   * @param group grupo del catálogo
   * @returns los drivers, si son de una base elegida; los de contenedores,
   *   de pruebas y Spring Web Services, si aplican; los del modelo, siempre;
   *   los demás, si están marcados y no bloqueados
   */
  protected isChecked(group: DependencyGroup): boolean {
    if (group.category === 'DATABASE') {
      return this.driverGroupIds().includes(group.id);
    }
    if (this.isContainerGroup(group)) {
      return this.containerGroupIds().includes(group.id);
    }
    if (this.isTestGroup(group)) {
      return this.testGroupIds().includes(group.id);
    }
    if (this.isSoapGroup(group)) {
      return this.apiGroupIds().includes(group.id);
    }
    if (this.isModelGroup(group)) {
      return true;
    }
    return !this.isLocked(group) && this.selectedGroups().has(group.id);
  }

  /**
   * Explicación de por qué un grupo está bloqueado.
   * @param group grupo del catálogo
   * @returns el motivo, o `null` si no está bloqueado
   */
  protected lockReason(group: DependencyGroup): string | null {
    if (group.category === 'DATABASE') {
      return this.driverGroupIds().includes(group.id)
        ? 'Incluido por la base de datos elegida.'
        : 'Se agrega al elegir este motor en «Bases de datos».';
    }
    if (this.isContainerGroup(group)) {
      return this.containerReason(group);
    }
    if (this.isTestGroup(group)) {
      return this.testReason(group);
    }
    if (this.isSoapGroup(group)) {
      return this.apiGroupIds().includes(group.id)
        ? 'Incluido por la API SOAP elegida en «Proyecto»: publica los endpoints y el WSDL.'
        : 'Se agrega al elegir SOAP o «REST y SOAP» en «Proyecto».';
    }
    if (this.isOpenApiGroup(group) && !hasRestApi(this.apiStyle())) {
      return 'Documenta solo la API REST, y el proyecto solo tiene SOAP, que se describe con su WSDL: '
        + 'elige «REST y SOAP» en «Proyecto» para usarlo.';
    }
    if (this.isModelGroup(group)) {
      return 'Incluido por el modelo: lo necesitan sus entidades o sus validaciones.';
    }
    if (this.hasSecurityArtifacts(group)) {
      return 'Trae librerías de seguridad: se eligen en «Seguridad».';
    }
    return group.requiresDatabase && !this.hasDatabase() ? 'Necesita una base de datos de desarrollo.' : null;
  }

  /**
   * Aclaración de un grupo que se puede elegir pero sirve solo a una parte
   * del proyecto.
   * @param group grupo del catálogo
   * @returns con REST y SOAP, que SpringDoc documenta solo la API REST; si
   *   no, `null`
   */
  protected groupNote(group: DependencyGroup): string | null {
    return this.isOpenApiGroup(group) && this.apiStyle() === 'REST_AND_SOAP'
      ? 'Solo para la API REST: la API SOAP se describe con su WSDL.'
      : null;
  }

  /**
   * Motivo de un grupo de contenedores, según aplique o no.
   * @param group grupo de Docker Compose o de Testcontainers
   * @returns la explicación
   */
  private containerReason(group: DependencyGroup): string {
    const compose = group.id === this.containerGroups()?.dockerComposeGroupId;
    if (!this.containerGroupIds().includes(group.id)) {
      return compose
        ? 'Se agrega al elegir Docker o Podman en «Proyecto» con una base de desarrollo con servidor.'
        : 'Se agrega al elegir Docker o Podman en «Proyecto» con una base de pruebas con servidor.';
    }
    if (compose) {
      return 'Incluido por Docker o Podman: levanta la base de desarrollo al ejecutar en desarrollo.';
    }
    const module = this.testcontainersModule();
    return 'Incluido por Docker o Podman: las pruebas de integración levantan la base de pruebas en un contenedor'
      + (module ? `; agrega también ${module}.` : '.');
  }

  /**
   * Motivo de un grupo de las pruebas, según aplique o no, con el nombre de
   * la opción que lo agrega.
   * @param group grupo de la suite o de la cobertura
   * @returns la explicación
   */
  private testReason(group: DependencyGroup): string {
    const feature: TestFeature = group.id === this.testGroups()?.suiteGroupId ? 'SUITE' : 'COVERAGE';
    const label = testFeatureOption(feature).label;
    return this.testGroupIds().includes(group.id)
      ? `Incluido por «${label}» en «Estilo de las pruebas», en Opciones.`
      : `Se agrega al marcar «${label}» en «Estilo de las pruebas», en Opciones, con las pruebas activadas.`;
  }

  /**
   * Marca o desmarca un grupo.
   * @param id id del grupo
   * @param checked nuevo estado de la casilla
   */
  protected toggleGroup(id: string, checked: boolean): void {
    this.selectedGroups.update((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  /**
   * Dependencias de un grupo en el modo actual.
   * @param group grupo del catálogo
   * @returns las reactivas en modo reactivo; si no, las estándar
   */
  protected visibleDependencies(group: DependencyGroup): readonly Dependency[] {
    return this.reactive() ? group.reactiveDependencies : group.standardDependencies;
  }

  /**
   * Ámbito de una dependencia según la herramienta de build.
   * @param dependency dependencia del resultado o del paso "Seguridad"
   * @returns el scope de Maven o la configuración de Gradle; si no es librería, su tipo
   */
  protected scopeOf(dependency: Pick<Dependency, 'mavenScope' | 'gradleScope' | 'kind'>): string {
    const scope = this.buildTool() === 'MAVEN' ? dependency.mavenScope : dependency.gradleScope;
    return scope ?? dependency.kind;
  }

  /**
   * Versiones publicadas de una dependencia.
   * @param dependency dependencia del resultado
   * @returns su resultado de Maven Central, o `undefined` si aún no llegó
   */
  protected versionsOf(dependency: Dependency): ArtifactVersions | undefined {
    return this.versionsByKey().get(coordinatesKey(dependency));
  }

  /**
   * Versión vigente: la elegida por el usuario o, si no, la del catálogo.
   * @param dependency dependencia del resultado
   * @returns la versión, o `null` si la gestiona Spring Boot o un BOM
   */
  protected versionOf(dependency: Dependency): string | null {
    return this.chosenVersions().get(coordinatesKey(dependency)) ?? dependency.version;
  }

  /**
   * Opciones del desplegable: las publicadas y, si faltan, la del catálogo y la elegida.
   * @param dependency dependencia del resultado
   * @param info versiones publicadas
   * @returns versiones a ofrecer, sin la opción "Gestionada"
   */
  protected versionOptions(dependency: Dependency, info: ArtifactVersions): readonly string[] {
    const options = [...info.versions];
    for (const extra of [this.versionOf(dependency), dependency.version]) {
      if (extra && !options.includes(extra)) {
        options.unshift(extra);
      }
    }
    return options;
  }

  /**
   * Registra la versión elegida; `null` vuelve a "Gestionada por Spring Boot".
   * @param dependency dependencia del resultado
   * @param version versión elegida, o `null`
   */
  protected chooseVersion(dependency: Dependency, version: string | null): void {
    this.chosenVersions.update((current) => {
      const next = new Map(current);
      if (version === null) {
        next.delete(coordinatesKey(dependency));
      } else {
        next.set(coordinatesKey(dependency), version);
      }
      return next;
    });
  }
}