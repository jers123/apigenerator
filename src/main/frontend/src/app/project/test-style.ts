import { AttributeConstraints, DomainModel, SCALAR_TYPES, ScalarType } from "../model/model.models";
import { TEST_FEATURES, TestDependencyGroups, TestFeature, TestFeatureOption, TestStyle } from "./project.models";

/** Lo que decide si una opción del estilo de las pruebas sirve para el proyecto. */
export interface TestStyleContext {
  /** Si se generan pruebas. */
  readonly unitTests: boolean;
  /** Si el modelo tiene al menos una entidad. */
  readonly entities: boolean;
  /** Si hay atributos obligatorios o con restricciones, o relaciones obligatorias. */
  readonly validations: boolean;
  /** Si hay pruebas de integración: base de desarrollo y entidades. */
  readonly integrationTests: boolean;
  /** Si hay atributos de fecha u hora, o campos de auditoría. */
  readonly dates: boolean;
  /** Versión de Spring Boot del proyecto, o `null` si aún no se conoce. */
  readonly springBootVersion: string | null;
}

/**
 * Indica si un atributo tiene alguna restricción; igual que
 * `AttributeConstraints.hasAny` del backend.
 * @param constraints restricciones del atributo
 * @returns `true` si alguna está definida
 */
export function hasAnyConstraint(constraints: AttributeConstraints): boolean {
  return (
    constraints.minLength !== null ||
    constraints.maxLength !== null ||
    constraints.min !== null ||
    constraints.max !== null ||
    constraints.integerDigits !== null ||
    constraints.fractionDigits !== null ||
    constraints.pattern !== null ||
    constraints.email ||
    constraints.temporal !== null
  );
}

/**
 * Atributos del modelo: los de las superclases y los de las entidades.
 * @param model modelo
 * @returns todos los atributos
 */
function attributesOf(model: DomainModel): DomainModel['entities'][number]['attributes'] {
  return [
    ...model.superclasses.flatMap((superclass) => superclass.attributes),
    ...model.entities.flatMap((entity) => entity.attributes),
  ];
}

/**
 * Indica si el modelo genera validaciones; misma regla que el grupo de
 * validación del backend.
 * @param model modelo
 * @returns `true` si algún atributo es obligatorio o tiene restricciones, o
 *   alguna relación es obligatoria
 */
export function modelNeedsValidation(model: DomainModel): boolean {
  return (
    attributesOf(model).some((attribute) => attribute.required || hasAnyConstraint(attribute.constraints)) ||
    model.entities.some((entity) => entity.relations.some((relation) => relation.required))
  );
}

/**
 * Indica si un tipo simple es de fecha u hora.
 * @param scalar tipo simple, o `null` si es un enum
 * @returns `true` para las familias temporal y de horas
 */
function isDateOrTime(scalar: ScalarType | null): boolean {
  const family = SCALAR_TYPES.find((option) => option.value === scalar)?.family;
  return family === 'TEMPORAL' || family === 'TIME';
}

/**
 * Indica si el modelo guarda fechas u horas.
 * @param model modelo
 * @returns `true` con campos de auditoría o algún atributo de fecha u hora
 */
export function modelHasDates(model: DomainModel): boolean {
  return model.audit.createdAt || model.audit.updatedAt
    || attributesOf(model).some((attribute) => isDateOrTime(attribute.type.scalar));
}

/**
 * Calcula el contexto de un proyecto; mismas reglas que `TestStyleContext.of`
 * del backend.
 * @param model modelo del proyecto
 * @param hasDatabase si hay base de datos de desarrollo
 * @param unitTests si se generan pruebas
 * @param springBootVersion versión de Spring Boot, o `null` si no se conoce
 * @returns lo que tiene el proyecto
 */
export function testStyleContextOf(
  model: DomainModel,
  hasDatabase: boolean,
  unitTests: boolean,
  springBootVersion: string | null,
): TestStyleContext {
  const entities = model.entities.length > 0;
  return {
    unitTests,
    entities,
    validations: entities && modelNeedsValidation(model),
    integrationTests: entities && hasDatabase,
    dates: entities && modelHasDates(model),
    springBootVersion,
  };
}

/**
 * Número al inicio de una parte de una versión.
 * @param part parte, por ejemplo `0-RC1`
 * @returns el número, o 0 si no empieza con dígitos
 */
function leadingNumber(part: string | undefined): number {
  const match = /^\d+/.exec(part ?? '');
  return match ? Number(match[0]) : 0;
}

/**
 * Compara dos versiones por sus partes numéricas; igual que
 * `TestToolVersions.compare` del backend.
 * @param a primera versión
 * @param b segunda versión
 * @returns negativo si `a` es anterior, 0 si son iguales, positivo si es posterior
 */
export function compareVersions(a: string, b: string): number {
  const left = a.split('.');
  const right = b.split('.');
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = leadingNumber(left[i]) - leadingNumber(right[i]);
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
}

/**
 * Opción de una característica de las pruebas.
 * @param feature opción
 * @returns su descripción; todas las opciones tienen una
 */
export function testFeatureOption(feature: TestFeature): TestFeatureOption {
  return TEST_FEATURES.find((option) => option.value === feature) ?? TEST_FEATURES[0];
}

/**
 * Motivo por el que una opción no sirve para el proyecto; mismas reglas que
 * `TestStyle.requireFits` y `TestToolVersions` del backend.
 * @param feature opción
 * @param context lo que tiene el proyecto
 * @returns el motivo, o `null` si sirve
 */
export function testFeatureProblem(feature: TestFeature, context: TestStyleContext): string | null {
  if (!context.unitTests) {
    return 'Activa las pruebas';
  }
  const option = testFeatureOption(feature);
  switch (option.requirement) {
    case 'ENTITIES':
      if (!context.entities) {
        return 'Necesita al menos una entidad en «Modelo»';
      }
      break;
    case 'VALIDATIONS':
      if (!context.validations) {
        return 'Necesita atributos obligatorios o con restricciones en «Modelo»';
      }
      break;
    case 'INTEGRATION_TESTS':
      if (!context.integrationTests) {
        return 'Se usa en las pruebas de integración: necesita una base de desarrollo y al menos una entidad';
      }
      break;
    case 'DATES':
      if (!context.dates) {
        return 'Necesita atributos de fecha u hora, o auditoría, en «Modelo»';
      }
      break;
    case 'NONE':
      break;
  }
  if (option.minSpringBoot !== null && context.springBootVersion !== null
    && compareVersions(context.springBootVersion, option.minSpringBoot) < 0) {
    return `Necesita Spring Boot ${option.minSpringBoot} o superior (JUnit 6.1)`;
  }
  return null;
}

/**
 * Opciones que sirven para el proyecto.
 * @param context lo que tiene el proyecto
 * @returns las que no tienen motivo en contra, en el orden de {@link TEST_FEATURES}
 */
export function fittingTestFeatures(context: TestStyleContext): readonly TestFeature[] {
  return TEST_FEATURES.map((option) => option.value).filter((feature) => testFeatureProblem(feature, context) === null);
}

/**
 * Estilo de un proyecto nuevo o de un borrador que no lo trae: las opciones
 * recomendadas, apliquen o no todavía.
 * @returns `@DisplayName`, `@Nested`, `@ParameterizedTest` y `@Captor`
 */
export function recommendedTestStyle(): TestStyle {
  return { features: TEST_FEATURES.filter((option) => option.recommended).map((option) => option.value) };
}

/**
 * Ordena unas opciones como las ofrece el backend, sin repetir.
 * @param features opciones en cualquier orden
 * @returns las mismas, en el orden de {@link TEST_FEATURES}
 */
export function sortTestFeatures(features: readonly TestFeature[]): readonly TestFeature[] {
  return TEST_FEATURES.map((option) => option.value).filter((feature) => features.includes(feature));
}

/**
 * Quita las opciones que no sirven para el proyecto y ordena las demás.
 * @param style estilo elegido
 * @param context lo que tiene el proyecto
 * @returns el estilo con solo lo que sirve
 */
export function fitTestStyle(style: TestStyle, context: TestStyleContext): TestStyle {
  return {
    features: sortTestFeatures(style.features).filter((feature) => testFeatureProblem(feature, context) === null),
  };
}

/**
 * Indica si un valor es una opción conocida.
 * @param value valor leído
 * @returns `true` si es una de {@link TEST_FEATURES}
 */
export function isTestFeature(value: unknown): value is TestFeature {
  return TEST_FEATURES.some((option) => option.value === value);
}

/**
 * Grupos del catálogo que agrega un estilo; misma regla que
 * `TestDependencyGroups.requiredBy` del backend.
 * @param style estilo que se enviará, ya ajustado al proyecto
 * @param groups ids configurados en el servidor, o `null` si aún no llegan
 * @returns suite y cobertura, solo los que aplican y en ese orden
 */
export function testDependencyGroupIds(style: TestStyle, groups: TestDependencyGroups | null): readonly string[] {
  if (!groups) {
    return [];
  }
  const ids: string[] = [];
  if (style.features.includes('SUITE')) {
    ids.push(groups.suiteGroupId);
  }
  if (style.features.includes('COVERAGE')) {
    ids.push(groups.coverageGroupId);
  }
  return ids;
}