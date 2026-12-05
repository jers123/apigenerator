import { CodeStyleContext, featureOption, featureProblem, fitCodeStyle, fittingFeatures, isJavaFeature, recommendedCodeStyle, sortFeatures } from "./code-style";
import { DATA_CLASS_STYLES, JAVA_FEATURES } from "./project.models";

describe('code-style', () => {
  /** Java 25 sin WebFlux, sin contenedores y con Javadoc, como un proyecto nuevo. */
  const java25: CodeStyleContext = { javaVersion: 25, reactive: false, container: 'NONE', javadoc: true };

  it('ofrece las siete características del backend, ordenadas por la versión que necesitan', () => {
    expect(JAVA_FEATURES.map((option) => option.value)).toEqual([
      'SEALED_EXCEPTIONS', 'TEXT_BLOCKS', 'LOCAL_VAR', 'SWITCH_PATTERNS', 'VIRTUAL_THREADS', 'MARKDOWN_JAVADOC',
      'CONTAINER_JVM',
    ]);
    expect(JAVA_FEATURES.map((option) => option.minJavaVersion)).toEqual([17, 17, 17, 21, 21, 25, 25]);
    expect(DATA_CLASS_STYLES.map((option) => option.value)).toEqual(['RECORD', 'CLASS']);
    expect(featureOption('VIRTUAL_THREADS').label).toBe('Virtual threads');
  });

  it('una característica necesita su versión de Java antes que cualquier otra cosa', () => {
    const java17: CodeStyleContext = { ...java25, javaVersion: 17 };

    expect(featureProblem('SWITCH_PATTERNS', java17)).toBe('Necesita Java 21 o superior');
    expect(featureProblem('CONTAINER_JVM', { ...java25, javaVersion: 21 })).toBe('Necesita Java 25 o superior');
    expect(featureProblem('TEXT_BLOCKS', java17)).toBeNull();
  });

  it('virtual threads no aplica a un proyecto reactivo', () => {
    expect(featureProblem('VIRTUAL_THREADS', { ...java25, reactive: true })).toContain('reactivo');
    expect(featureProblem('VIRTUAL_THREADS', java25)).toBeNull();
  });

  it('el Javadoc en Markdown necesita el Javadoc y la JVM optimizada un contenedor', () => {
    expect(featureProblem('MARKDOWN_JAVADOC', { ...java25, javadoc: false })).toContain('Javadoc activado');
    expect(featureProblem('CONTAINER_JVM', java25)).toContain('Docker o Podman');
    expect(featureProblem('CONTAINER_JVM', { ...java25, container: 'PODMAN' })).toBeNull();
  });

  it('lista lo que sirve en cada proyecto', () => {
    expect(fittingFeatures({ ...java25, javaVersion: 17, javadoc: false }))
      .toEqual(['SEALED_EXCEPTIONS', 'TEXT_BLOCKS', 'LOCAL_VAR']);
    expect(fittingFeatures({ ...java25, javaVersion: 21, reactive: true }))
      .toEqual(['SEALED_EXCEPTIONS', 'TEXT_BLOCKS', 'LOCAL_VAR', 'SWITCH_PATTERNS']);
    expect(fittingFeatures({ ...java25, container: 'DOCKER' })).toEqual(JAVA_FEATURES.map((option) => option.value));
  });

  it('el estilo recomendado usa records y todo lo que sirve', () => {
    expect(recommendedCodeStyle(java25)).toEqual({
      dataClasses: 'RECORD',
      features: [
        'SEALED_EXCEPTIONS', 'TEXT_BLOCKS', 'LOCAL_VAR', 'SWITCH_PATTERNS', 'VIRTUAL_THREADS', 'MARKDOWN_JAVADOC',
      ],
    });
  });

  it('ajustar un estilo quita lo que no sirve, conserva las clases de datos y ordena', () => {
    const style = fitCodeStyle(
      { dataClasses: 'CLASS', features: ['VIRTUAL_THREADS', 'TEXT_BLOCKS', 'MARKDOWN_JAVADOC'] },
      { ...java25, javaVersion: 21 },
    );

    expect(style).toEqual({ dataClasses: 'CLASS', features: ['TEXT_BLOCKS', 'VIRTUAL_THREADS'] });
  });

  it('ordena sin repetir y reconoce las características', () => {
    expect(sortFeatures(['LOCAL_VAR', 'SEALED_EXCEPTIONS', 'LOCAL_VAR'])).toEqual(['SEALED_EXCEPTIONS', 'LOCAL_VAR']);
    expect(isJavaFeature('TEXT_BLOCKS')).toBe(true);
    expect(isJavaFeature('STRING_TEMPLATES')).toBe(false);
    expect(isJavaFeature(7)).toBe(false);
  });
});