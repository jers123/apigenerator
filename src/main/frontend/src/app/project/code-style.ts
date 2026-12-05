import { CodeStyle, ContainerRuntime, JAVA_FEATURES, JavaFeature, JavaFeatureOption } from "./project.models";

/** Lo que decide si una característica de Java sirve para el proyecto. */
export interface CodeStyleContext {
  /** Versión de Java del proyecto. */
  readonly javaVersion: number;
  /** Si usa la pila reactiva. */
  readonly reactive: boolean;
  /** Herramienta de contenedores. */
  readonly container: ContainerRuntime;
  /** Si lleva Javadoc. */
  readonly javadoc: boolean;
}

/**
 * Opción de una característica.
 * @param feature característica
 * @returns su opción; todas las características tienen una
 */
export function featureOption(feature: JavaFeature): JavaFeatureOption {
  return JAVA_FEATURES.find((option) => option.value === feature) ?? JAVA_FEATURES[0];
}

/**
 * Motivo por el que una característica no sirve para el proyecto; mismas
 * reglas y mismo orden que `CodeStyle.problemOf` del backend.
 * @param feature característica
 * @param context versión, pila, contenedores y Javadoc del proyecto
 * @returns el motivo, o `null` si sirve
 */
export function featureProblem(feature: JavaFeature, context: CodeStyleContext): string | null {
  const option = featureOption(feature);
  if (context.javaVersion < option.minJavaVersion) {
    return `Necesita Java ${option.minJavaVersion} o superior`;
  }
  switch (feature) {
    case 'VIRTUAL_THREADS':
      return context.reactive ? 'No aplica a un proyecto reactivo: WebFlux ya usa pocos hilos' : null;
    case 'MARKDOWN_JAVADOC':
      return context.javadoc ? null : 'Necesita el Javadoc activado en «Opciones»';
    case 'CONTAINER_JVM':
      return context.container === 'NONE' ? 'Se configura en la imagen: elige Docker o Podman' : null;
    default:
      return null;
  }
}

/**
 * Características que sirven para el proyecto.
 * @param context versión, pila, contenedores y Javadoc del proyecto
 * @returns las que no tienen motivo en contra, en el orden de {@link JAVA_FEATURES}
 */
export function fittingFeatures(context: CodeStyleContext): readonly JavaFeature[] {
  return JAVA_FEATURES.map((option) => option.value).filter((feature) => featureProblem(feature, context) === null);
}

/**
 * Estilo de un proyecto nuevo o de un borrador que no lo trae: records y
 * todo lo que sirve para el proyecto.
 * @param context versión, pila, contenedores y Javadoc del proyecto
 * @returns estilo recomendado
 */
export function recommendedCodeStyle(context: CodeStyleContext): CodeStyle {
  return { dataClasses: 'RECORD', features: fittingFeatures(context) };
}

/**
 * Quita las características que no sirven para el proyecto y ordena las demás.
 * @param style estilo elegido
 * @param context versión, pila, contenedores y Javadoc del proyecto
 * @returns el estilo con las mismas clases de datos y solo lo que sirve
 */
export function fitCodeStyle(style: CodeStyle, context: CodeStyleContext): CodeStyle {
  return {
    dataClasses: style.dataClasses,
    features: sortFeatures(style.features).filter((feature) => featureProblem(feature, context) === null),
  };
}

/**
 * Ordena unas características como las ofrece el backend, sin repetir.
 * @param features características en cualquier orden
 * @returns las mismas, en el orden de {@link JAVA_FEATURES}
 */
export function sortFeatures(features: readonly JavaFeature[]): readonly JavaFeature[] {
  return JAVA_FEATURES.map((option) => option.value).filter((feature) => features.includes(feature));
}

/**
 * Indica si un valor es una característica conocida.
 * @param value valor leído
 * @returns `true` si es una de {@link JAVA_FEATURES}
 */
export function isJavaFeature(value: unknown): value is JavaFeature {
  return JAVA_FEATURES.some((option) => option.value === value);
}