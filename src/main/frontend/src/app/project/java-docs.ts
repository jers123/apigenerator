/** Documento de Java servido en `public/docs`. */
const JAVA_DOC = 'java-comparativo';

/**
 * Ruta del visor al documento de Java o a una de sus secciones.
 * @param anchor ancla de la sección; sin ella, el documento entero
 * @returns por ejemplo `/docs/java-comparativo#3-java-21-lts--septiembre-2023`
 */
function docUrl(anchor?: string): string {
  return anchor ? `/docs/${JAVA_DOC}#${anchor}` : `/docs/${JAVA_DOC}`;
}

/** Documento completo. */
export const JAVA_DOC_URL = docUrl();

/** Tabla con el estado de cada característica en cada versión. */
export const JAVA_COMPARISON_URL = docUrl('62-evolución-de-las-características-estado-en-cada-versión');

/** Qué usa el generador según la versión. */
export const JAVA_GENERATOR_URL = docUrl('8-qué-usa-el-generador-según-la-versión');

/** Clases de datos: record o clase. */
export const DATA_CLASSES_DOC_URL = docUrl('81-clases-de-datos-record-o-clase');

/** Sección de cada versión de Java. */
const VERSION_SECTIONS: Readonly<Record<number, string>> = {
  17: '2-java-17-lts--septiembre-2021',
  21: '3-java-21-lts--septiembre-2023',
  25: '4-java-25-lts--septiembre-2025',
  27: '5-java-27-no-lts--septiembre-2026',
};

/** Sección de cada característica que se elige, en «Qué usa el generador». */
const FEATURE_SECTIONS: Readonly<Record<string, string>> = {
  SEALED_EXCEPTIONS: 'excepciones-de-dominio-selladas-sealed',
  TEXT_BLOCKS: 'text-blocks-en-consultas-y-sql',
  LOCAL_VAR: 'var-en-variables-locales',
  SWITCH_PATTERNS: 'pattern-matching-en-switch',
  VIRTUAL_THREADS: 'virtual-threads',
  MARKDOWN_JAVADOC: 'javadoc-en-markdown',
  CONTAINER_JVM: 'jvm-optimizada-en-la-imagen',
};

/**
 * Documentación de una versión de Java.
 * @param version versión, por ejemplo `21`
 * @returns ruta del visor a su sección, o al documento entero si no tiene una
 */
export function javaVersionDocUrl(version: number): string {
  return docUrl(VERSION_SECTIONS[version] as string | undefined);
}

/**
 * Documentación de una característica que se elige.
 * @param featureId id de la característica, por ejemplo `SWITCH_PATTERNS`
 * @returns ruta del visor a su sección, o `null` si no se conoce
 */
export function javaFeatureDocUrl(featureId: string): string | null {
  const anchor = FEATURE_SECTIONS[featureId] as string | undefined;
  return anchor ? docUrl(anchor) : null;
}