import { DATA_CLASSES_DOC_URL, JAVA_COMPARISON_URL, JAVA_DOC_URL, JAVA_GENERATOR_URL, javaFeatureDocUrl, javaVersionDocUrl } from "./java-docs";

describe('java-docs', () => {
  it('enlaza el documento, la tabla comparativa, la sección del generador y la de clases de datos', () => {
    expect(JAVA_DOC_URL).toBe('/docs/java-comparativo');
    expect(JAVA_COMPARISON_URL).toBe('/docs/java-comparativo#62-evolución-de-las-características-estado-en-cada-versión');
    expect(JAVA_GENERATOR_URL).toBe('/docs/java-comparativo#8-qué-usa-el-generador-según-la-versión');
    expect(DATA_CLASSES_DOC_URL).toBe('/docs/java-comparativo#81-clases-de-datos-record-o-clase');
  });

  it('cada versión que se ofrece tiene su sección; otra abre el documento entero', () => {
    expect(javaVersionDocUrl(17)).toBe('/docs/java-comparativo#2-java-17-lts--septiembre-2021');
    expect(javaVersionDocUrl(21)).toBe('/docs/java-comparativo#3-java-21-lts--septiembre-2023');
    expect(javaVersionDocUrl(25)).toBe('/docs/java-comparativo#4-java-25-lts--septiembre-2025');
    expect(javaVersionDocUrl(11)).toBe('/docs/java-comparativo');
  });

  it('cada característica que se elige apunta a su sección, y una desconocida a ninguna', () => {
    const features = [
      'SEALED_EXCEPTIONS', 'TEXT_BLOCKS', 'LOCAL_VAR', 'SWITCH_PATTERNS', 'VIRTUAL_THREADS', 'MARKDOWN_JAVADOC',
      'CONTAINER_JVM',
    ];

    for (const feature of features) {
      expect(javaFeatureDocUrl(feature)).toMatch(/^\/docs\/java-comparativo#[a-zé-]+$/);
    }
    expect(javaFeatureDocUrl('SWITCH_PATTERNS')).toBe('/docs/java-comparativo#pattern-matching-en-switch');
    expect(javaFeatureDocUrl('NO_EXISTE')).toBeNull();
  });
});