import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import { API_BOTH_URL, API_DOC_URL, API_FAULT_URL, API_GENERATOR_URL, API_POSTMAN_URL, API_REACTIVE_URL, apiStyleDocUrl } from "../api-docs";
import { apiStyleOption } from "../api-style";
import { ApiStyle } from "../project.models";

/** Lugar del asistente donde se muestra la nota. */
export type ApiStyleNoteContext = 'PROJECT' | 'MODEL' | 'POSTMAN';

/**
 * Notas de cada lugar según la forma de exponer las APIs. En "Proyecto" no
 * hay notas, solo enlaces; con REST no hay nada que aclarar.
 */
const NOTES: Readonly<Record<ApiStyleNoteContext, Readonly<Record<ApiStyle, readonly string[]>>>> = {
  PROJECT: { REST: [], SOAP: [], REST_AND_SOAP: [] },
  MODEL: {
    REST: [],
    SOAP: [
      'API SOAP: los errores se responden como SOAP Fault, no con el DTO de error de este paso. El Fault lleva '
        + 'el mensaje de cada caso y, en su detalle, los errores de validación por campo.',
      'Cada operación de la API de una entidad (listar, obtener, crear, actualizar, borrar, búsquedas y '
        + 'sub‑recursos) se publica como una operación del WSDL; los listados paginados reciben la página y el '
        + 'tamaño en la petición y devuelven el total de elementos.',
    ],
    REST_AND_SOAP: [
      'REST y SOAP: el DTO de error de este paso es solo para la API REST; la API SOAP responde los errores como '
        + 'SOAP Fault, con el mismo mensaje de cada caso.',
      'Las operaciones, búsquedas, sub‑recursos y la paginación de cada entidad valen para las dos APIs: en SOAP '
        + 'se publican como operaciones del WSDL.',
    ],
  },
  POSTMAN: {
    REST: [],
    SOAP: [
      'Las peticiones SOAP se arman como POST con un sobre XML (Content-Type: text/xml) al endpoint del servicio, '
        + 'una por operación.',
    ],
    REST_AND_SOAP: [
      'La colección separa en carpetas distintas, por entidad, las peticiones REST (JSON) y las SOAP (POST con '
        + 'un sobre XML).',
    ],
  },
};

/**
 * Notas que explican qué cambia en un lugar del asistente según la forma de
 * exponer las APIs.
 * @param context lugar del asistente
 * @param style forma elegida en "Proyecto"
 * @returns las notas, en orden; vacía con REST y en "Proyecto"
 */
export function apiStyleNotes(context: ApiStyleNoteContext, style: ApiStyle): readonly string[] {
  return NOTES[context][style];
}

/**
 * Sección de la guía de REST y SOAP que amplía lo que se muestra en un lugar.
 * @param context lugar del asistente
 * @param style forma elegida en "Proyecto"
 * @returns en "Proyecto", la sección de la forma elegida; en "Modelo", la del
 *   SOAP Fault o, con las dos APIs, la de REST y SOAP juntos; en Postman, la de Postman
 */
export function apiStyleNoteDocUrl(context: ApiStyleNoteContext, style: ApiStyle): string {
  switch (context) {
    case 'PROJECT':
      return apiStyleDocUrl(style);
    case 'MODEL':
      return style === 'REST_AND_SOAP' ? API_BOTH_URL : API_FAULT_URL;
    default:
      return API_POSTMAN_URL;
  }
}

/**
 * Ayuda sobre la forma de exponer las APIs en un lugar del asistente. En
 * "Proyecto", los enlaces a la guía de REST y SOAP: la guía, la sección de
 * la forma elegida, lo que genera el generador y, en un proyecto reactivo,
 * por qué SOAP no se puede elegir. En "Modelo", qué cambia con SOAP en el DTO
 * de error y las operaciones; en "Opciones", las peticiones XML de la
 * colección Postman; las dos con un enlace a su sección y nada con REST.
 */
@Component({
  selector: 'app-api-style-note',
  styleUrl: './api-style-note.css',
  templateUrl: './api-style-note.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApiStyleNote {
  /** Forma de exponer las APIs elegida en "Proyecto". */
  readonly apiStyle = input.required<ApiStyle>();

  /** Lugar del asistente donde se muestra. */
  readonly context = input.required<ApiStyleNoteContext>();

  /** Si el proyecto es reactivo; en "Proyecto" agrega el enlace de SOAP y reactivo. */
  readonly reactive = input(false);

  /** Guía completa de REST y SOAP. */
  protected readonly guideUrl = API_DOC_URL;

  /** Qué genera el generador. */
  protected readonly generatorUrl = API_GENERATOR_URL;

  /** Por qué SOAP no funciona en reactivo. */
  protected readonly reactiveUrl = API_REACTIVE_URL;

  /** Notas que corresponden al lugar y a la forma elegida. */
  protected readonly notes = computed(() => apiStyleNotes(this.context(), this.apiStyle()));

  /** Sección de la guía que amplía lo que se muestra. */
  protected readonly docUrl = computed(() => apiStyleNoteDocUrl(this.context(), this.apiStyle()));

  /** Nombre legible de la forma elegida. */
  protected readonly styleLabel = computed(() => apiStyleOption(this.apiStyle()).label);
}