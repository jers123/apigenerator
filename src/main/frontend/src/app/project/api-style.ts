import { API_STYLES, ApiStyle, ApiStyleOption } from "./project.models";

/** Forma de exponer las APIs de un proyecto nuevo o de un borrador sin ella. */
export const DEFAULT_API_STYLE: ApiStyle = 'REST';

/** Por qué no se puede elegir SOAP en un proyecto reactivo. */
export const REACTIVE_SOAP_REASON =
  'SOAP usa Spring Web Services, que solo funciona con Spring MVC: desactiva «Reactivo» para elegirlo.';

/** Aviso cuando activar «Reactivo» cambia la forma de exponer las APIs a REST. */
export const REACTIVE_SOAP_NOTICE =
  'Se cambió a REST porque activaste «Reactivo»: SOAP usa Spring Web Services, que solo funciona con Spring MVC.';

/**
 * Indica si un valor es una forma de exponer las APIs conocida.
 * @param value valor tal como llegó, por ejemplo de un borrador
 * @returns `true` si es una de {@link API_STYLES}
 */
export function isApiStyle(value: unknown): value is ApiStyle {
  return API_STYLES.some((option) => option.value === value);
}

/**
 * Opción de una forma de exponer las APIs.
 * @param style forma elegida
 * @returns su opción, con el nombre legible y la descripción
 */
export function apiStyleOption(style: ApiStyle): ApiStyleOption {
  return API_STYLES.find((option) => option.value === style) ?? API_STYLES[0];
}

/**
 * Indica si el proyecto tiene API REST; igual que `ApiStyle.rest()` del backend.
 * @param style forma elegida
 * @returns `true` para REST y para REST y SOAP
 */
export function hasRestApi(style: ApiStyle): boolean {
  return style !== 'SOAP';
}

/**
 * Indica si el proyecto tiene API SOAP; igual que `ApiStyle.soap()` del backend.
 * @param style forma elegida
 * @returns `true` para SOAP y para REST y SOAP
 */
export function hasSoapApi(style: ApiStyle): boolean {
  return style !== 'REST';
}

/**
 * Indica si una forma de exponer las APIs se puede elegir con la pila del
 * proyecto: SOAP necesita Spring MVC.
 * @param style forma a elegir
 * @param reactive si el proyecto es reactivo
 * @returns `false` si tiene SOAP y el proyecto es reactivo
 */
export function apiStyleAllowed(style: ApiStyle, reactive: boolean): boolean {
  return !reactive || !hasSoapApi(style);
}

/**
 * Ajusta la forma de exponer las APIs a la pila del proyecto.
 * @param style forma elegida
 * @param reactive si el proyecto es reactivo
 * @returns la misma forma si se puede usar; si no, REST
 */
export function fitApiStyle(style: ApiStyle, reactive: boolean): ApiStyle {
  return apiStyleAllowed(style, reactive) ? style : DEFAULT_API_STYLE;
}

/**
 * Completa la forma de exponer las APIs de un borrador, que puede faltar,
 * ser desconocida o no servir con la pila guardada.
 * @param value forma tal como llegó
 * @param reactive si el borrador es reactivo
 * @returns una forma válida para el proyecto
 */
export function completeApiStyle(value: unknown, reactive: boolean): ApiStyle {
  return fitApiStyle(isApiStyle(value) ? value : DEFAULT_API_STYLE, reactive);
}