import { StepperSelectionEvent } from "@angular/cdk/stepper";
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from "@angular/core";
import { rxResource, takeUntilDestroyed, toObservable, toSignal } from "@angular/core/rxjs-interop";
import { ReactiveFormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { MatButtonToggleModule } from "@angular/material/button-toggle";
import { MatCheckboxModule } from "@angular/material/checkbox";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatSelectModule } from "@angular/material/select";
import { MatSlideToggleModule } from "@angular/material/slide-toggle";
import { MatStepperModule } from "@angular/material/stepper";
import { catchError, map, Observable, of, pairwise, scan, startWith, switchMap } from "rxjs";
import { CatalogApi } from "../../catalog/catalog-api";
import { DependencyGroup } from "../../catalog/catalog.models";
import { DatabaseApi } from "../../database/database-api";
import { DatabaseEngine } from "../../database/database.models";
import { driverIssue, DriverIssues, DriverSupport, driverSupports, NO_DRIVER } from "../../database/driver-support";
import { ModelApi } from "../../model/model-api";
import { applySqlTypes, ModelForm, toDomainModel } from "../../model/model-form";
import { ModelIssue, SqlTypeFit } from "../../model/model.models";
import { hasExplicitSqlTypes } from "../../model/sql-type-choices";
import { apiStyleAllowed, apiStyleOption, fitApiStyle, REACTIVE_SOAP_NOTICE, REACTIVE_SOAP_REASON } from "../api-style";
import { ApiStyleNote } from "../api-style-note/api-style-note";
import { ArchitectureStep } from "../architecture-step/architecture-step";
import { CodeStyleContext } from "../code-style";
import { DatabaseStep } from "../database-step/database-step";
import { DependencyStep } from "../dependency-step/dependency-step";
import { JavaCodeStyle } from "../java-code-style/java-code-style";
import { ModelStep } from "../model-step/model-step";
import { ProjectApi } from "../project-api";
import { basePackageOf, codeStyleContext, ConnectionForm, containerDependencies, ContainerDependencies, enginesWithoutSequences, JAVA_VERSIONS, modelDependencyGroupIds, ProjectForm, testStyleContext, toPlanRequest } from "../project-form";
import { ProjectSummary } from "../project-summary/project-summary";
import { API_STYLES, ApiDependencyGroups, ApiStyle, CONTAINER_RUNTIMES, ContainerDependencyGroups, DIAGRAM_KINDS, DiagramKind, DiagramKindOption, ProjectRequest, TestDependencyGroups } from "../project.models";
import { NO_SECURITY_DEPENDENCIES, SecurityDependencies, SecurityStep } from "../security-step/security-step";
import { fitTestStyle, testDependencyGroupIds, TestStyleContext } from "../test-style";
import { TestStyleOptions } from "../test-style-options/test-style-options";

/** Etiqueta del último paso; al llegar a él se calcula el plan. */
const SUMMARY_LABEL = 'Resumen';

/** Ajuste de tipos SQL que llegó para un formulario del modelo. */
interface FittedModel {
  /** Formulario al que se aplica. */
  readonly form: ModelForm;
  /** Modelo ajustado y cambios. */
  readonly fit: SqlTypeFit;
}

/**
 * Compara dos listas de textos, para no avisar a los pasos si no cambian.
 * @param a lista anterior
 * @param b lista nueva
 * @returns `true` si tienen los mismos textos en el mismo orden
 */
function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

/**
 * Compara los problemas de los drivers, para no avisar si no cambian.
 * @param a problemas anteriores
 * @param b problemas nuevos
 * @returns `true` si son los mismos
 */
function sameIssues(a: DriverIssues, b: DriverIssues): boolean {
  return a.database === b.database && a.testDatabase === b.testDatabase;
}

/**
 * Compara lo que agregan los contenedores, para no avisar si no cambia.
 * @param a valor anterior
 * @param b valor nuevo
 * @returns `true` si tienen los mismos grupos y el mismo módulo
 */
function sameContainerDependencies(a: ContainerDependencies, b: ContainerDependencies): boolean {
  return sameIds(a.groupIds, b.groupIds) && a.testcontainersModule === b.testcontainersModule;
}

/**
 * Compara lo que decide el estilo del código, para no revisarlo si no cambia.
 * @param a valor anterior
 * @param b valor nuevo
 * @returns `true` si tienen la misma versión, pila, contenedor y Javadoc
 */
function sameCodeStyleContext(a: CodeStyleContext, b: CodeStyleContext): boolean {
  return a.javaVersion === b.javaVersion && a.reactive === b.reactive && a.container === b.container
    && a.javadoc === b.javadoc;
}

/**
 * Compara lo que decide el estilo de las pruebas, para no revisarlo si no cambia.
 * @param a valor anterior
 * @param b valor nuevo
 * @returns `true` si todos sus datos son iguales
 */
function sameTestStyleContext(a: TestStyleContext, b: TestStyleContext): boolean {
  return a.unitTests === b.unitTests && a.entities === b.entities && a.validations === b.validations
    && a.integrationTests === b.integrationTests && a.dates === b.dates
    && a.springBootVersion === b.springBootVersion;
}

/**
 * Versión de Spring Boot del proyecto: la elegida para el parent o, si no
 * se cambió, la del catálogo.
 * @param groups grupos del catálogo
 * @param versions versiones elegidas en el paso "Dependencias", por clave `groupId:artifactId`
 * @returns la versión, o `null` si el catálogo no tiene parent con versión
 */
function springBootVersionOf(groups: readonly DependencyGroup[],
                             versions: Readonly<Record<string, string>>): string | null {
  const parent = groups.flatMap((group) => group.standardDependencies)
    .find((dependency) => dependency.kind === 'PARENT');
  return parent ? (versions[`${parent.groupId}:${parent.artifactId}`] ?? parent.version) : null;
}

/**
 * Asistente por pasos para armar un proyecto. Edita el formulario que
 * recibe; no se puede avanzar con un paso inválido. Al llegar al resumen,
 * se envía al servidor lo que aplica para calcular el plan.
 *
 * Revisa que el driver de cada base sirva para el proyecto: todo proyecto
 * necesita JDBC y uno reactivo, además, R2DBC. El problema se muestra en el
 * paso "Bases de datos", que no deja avanzar, y en el paso "Proyecto".
 *
 * Al cambiar el motor de desarrollo, ajusta los tipos SQL elegidos en el
 * modelo al motor nuevo y muestra los cambios en el paso "Modelo".
 *
 * La forma de exponer las APIs (REST, SOAP o las dos) se elige en
 * "Proyecto". SOAP usa Spring Web Services, que solo funciona con Spring
 * MVC: en un proyecto reactivo se bloquea con su motivo y, si ya estaba
 * elegido, al activar «Reactivo» vuelve a REST con un aviso. Con SOAP,
 * "Dependencias" muestra Spring Web Services incluido y, sin REST, bloquea
 * SpringDoc; "Modelo" y la colección Postman de "Opciones" explican qué
 * cambia en los errores, las operaciones y las peticiones.
 *
 * El contenedor se elige en "Proyecto" para que "Dependencias" ya sepa qué
 * grupos de contenedores entran. En "Opciones", los diagramas que usan
 * tipos SQL necesitan una base de desarrollo y la colección Postman, alguna
 * entidad: si falta, quedan deshabilitados con su motivo.
 *
 * El estilo del código Java se elige en "Proyecto", junto a la versión: lo
 * que deja de servir al cambiar la versión, la pila, el contenedor o el
 * Javadoc se desmarca y se bloquea.
 *
 * El estilo de las pruebas se elige en "Opciones", con las pruebas
 * activadas: lo que no aplica al modelo, a la base de desarrollo o a la
 * versión de Spring Boot del paso "Dependencias" se ve bloqueado, y el plan
 * no lo envía. La suite y la cobertura que aplican se muestran incluidas en
 * "Dependencias".
 */
@Component({
  imports: [ReactiveFormsModule, MatButtonModule, MatButtonToggleModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatSlideToggleModule, MatStepperModule, ArchitectureStep, DatabaseStep, SecurityStep, ModelStep, DependencyStep, ProjectSummary, JavaCodeStyle, TestStyleOptions, ApiStyleNote],
  selector: 'app-project-wizard',
  styleUrl: './project-wizard.css',
  templateUrl: './project-wizard.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectWizard {
  /** Formulario de todos los pasos: nuevo o llenado desde un borrador. */
  readonly form = input.required<ProjectForm>();

  /** Versiones de Java que se ofrecen. */
  protected readonly javaVersions = JAVA_VERSIONS;

  /** Herramientas de contenedores que se ofrecen. */
  protected readonly containerRuntimes = CONTAINER_RUNTIMES;

  /** Formas de exponer las APIs que se ofrecen. */
  protected readonly apiStyles = API_STYLES;

  /** Por qué SOAP no se puede elegir en un proyecto reactivo. */
  protected readonly reactiveSoapReason = REACTIVE_SOAP_REASON;

  /** Aviso de que activar «Reactivo» cambió la forma de exponer las APIs a REST, o `null`. */
  protected readonly apiStyleNotice = signal<string | null>(null);

  /** Diagramas que se ofrecen. */
  protected readonly diagramKinds = DIAGRAM_KINDS;

  /** Etiqueta del paso de resumen, para la plantilla. */
  protected readonly summaryLabel = SUMMARY_LABEL;

  /** Cliente de la API del modelo. */
  private readonly modelApi = inject(ModelApi);

  /** Cliente de la API de motores. */
  private readonly databaseApi = inject(DatabaseApi);

  /** Cliente de la API del catálogo, para los grupos de driver y el parent. */
  private readonly catalogApi = inject(CatalogApi);

  /** Cliente de la API del proyecto, para los grupos de contenedores, de pruebas y de la API. */
  private readonly projectApi = inject(ProjectApi);

  /** Petición que se muestra en el resumen; se arma al llegar a ese paso. */
  protected readonly planRequest = signal<ProjectRequest | null>(null);

  /** Base, métodos y librerías que informa el paso "Seguridad", para el paso "Dependencias". */
  protected readonly securityDependencies = signal<SecurityDependencies>(NO_SECURITY_DEPENDENCIES);

  /** Si el paso "Modelo" permite avanzar. */
  protected readonly modelValid = signal(true);

  /** Tipos SQL del modelo que cambiaron con el último cambio de motor de desarrollo. */
  protected readonly sqlTypeChanges = signal<readonly ModelIssue[]>([]);

  /** Grupos que el modelo agrega solos, configurados en el servidor. */
  private readonly modelGroups = rxResource({ stream: () => this.modelApi.dependencyGroups() });

  /** Grupos que agregan los contenedores, configurados en el servidor. */
  private readonly containerGroups = rxResource({ stream: () => this.projectApi.containerGroups() });

  /** Grupos que agrega el estilo de las pruebas, configurados en el servidor. */
  private readonly testGroups = rxResource({ stream: () => this.projectApi.testGroups() });

  /** Grupos de Spring Web Services y de SpringDoc, configurados en el servidor. */
  private readonly apiGroups = rxResource({ stream: () => this.projectApi.apiGroups() });

  /** Motores registrados, para saber cuáles tienen secuencias, su driver, sus tipos SQL y su módulo de Testcontainers. */
  private readonly engines = rxResource({ stream: () => this.databaseApi.list() });

  /** Catálogo, para saber qué drivers tiene cada motor y cuál es el parent de Spring Boot. */
  private readonly catalog = rxResource({ stream: () => this.catalogApi.getCatalog() });

  /** Motores, o vacía mientras carga. */
  private readonly engineList = computed<readonly DatabaseEngine[]>(() =>
    this.engines.hasValue() ? this.engines.value() : [],
  );

  /** Ids de los grupos de contenedores, o `null` mientras cargan. */
  protected readonly containerGroupIdsConfig = computed<ContainerDependencyGroups | null>(() =>
    this.containerGroups.hasValue() ? this.containerGroups.value() : null,
  );

  /** Ids de los grupos de suite y de cobertura, o `null` mientras cargan. */
  protected readonly testGroupsConfig = computed<TestDependencyGroups | null>(() =>
    this.testGroups.hasValue() ? this.testGroups.value() : null,
  );

  /** Ids de los grupos de Spring Web Services y de SpringDoc, o `null` mientras cargan. */
  protected readonly apiGroupsConfig = computed<ApiDependencyGroups | null>(() =>
    this.apiGroups.hasValue() ? this.apiGroups.value() : null,
  );

  /** Se incrementa con cada cambio del formulario. */
  private readonly formChanges = toSignal(
    toObservable(this.form).pipe(
      switchMap((form) => form.valueChanges.pipe(startWith(null))),
      scan((count) => count + 1, 0),
    ),
    { initialValue: 0 },
  );

  /** Grupos que el modelo agrega, para bloquearlos en el paso "Dependencias". */
  protected readonly modelGroupIds = computed<readonly string[]>(
    () => {
      this.formChanges();
      const form = this.form();
      const groups = this.modelGroups.hasValue() ? this.modelGroups.value() : null;
      return modelDependencyGroupIds(
        toDomainModel(form.controls.model),
        form.controls.databases.controls.useDatabase.value,
        groups,
      );
    },
    { equal: sameIds },
  );

  /** Grupos y módulo que agregan Docker o Podman, para el paso "Dependencias". */
  protected readonly containerDependencies = computed<ContainerDependencies>(
    () => {
      this.formChanges();
      return containerDependencies(this.form(), this.engineList(), this.containerGroupIdsConfig());
    },
    { equal: sameContainerDependencies },
  );

  /** Versión, pila, contenedor y Javadoc, para el estilo del código. */
  protected readonly codeStyleContext = computed<CodeStyleContext>(
    () => {
      this.formChanges();
      return codeStyleContext(this.form());
    },
    { equal: sameCodeStyleContext },
  );

  /** Versión de Spring Boot del proyecto, o `null` mientras carga el catálogo. */
  protected readonly springBootVersion = computed<string | null>(() => {
    this.formChanges();
    return this.catalog.hasValue()
      ? springBootVersionOf(this.catalog.value().groups, this.form().controls.dependencies.controls.versions.value)
      : null;
  });

  /** Pruebas, modelo, base de desarrollo y versión de Spring Boot, para el estilo de las pruebas. */
  protected readonly testStyleContext = computed<TestStyleContext>(
    () => {
      this.formChanges();
      return { ...testStyleContext(this.form(), this.springBootVersion()), unitTests: this.testsEnabled() };
    },
    { equal: sameTestStyleContext },
  );

  /** Grupos de suite y cobertura que agrega lo que aplica del estilo de las pruebas, para "Dependencias". */
  protected readonly testGroupIds = computed<readonly string[]>(
    () => {
      this.formChanges();
      const style = this.form().controls.options.controls.testStyle.getRawValue();
      return testDependencyGroupIds(fitTestStyle(style, this.testStyleContext()), this.testGroupsConfig());
    },
    { equal: sameIds },
  );

  /** Motores elegidos sin secuencias, para el paso "Modelo". */
  protected readonly enginesWithoutSequences = computed<readonly string[]>(
    () => {
      this.formChanges();
      return enginesWithoutSequences(this.form().controls.databases, this.engineList());
    },
    { equal: sameIds },
  );

  /** Motor de la base de desarrollo, para el paso "Modelo". */
  protected readonly developmentEngineId = computed<string | null>(() => {
    this.formChanges();
    const database = this.form().controls.databases.controls.database;
    return database.enabled && database.controls.engineId.value ? database.controls.engineId.value : null;
  });

  /** Motor de desarrollo con sus tipos SQL, o `null` sin base o mientras cargan los motores. */
  protected readonly developmentEngine = computed<DatabaseEngine | null>(() => {
    const id = this.developmentEngineId();
    return id === null ? null : (this.engineList().find((engine) => engine.id === id) ?? null);
  });

  /** Si hay base de desarrollo, que necesitan los diagramas con tipos SQL. */
  protected readonly hasDatabase = computed(() => {
    this.formChanges();
    return this.form().controls.databases.controls.database.enabled;
  });

  /** Si el modelo tiene entidades, que necesita la colección Postman. */
  protected readonly hasEntities = computed(() => {
    this.formChanges();
    return toDomainModel(this.form().controls.model).entities.length > 0;
  });

  /** Si el proyecto es reactivo. */
  protected readonly reactive = computed(() => {
    this.formChanges();
    return this.form().controls.basics.controls.reactive.value;
  });

  /** Qué genera la forma de exponer las APIs elegida. */
  protected readonly apiStyleDescription = computed(() => {
    this.formChanges();
    return apiStyleOption(this.form().controls.basics.controls.apiStyle.value).description;
  });

  /** Lo que permite el driver de cada motor, o `null` mientras cargan los motores o el catálogo. */
  protected readonly driverSupports = computed<ReadonlyMap<string, DriverSupport> | null>(() =>
    this.engines.hasValue() && this.catalog.hasValue()
      ? driverSupports(this.engines.value(), this.catalog.value().groups)
      : null,
  );

  /** Problema del driver de cada base elegida. */
  protected readonly driverIssues = computed<DriverIssues>(
    () => {
      this.formChanges();
      const databases = this.form().controls.databases.controls;
      return {
        database: this.driverIssueOf(databases.database),
        testDatabase: this.driverIssueOf(databases.testDatabase),
      };
    },
    { equal: sameIssues },
  );

  /** Problemas de los drivers con la base a la que pertenecen, para el paso "Proyecto". */
  protected readonly driverWarnings = computed<readonly string[]>(() => {
    const { database, testDatabase } = this.driverIssues();
    return [
      ...(database ? [`Base de desarrollo: ${database}`] : []),
      ...(testDatabase ? [`Base de pruebas: ${testDatabase}`] : []),
    ];
  });

  /** Si el paso "Bases de datos" permite avanzar: formulario válido y drivers que sirven. */
  protected readonly databasesComplete = computed(() => {
    this.formChanges();
    const issues = this.driverIssues();
    return this.form().controls.databases.valid && issues.database === null && issues.testDatabase === null;
  });

  /** Archivos que se generan con el contenedor elegido, o `null` sin contenedor. */
  protected readonly containerFiles = computed<string | null>(() => {
    this.formChanges();
    const chosen = this.form().controls.basics.controls.container.value;
    const option = CONTAINER_RUNTIMES.find((runtime) => runtime.value === chosen);
    return option?.imageFile ? `${option.imageFile} y compose.yaml` : null;
  });

  /**
   * Ajusta los tipos SQL del modelo cada vez que cambia el motor de
   * desarrollo, y la forma de exponer las APIs cada vez que cambia «Reactivo».
   */
  constructor() {
    toObservable(this.form)
      .pipe(
        switchMap((form) => form.controls.basics.controls.reactive.valueChanges.pipe(
          map((reactive) => ({ form, reactive })),
        )),
        takeUntilDestroyed(),
      )
      .subscribe(({ form, reactive }) => this.fitApiStyleToStack(form, reactive));

    toObservable(this.developmentEngineId)
      .pipe(
        pairwise(),
        switchMap(([, engineId]) => this.fitModel(engineId)),
        takeUntilDestroyed(),
      )
      .subscribe((fitted) => {
        if (fitted) {
          applySqlTypes(fitted.form, fitted.fit.model);
        }
        this.sqlTypeChanges.set(fitted?.fit.changes ?? []);
      });
  }

  /**
   * Paquete raíz que tendrá el código.
   * @returns el paquete, o `null` si el groupId o el artifactId no son válidos
   */
  protected basePackage(): string | null {
    return basePackageOf(this.form().controls.basics);
  }

  /**
   * Indica si una forma de exponer las APIs no se puede elegir con la pila actual.
   * @param style forma que se ofrece
   * @returns `true` si tiene SOAP y el proyecto es reactivo
   */
  protected apiStyleLocked(style: ApiStyle): boolean {
    return !apiStyleAllowed(style, this.reactive());
  }

  /**
   * Grupo del driver de una base, para el paso de dependencias.
   * @param connection conexión del paso "Bases de datos"
   * @returns el id del grupo, o `null` si esa base no se usa o aún no tiene motor
   */
  protected driverOf(connection: ConnectionForm): string | null {
    return connection.enabled && connection.controls.driverGroupId.value
      ? connection.controls.driverGroupId.value
      : null;
  }

  /**
   * Indica si las pruebas son obligatorias porque hay base de pruebas.
   * @returns `true` si se eligió base de datos de pruebas
   */
  protected testsRequired(): boolean {
    return this.form().controls.databases.controls.useTestDatabase.value;
  }

  /**
   * Estado que se muestra en la opción de pruebas.
   * @returns `true` si el usuario las pidió o si son obligatorias
   */
  protected testsEnabled(): boolean {
    return this.form().controls.options.controls.unitTests.value || this.testsRequired();
  }

  /**
   * Indica si un diagrama no se puede elegir todavía.
   * @param kind diagrama
   * @returns `true` si necesita una base de desarrollo y no hay
   */
  protected diagramLocked(kind: DiagramKindOption): boolean {
    return kind.requiresDatabase && !this.hasDatabase();
  }

  /**
   * Estado que se muestra en la casilla de un diagrama.
   * @param kind diagrama
   * @returns `true` si está elegido y se puede generar
   */
  protected diagramChecked(kind: DiagramKindOption): boolean {
    return !this.diagramLocked(kind) && this.form().controls.options.controls.diagrams.value.includes(kind.value);
  }

  /**
   * Marca o desmarca un diagrama, en el orden en que se ofrecen.
   * @param kind diagrama
   * @param checked nuevo estado
   */
  protected toggleDiagram(kind: DiagramKind, checked: boolean): void {
    const control = this.form().controls.options.controls.diagrams;
    const next = new Set(control.value);
    if (checked) {
      next.add(kind);
    } else {
      next.delete(kind);
    }
    control.setValue(DIAGRAM_KINDS.map((option) => option.value).filter((value) => next.has(value)));
  }

  /**
   * Estado que se muestra en la opción de Postman.
   * @returns `true` si está activada y hay entidades
   */
  protected postmanEnabled(): boolean {
    return this.hasEntities() && this.form().controls.options.controls.postman.controls.enabled.value;
  }

  /**
   * Activa o desactiva la colección Postman.
   * @param checked nuevo estado
   */
  protected setPostman(checked: boolean): void {
    this.form().controls.options.controls.postman.controls.enabled.setValue(checked);
  }

  /**
   * Al llegar al resumen, arma la petición con lo elegido en todos los
   * pasos, con la versión de Spring Boot para el estilo de las pruebas.
   * @param event cambio de paso del stepper
   */
  protected onStepChange(event: StepperSelectionEvent): void {
    if (event.selectedStep.label === SUMMARY_LABEL) {
      this.planRequest.set(toPlanRequest(this.form(), this.springBootVersion()));
    }
  }

  /**
   * Pide al servidor el modelo ajustado a un motor. Si el modelo no tiene
   * tipos SQL elegidos no hay nada que ajustar; si el servidor falla, la
   * validación del paso "Modelo" muestra los tipos que no sirven.
   * @param engineId motor de desarrollo nuevo, o `null`
   * @returns flujo que emite el ajuste, o `null` si no hubo
   */
  private fitModel(engineId: string | null): Observable<FittedModel | null> {
    const form = this.form().controls.model;
    const model = toDomainModel(form);
    if (!hasExplicitSqlTypes(model)) {
      return of(null);
    }
    return this.modelApi.fit(model, engineId).pipe(
      map((fit): FittedModel => ({ form, fit })),
      catchError(() => of(null)),
    );
  }

  /**
   * Problema del driver de una conexión.
   * @param connection conexión del paso "Bases de datos"
   * @returns el problema, o `null` si no se usa, aún no hay motor, aún no
   *   cargan los datos o el driver sirve
   */
  private driverIssueOf(connection: ConnectionForm): string | null {
    const supports = this.driverSupports();
    if (!connection.enabled || supports === null) {
      return null;
    }
    const id = connection.controls.engineId.value;
    const engine = this.engineList().find((candidate) => candidate.id === id);
    return engine ? driverIssue(engine, supports.get(id) ?? NO_DRIVER, this.reactive()) : null;
  }

  /**
   * Vuelve a REST si la forma elegida tiene SOAP y el proyecto pasó a ser
   * reactivo, y lo avisa; al desactivar «Reactivo» quita el aviso.
   * @param form formulario del asistente
   * @param reactive nuevo valor de «Reactivo»
   */
  private fitApiStyleToStack(form: ProjectForm, reactive: boolean): void {
    const apiStyle = form.controls.basics.controls.apiStyle;
    const fitted = fitApiStyle(apiStyle.value, reactive);
    if (fitted !== apiStyle.value) {
      apiStyle.setValue(fitted);
      this.apiStyleNotice.set(REACTIVE_SOAP_NOTICE);
    } else if (!reactive) {
      this.apiStyleNotice.set(null);
    }
  }
}