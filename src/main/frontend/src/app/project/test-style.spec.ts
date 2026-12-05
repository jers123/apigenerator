import { NO_CONSTRAINTS } from "../model/model-form";
import { Attribute, DomainModel, EMPTY_DOMAIN_MODEL, Entity } from "../model/model.models";
import { TestFeature } from "./project.models";
import { compareVersions, fitTestStyle, fittingTestFeatures, isTestFeature, modelHasDates, modelNeedsValidation, recommendedTestStyle, sortTestFeatures, testDependencyGroupIds, testFeatureProblem, TestStyleContext, testStyleContextOf } from "./test-style";

describe('test-style', () => {
  const ALL: readonly TestFeature[] = [
    'DISPLAY_NAME', 'NESTED', 'ORDERED_INTEGRATION', 'PARAMETERIZED', 'ARGUMENT_CAPTOR', 'TAGS',
    'DEFAULT_TIME_ZONE', 'SUITE', 'COVERAGE',
  ];

  const optional: Attribute = {
    id: 'a-1', name: 'nombre', columnName: null, type: { scalar: 'STRING', enumId: null },
    required: false, unique: false, constraints: NO_CONSTRAINTS,
  };
  const entity: Entity = {
    id: 'e-1', name: 'Nota', tableName: null, resourcePath: null, sequenceName: null, superclassId: null,
    attributes: [optional], relations: [],
  };
  const plain: DomainModel = { ...EMPTY_DOMAIN_MODEL, entities: [entity] };
  const full: DomainModel = {
    ...EMPTY_DOMAIN_MODEL,
    entities: [{
      ...entity,
      attributes: [
        { ...optional, required: true },
        { ...optional, id: 'a-2', name: 'fecha', type: { scalar: 'LOCAL_DATE', enumId: null } },
      ],
    }],
  };

  /** Proyecto con todo, salvo lo que se indique. */
  function context(changes: Partial<TestStyleContext> = {}): TestStyleContext {
    return {
      unitTests: true, entities: true, validations: true, integrationTests: true, dates: true,
      springBootVersion: '4.2.0', ...changes,
    };
  }

  it('compara versiones por sus números', () => {
    expect(compareVersions('4.2', '4.2.0')).toBe(0);
    expect(compareVersions('4.1.2', '4.2')).toBeLessThan(0);
    expect(compareVersions('4.10.0', '4.2')).toBeGreaterThan(0);
    expect(compareVersions('4.2.0-RC1', '4.2.0')).toBe(0);
  });

  it('un modelo vacío no tiene nada que probar', () => {
    expect(testStyleContextOf(EMPTY_DOMAIN_MODEL, true, true, null)).toEqual({
      unitTests: true, entities: false, validations: false, integrationTests: false, dates: false,
      springBootVersion: null,
    });
  });

  it('con obligatorios, fechas y base tiene todo', () => {
    expect(testStyleContextOf(full, true, true, '4.1.2')).toEqual(context({ springBootVersion: '4.1.2' }));
    expect(testStyleContextOf(full, false, true, null).integrationTests).toBe(false);
  });

  it('un texto opcional sin reglas no tiene validaciones ni fechas; la auditoría cuenta como fecha', () => {
    expect(modelNeedsValidation(plain)).toBe(false);
    expect(modelHasDates(plain)).toBe(false);
    expect(modelHasDates({ ...plain, audit: { createdAt: true, updatedAt: false } })).toBe(true);
  });

  it('una restricción o una relación obligatoria cuentan como validación', () => {
    const constrained: DomainModel = {
      ...plain, entities: [{ ...entity, attributes: [{ ...optional, constraints: { ...NO_CONSTRAINTS, maxLength: 9 } }] }],
    };
    const related: DomainModel = {
      ...plain,
      entities: [{
        ...entity,
        relations: [{
          id: 'r-1', name: 'padre', targetEntityId: 'e-1', cardinality: 'MANY_TO_ONE', required: true,
          inverseName: null, joinColumn: null, joinTable: null,
        }],
      }],
    };

    expect(modelNeedsValidation(constrained)).toBe(true);
    expect(modelNeedsValidation(related)).toBe(true);
  });

  it('sin pruebas ninguna opción aplica', () => {
    expect(ALL.map((feature) => testFeatureProblem(feature, context({ unitTests: false }))))
      .toEqual(ALL.map(() => 'Activa las pruebas'));
  });

  it('cada opción explica lo que le falta', () => {
    expect(testFeatureProblem('NESTED', context({ entities: false }))).toContain('entidad');
    expect(testFeatureProblem('ORDERED_INTEGRATION', context({ integrationTests: false }))).toContain('integración');
    expect(testFeatureProblem('PARAMETERIZED', context({ validations: false }))).toContain('obligatorios');
    expect(testFeatureProblem('DEFAULT_TIME_ZONE', context({ dates: false }))).toContain('fecha');
    expect(testFeatureProblem('TAGS', context({ entities: false }))).toBeNull();
  });

  it('la zona horaria necesita Spring Boot 4.2; sin versión conocida no se bloquea', () => {
    expect(testFeatureProblem('DEFAULT_TIME_ZONE', context({ springBootVersion: '4.1.2' })))
      .toBe('Necesita Spring Boot 4.2 o superior (JUnit 6.1)');
    expect(testFeatureProblem('DEFAULT_TIME_ZONE', context({ springBootVersion: '4.2.0' }))).toBeNull();
    expect(testFeatureProblem('DEFAULT_TIME_ZONE', context({ springBootVersion: null }))).toBeNull();
  });

  it('en un proyecto con todo sirven todas, en orden', () => {
    expect(fittingTestFeatures(context())).toEqual(ALL);
  });

  it('las recomendadas son @DisplayName, @Nested, @ParameterizedTest y @Captor', () => {
    expect(recommendedTestStyle()).toEqual({ features: ['DISPLAY_NAME', 'NESTED', 'PARAMETERIZED', 'ARGUMENT_CAPTOR'] });
  });

  it('al ajustar quita lo que no aplica y ordena el resto', () => {
    const style = { features: ['COVERAGE', 'NESTED', 'DISPLAY_NAME'] as TestFeature[] };

    expect(fitTestStyle(style, context({ entities: false }))).toEqual({ features: ['DISPLAY_NAME', 'COVERAGE'] });
    expect(sortTestFeatures(['TAGS', 'DISPLAY_NAME', 'TAGS'])).toEqual(['DISPLAY_NAME', 'TAGS']);
  });

  it('reconoce solo las opciones conocidas', () => {
    expect(isTestFeature('NESTED')).toBe(true);
    expect(isTestFeature('MUTATION')).toBe(false);
    expect(isTestFeature(3)).toBe(false);
  });

  it('la suite y JaCoCo agregan sus grupos en orden', () => {
    const groups = { suiteGroupId: 'junit-platform-suite', coverageGroupId: 'jacoco' };

    expect(testDependencyGroupIds({ features: ['COVERAGE', 'SUITE'] }, groups))
      .toEqual(['junit-platform-suite', 'jacoco']);
    expect(testDependencyGroupIds({ features: ['DISPLAY_NAME'] }, groups)).toEqual([]);
    expect(testDependencyGroupIds({ features: ['SUITE'] }, null)).toEqual([]);
  });
});