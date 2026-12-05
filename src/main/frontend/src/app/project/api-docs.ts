import { ApiStyle } from "./project.models";

/** Documento de REST y SOAP servido en `public/docs`. */
const API_DOC = 'rest-y-soap';

/**
 * Ruta del visor al documento de REST y SOAP o a una de sus secciones.
 * @param anchor ancla de la sección; sin ella, el documento entero
 * @returns por ejemplo `/docs/rest-y-soap#46-errores-soap-fault`
 */
function docUrl(anchor?: string): string {
  return anchor ? `/docs/${API_DOC}#${anchor}` : `/docs/${API_DOC}`;
}

/** Documento completo. */
export const API_DOC_URL = docUrl();

/** Qué genera el generador según la forma elegida. */
export const API_GENERATOR_URL = docUrl('10-qué-genera-el-generador');

/** Por qué SOAP no funciona en un proyecto reactivo. */
export const API_REACTIVE_URL = docUrl('6-soap-y-la-pila-reactiva');

/** Errores en SOAP: el SOAP Fault frente al DTO de error. */
export const API_FAULT_URL = docUrl('46-errores-soap-fault');

/** Qué vale para cada API cuando conviven REST y SOAP. */
export const API_BOTH_URL = docUrl('5-rest-y-soap-en-el-mismo-proyecto');

/** Peticiones SOAP en Postman. */
export const API_POSTMAN_URL = docUrl('9-postman-con-soap');

/** Sección de cada forma de exponer las APIs. */
const STYLE_SECTIONS: Readonly<Record<ApiStyle, string>> = {
  REST: '3-rest-con-spring-mvc',
  SOAP: '4-soap-con-spring-web-services',
  REST_AND_SOAP: '5-rest-y-soap-en-el-mismo-proyecto',
};

/**
 * Documentación de una forma de exponer las APIs.
 * @param style forma elegida
 * @returns ruta del visor a su sección
 */
export function apiStyleDocUrl(style: ApiStyle): string {
  return docUrl(STYLE_SECTIONS[style]);
}