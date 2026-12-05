import { TEST_AUTOMATIC_URL, TEST_DOC_URL, TEST_GENERATOR_URL, TEST_VERSIONS_URL, testFeatureDocUrl } from "./test-docs";

describe('test-docs', () => {
  const features = [
    'DISPLAY_NAME',
    'NESTED',
    'ORDERED_INTEGRATION',
    'PARAMETERIZED',
    'ARGUMENT_CAPTOR',
    'TAGS',
    'DEFAULT_TIME_ZONE',
    'SUITE',
    'COVERAGE',
  ];

  it('apunta al documento de pruebas en el visor', () => {
    expect(TEST_DOC_URL).toBe('/docs/pruebas-unitarias-java-spring-boot');
  });

  it('apunta a las secciones de lo que usa el generador', () => {
    expect(TEST_GENERATOR_URL).toBe('/docs/pruebas-unitarias-java-spring-boot#21-qué-usa-el-generador');
    expect(TEST_AUTOMATIC_URL).toBe('/docs/pruebas-unitarias-java-spring-boot#211-lo-que-el-generador-decide-solo');
    expect(TEST_VERSIONS_URL).toBe('/docs/pruebas-unitarias-java-spring-boot#213-reglas-de-versión');
  });

  it('cada opción tiene su sección, sin repetirse', () => {
    const urls = features.map((feature) => testFeatureDocUrl(feature));

    expect(urls.every((url) => url?.startsWith('/docs/pruebas-unitarias-java-spring-boot#'))).toBe(true);
    expect(new Set(urls).size).toBe(features.length);
  });

  it('las opciones con símbolos en el título usan el ancla sin ellos', () => {
    expect(testFeatureDocUrl('ORDERED_INTEGRATION'))
      .toBe('/docs/pruebas-unitarias-java-spring-boot#orden-en-integración-order');
    expect(testFeatureDocUrl('COVERAGE')).toBe('/docs/pruebas-unitarias-java-spring-boot#cobertura-con-jacoco');
  });

  it('una opción desconocida no tiene sección', () => {
    expect(testFeatureDocUrl('OTRA')).toBeNull();
  });
});