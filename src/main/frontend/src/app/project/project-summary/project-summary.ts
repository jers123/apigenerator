import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ModelDiagram } from '../../model/model-diagram/model-diagram';
import { writesErrorField } from '../../model/model-form';
import { DEFAULT_ENTITY_API, DEFAULT_ERROR_RESPONSE, DomainModel, ERROR_FORMATS, ERROR_HANDLER_KINDS, ErrorResponse, ID_GENERATIONS, ID_PLACEMENTS, ModelEnum, SCALAR_TYPES } from '../../model/model.models';
import { problemMessage } from '../../shared/problem-detail';
import { apiStyleOption, DEFAULT_API_STYLE } from '../api-style';
import { ProjectApi } from '../project-api';
import { ApiStyle, CodeStyle, ConfigFormat, CONTAINER_RUNTIMES, ContainerRuntime, DIAGRAM_KINDS, DiagramKind, JAVA_FEATURES, Persistence, PlannedDependency, PostmanOptions, ProjectRequest, TEST_FEATURES, TestStyle } from '../project.models';

/** Texto de cada forma de guardar los datos. */
const PERSISTENCE_LABELS: Readonly<Record<Persistence, string>> = {
  NONE: 'Sin pruebas',
  IN_MEMORY: 'En memoria (RAM)',
  DATABASE: 'Base de datos',
};

/** Coordenadas de Lombok: con ella, las clases de datos usan sus anotaciones. */
const LOMBOK = 'org.projectlombok:lombok';

/** Archivo de configuración de cada formato. */
const CONFIG_FILES: Readonly<Record<ConfigFormat, string>> = {
  YAML: 'application.yml',
  PROPERTIES: 'application.properties',
};

/** Resumen del modelo para la tarjeta "Modelo". */
interface ModelSummary {
  /** Cantidad de entidades. */
  readonly entities: number;
  /** Cantidad de superclases. */
  readonly superclasses: number;
  /** Cantidad de atributos, propios y de superclases. */
  readonly attributes: number;
  /** Cantidad de relaciones declaradas. */
  readonly relations: number;
  /** Cada enum con su cantidad de valores, por ejemplo `EstadoPedido (3 valores)`, en el orden del modelo. */
  readonly enums: readonly string[];
  /** Tipo, tipo SQL elegido y estrategia del id, por ejemplo `Long (bigint) · Autoincremento (IDENTITY)`. */
  readonly id: string;
  /** Dónde va el id. */
  readonly placement: string;
  /** Campos de auditoría, o `null` si no tiene. */
  readonly audit: string | null;
  /** Rutas de la API, por ejemplo `7 rutas (5 operaciones, 1 búsqueda, 1 sub‑recurso)`. */
  readonly routes: string;
  /** DTO de error, por ejemplo `ErrorResponse · 6 campos · 8 casos activos`. */
  readonly errors: string;
}

/**
 * Cantidad con su palabra en singular o plural.
 * @param count cantidad
 * @param singular palabra para uno
 * @param plural palabra para varios o ninguno
 * @returns por ejemplo `1 búsqueda` o `3 búsquedas`
 */
function countText(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * Texto de un enum para el resumen.
 * @param modelEnum enum del modelo
 * @returns su nombre y cuántos valores tiene, por ejemplo `EstadoPedido (1 valor)`
 */
function enumText(modelEnum: ModelEnum): string {
  return `${modelEnum.name} (${countText(modelEnum.values.length, 'valor', 'valores')})`;
}

/**
 * Texto de las rutas de la API: operaciones, búsquedas y sub‑recursos de
 * todas las entidades.
 * @param model modelo enviado
 * @returns por ejemplo `7 rutas (5 operaciones, 1 búsqueda, 1 sub‑recurso)`, o `Ninguna` si no hay
 */
function routesText(model: DomainModel): string {
  const apis = model.entities.map((entity) => entity.api ?? DEFAULT_ENTITY_API);
  const operations = apis.reduce((total, api) => total + api.operations.length, 0);
  const lookups = apis.reduce((total, api) => total + api.lookupAttributeIds.length, 0);
  const subresources = model.entities.reduce(
    (total, entity) => total + entity.relations.filter((relation) => relation.subresource).length,
    0,
  );
  const total = operations + lookups + subresources;
  if (total === 0) {
    return 'Ninguna';
  }
  const parts = [countText(operations, 'operación', 'operaciones')];
  if (lookups > 0) {
    parts.push(countText(lookups, 'búsqueda', 'búsquedas'));
  }
  if (subresources > 0) {
    parts.push(countText(subresources, 'sub‑recurso', 'sub‑recursos'));
  }
  return `${countText(total, 'ruta', 'rutas')} (${parts.join(', ')})`;
}

/**
 * Texto del cuerpo de error: con el DTO propio, la clase y sus campos; con
 * ProblemDetail, el formato y las propiedades extra (los campos que no cubre
 * un miembro estándar).
 * @param response DTO enviado
 * @returns por ejemplo `ApiError · 6 campos` o `ProblemDetail (RFC 9457) · 2 propiedades extra`
 */
function errorBodyText(response: ErrorResponse): string {
  const format = response.format ?? 'CUSTOM_DTO';
  if (format === 'CUSTOM_DTO') {
    return `${response.className} · ${countText(response.fields.length, 'campo', 'campos')}`;
  }
  const label = ERROR_FORMATS.find((option) => option.value === format)?.label ?? format;
  const extra = response.fields.filter((field) => writesErrorField(format, field.kind)).length;
  return `${label} · ${countText(extra, 'propiedad extra', 'propiedades extra')}`;
}

/**
 * Texto del DTO de error: cuerpo, casos activos y excepciones propias.
 * @param response DTO enviado
 * @returns por ejemplo `ApiError · 6 campos · 8 casos activos · 1 excepción propia`
 */
function errorsText(response: ErrorResponse): string {
  const active = response.handlers.filter(
    (handler) =>
      handler.enabled || !(ERROR_HANDLER_KINDS.find((kind) => kind.value === handler.kind)?.optional ?? true),
  ).length;
  const custom = response.handlers.filter((handler) => handler.kind === 'CUSTOM').length;
  const parts = [errorBodyText(response), countText(active, 'caso activo', 'casos activos')];
  if (custom > 0) {
    parts.push(countText(custom, 'excepción propia', 'excepciones propias'));
  }
  return parts.join(' · ');
}

/**
 * Paso "Resumen": envía la petición al servidor y muestra el plan del
 * proyecto, o el motivo por el que se rechazó. Si la base de pruebas usa
 * otros tipos SQL, los lista, igual que los avisos de la arquitectura
 * elegida frente al modelo. Muestra el estilo del código y el de las
 * pruebas que usará el generador. Si el modelo tiene entidades, resume sus
 * rutas y su DTO de error y muestra su diagrama solo para ver y hacer zoom.
 */
@Component({
  imports: [MatButtonModule, MatProgressBarModule, ModelDiagram],
  selector: 'app-project-summary',
  styleUrl: './project-summary.css',
  templateUrl: './project-summary.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectSummary {
  /** Petición armada al llegar al paso, o `null` antes de eso. */
  readonly request = input<ProjectRequest | null>(null);

  /** Cliente de la API del proyecto. */
  private readonly projectApi = inject(ProjectApi);

  /** Texto de cada forma de guardar los datos. */
  protected readonly persistenceLabels = PERSISTENCE_LABELS;

  /** Archivo de configuración de cada formato. */
  protected readonly configFiles = CONFIG_FILES;

  /** Plan calculado por el servidor; se pide de nuevo con cada petición nueva. */
  protected readonly plan = rxResource({
    params: () => this.request() ?? undefined,
    stream: ({ params }) => this.projectApi.plan(params),
  });

  /** Motivo del rechazo del servidor, o `null`. */
  protected readonly errorMessage = computed(() => {
    const error = this.plan.error();
    return error ? problemMessage(error) : null;
  });

  /** Resumen del modelo enviado, o `null` antes de llegar al paso. */
  protected readonly modelSummary = computed<ModelSummary | null>(() => {
    const model = this.request()?.model;
    if (!model) {
      return null;
    }
    const { type, generation, placement, sqlType } = model.idSettings;
    const audit = [
      model.audit.createdAt ? 'createdAt' : null,
      model.audit.updatedAt ? 'updatedAt' : null,
    ].filter((field): field is string => field !== null);
    const typeLabel = SCALAR_TYPES.find((option) => option.value === type)?.label ?? type;
    return {
      entities: model.entities.length,
      superclasses: model.superclasses.length,
      attributes:
        model.entities.reduce((total, entity) => total + entity.attributes.length, 0)
        + model.superclasses.reduce((total, superclass) => total + superclass.attributes.length, 0),
      relations: model.entities.reduce((total, entity) => total + entity.relations.length, 0),
      enums: (model.enums ?? []).map(enumText),
      id: `${typeLabel}${sqlType ? ` (${sqlType})` : ''} · `
        + `${ID_GENERATIONS.find((option) => option.value === generation)?.label ?? generation}`,
      placement: ID_PLACEMENTS.find((option) => option.value === placement)?.label ?? placement,
      audit: audit.length > 0 ? audit.join(', ') : null,
      routes: routesText(model),
      errors: errorsText(model.errorResponse ?? DEFAULT_ERROR_RESPONSE),
    };
  });

  /**
   * Texto de la herramienta de contenedores.
   * @param container herramienta del plan
   * @returns por ejemplo `Docker · Dockerfile y compose.yaml`, o `Sin contenedores`
   */
  protected containerText(container: ContainerRuntime): string {
    const option = CONTAINER_RUNTIMES.find((runtime) => runtime.value === container);
    return option?.imageFile ? `${option.label} · ${option.imageFile} y compose.yaml` : 'Sin contenedores';
  }

  /**
   * Texto de la forma de exponer las APIs.
   * @param style forma enviada, o `undefined` en una petición anterior a ese campo
   * @returns por ejemplo `REST y SOAP`; sin forma, `REST`
   */
  protected apiStyleText(style: ApiStyle | undefined): string {
    return apiStyleOption(style ?? DEFAULT_API_STYLE).label;
  }

  /**
   * Texto del estilo del código: cómo se escriben las clases de datos y las
   * características elegidas.
   * @param style estilo del plan, o `undefined` si el servidor no lo envió
   * @param dependencies dependencias del plan, para saber si hay Lombok
   * @returns por ejemplo `Clase con Lombok · text blocks, virtual threads`, o `null` sin estilo
   */
  protected codeStyleText(style: CodeStyle | undefined, dependencies: readonly PlannedDependency[]): string | null {
    if (!style) {
      return null;
    }
    const lombok = dependencies.some((dependency) => `${dependency.groupId}:${dependency.artifactId}` === LOMBOK);
    const classes = style.dataClasses === 'RECORD'
      ? 'record'
      : (lombok ? 'Clase con Lombok' : 'Clase con métodos escritos');
    const features = JAVA_FEATURES.filter((option) => style.features.includes(option.value))
      .map((option) => option.shortLabel);
    return `${classes} · ${features.length > 0 ? features.join(', ') : 'sin opciones'}`;
  }

  /**
   * Texto de las pruebas: si se generan y las opciones de estilo elegidas.
   * @param unitTests si se generan pruebas
   * @param style estilo del plan, o `undefined` si el servidor no lo envió
   * @returns por ejemplo `Sí · @DisplayName, @Nested, JaCoCo`, `Sí · sin opciones` o `No`
   */
  protected testsText(unitTests: boolean, style: TestStyle | null | undefined): string {
    if (!unitTests) {
      return 'No';
    }
    const features = TEST_FEATURES.filter((option) => style?.features.includes(option.value) ?? false)
      .map((option) => option.shortLabel);
    return `Sí · ${features.length > 0 ? features.join(', ') : 'sin opciones'}`;
  }

  /**
   * Texto de los diagramas elegidos.
   * @param kinds diagramas del plan
   * @returns sus nombres en el orden en que se ofrecen, o `Ninguno`
   */
  protected diagramsText(kinds: readonly DiagramKind[] | undefined): string {
    const labels = DIAGRAM_KINDS.filter((kind) => kinds?.includes(kind.value)).map((kind) => kind.label);
    return labels.length > 0 ? labels.join(', ') : 'Ninguno';
  }

  /**
   * Texto de la colección Postman.
   * @param postman opciones del plan
   * @returns `No`, o `Sí` con sus archivos y verificaciones
   */
  protected postmanText(postman: PostmanOptions | undefined): string {
    if (!postman?.enabled) {
      return 'No';
    }
    return [
      'Sí',
      postman.withEnvironment ? 'colección y entorno' : 'solo colección',
      postman.statusChecks ? 'verifica los códigos de estado' : 'sin verificaciones',
    ].join(' · ');
  }
}