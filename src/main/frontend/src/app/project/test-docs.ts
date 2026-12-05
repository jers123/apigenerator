/** Documento de pruebas servido en `public/docs`. */
const TEST_DOC = 'pruebas-unitarias-java-spring-boot';

/**
 * Ruta del visor al documento de pruebas o a una de sus secciones.
 * @param anchor ancla de la sección; sin ella, el documento entero
 * @returns por ejemplo `/docs/pruebas-unitarias-java-spring-boot#21-qué-usa-el-generador`
 */
function docUrl(anchor?: string): string {
  return anchor ? `/docs/${TEST_DOC}#${anchor}` : `/docs/${TEST_DOC}`;
}

/** Documento completo. */
export const TEST_DOC_URL = docUrl();

/** Qué usa el generador en las pruebas. */
export const TEST_GENERATOR_URL = docUrl('21-qué-usa-el-generador');

/** Lo que el generador decide solo, sin que se elija. */
export const TEST_AUTOMATIC_URL = docUrl('211-lo-que-el-generador-decide-solo');

/** Reglas de versión de las herramientas de pruebas. */
export const TEST_VERSIONS_URL = docUrl('213-reglas-de-versión');

/** Sección de cada opción que se elige, en «Qué usa el generador». */
const FEATURE_SECTIONS: Readonly<Record<string, string>> = {
  DISPLAY_NAME: 'nombres-legibles-displayname',
  NESTED: 'agrupar-por-escenario-nested',
  ORDERED_INTEGRATION: 'orden-en-integración-order',
  PARAMETERIZED: 'pruebas-parametrizadas-parameterizedtest',
  ARGUMENT_CAPTOR: 'verificar-lo-que-se-guarda-captor',
  TAGS: 'etiquetas-tag',
  DEFAULT_TIME_ZONE: 'zona-horaria-e-idioma-defaulttimezone',
  SUITE: 'suite-suite',
  COVERAGE: 'cobertura-con-jacoco',
};

/**
 * Documentación de una opción del estilo de las pruebas.
 * @param featureId id de la opción, por ejemplo `NESTED`
 * @returns ruta del visor a su sección, o `null` si no se conoce
 */
export function testFeatureDocUrl(featureId: string): string | null {
  const anchor = FEATURE_SECTIONS[featureId] as string | undefined;
  return anchor ? docUrl(anchor) : null;
}