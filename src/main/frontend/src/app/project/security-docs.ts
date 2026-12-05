/** Documento de seguridad servido en `public/docs`. */
const SECURITY_DOC = 'seguridad-spring-boot';

/**
 * Ruta del visor al documento de seguridad o a una de sus secciones.
 * @param anchor ancla de la sección; sin ella, el documento entero
 * @returns por ejemplo `/docs/seguridad-spring-boot#21-http-basic`
 */
function docUrl(anchor?: string): string {
  return anchor ? `/docs/${SECURITY_DOC}#${anchor}` : `/docs/${SECURITY_DOC}`;
}

/** Documento completo. */
export const SECURITY_DOC_URL = docUrl();

/** Qué genera el generador según lo elegido. */
export const SECURITY_GENERATOR_URL = docUrl('7-qué-genera-el-generador');

/** Emisor de tokens: servidor propio o proveedor externo. */
export const SECURITY_ISSUER_URL = docUrl('5-emisor-de-tokens');

/** Proveedores externos y lo que sirve de cada uno. */
export const SECURITY_PROVIDERS_URL = docUrl('52-proveedores-externos');

/** Sección de cada método del catálogo de fábrica. */
const MECHANISM_SECTIONS: Readonly<Record<string, string>> = {
  'http-basic': '21-http-basic',
  'api-key': '22-api-key',
  jwt: '23-jwt-propio',
  'oauth2-resource-server': '24-oauth2-resource-server',
  'form-login': '31-formulario-con-sesión',
  'oidc-login': '32-oauth2--oidc-login',
  'method-security': '41-seguridad-por-método-preauthorize',
  cors: '42-cors',
  'authorization-server': '51-servidor-de-autorización-propio',
};

/**
 * Documentación de un método de seguridad.
 * @param mechanismId id del método, por ejemplo `jwt`
 * @returns ruta del visor a su sección, o `null` si el método no tiene una,
 *   como los creados en la administración
 */
export function securityMechanismDocUrl(mechanismId: string): string | null {
  const anchor = MECHANISM_SECTIONS[mechanismId] as string | undefined;
  return anchor ? docUrl(anchor) : null;
}