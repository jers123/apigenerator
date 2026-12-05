import { addAttribute, addCustomHandler, addEntity, addEnum, addEnumValue, addErrorField, addRelation, addSuperclass, allowsSubresource, applyCardinalityRules, applySqlTypes, attributeConstraintRules, attributesUsingEnum, clearUnsupportedConstraints, compatibleGenerations, constraintRules, filterModes, ID_TYPES, isToMany, missingBuiltInFields, modelForm, moveEnumValue, moveErrorField, newElementId, NO_CONSTRAINTS, NO_RULES, parentCandidates, relationsPointingTo, removeEntity, removeEnum, removeEnumValue, removeErrorField, removeErrorHandler, removeSuperclass, toDomainModel, writesErrorField } from "./model-form";
import { Attribute, AttributeConstraints, DEFAULT_ERROR_RESPONSE, DomainModel, EMPTY_DOMAIN_MODEL, ErrorHandler, ErrorResponse, ModelEnum, SCALAR_TYPES, ScalarType } from "./model.models";

describe('model-form', () => {
  const attribute = (
    id: string,
    name: string,
    scalar: ScalarType,
    constraints: AttributeConstraints = NO_CONSTRAINTS,
  ): Attribute => ({
    id,
    name,
    columnName: null,
    type: { scalar, enumId: null },
    required: true,
    unique: false,
    constraints,
  });

  /** Auditable ← Documento; Cliente hereda de Auditable y Pedido de Documento, con Pedido N‑1 Cliente. */
  const model: DomainModel = {
    idSettings: { type: 'LONG', generation: 'SEQUENCE', placement: 'ROOT_SUPERCLASS' },
    audit: { createdAt: true, updatedAt: false },
    superclasses: [
      { id: 's-auditable', name: 'Auditable', parentId: null, attributes: [attribute('a-activo', 'activo', 'BOOLEAN')] },
      { id: 's-documento', name: 'Documento', parentId: 's-auditable', attributes: [] },
    ],
    entities: [
      {
        id: 'e-cliente',
        name: 'Cliente',
        tableName: null,
        resourcePath: null,
        sequenceName: null,
        superclassId: 's-auditable',
        attributes: [attribute('a-nombre', 'nombre', 'STRING', { ...NO_CONSTRAINTS, maxLength: 120 })],
        relations: [],
      },
      {
        id: 'e-pedido',
        name: 'Pedido',
        tableName: 'pedidos',
        resourcePath: '/pedidos',
        sequenceName: 'pedido_seq',
        superclassId: 's-documento',
        attributes: [
          attribute('a-total', 'total', 'BIG_DECIMAL', { ...NO_CONSTRAINTS, min: 0, integerDigits: 10, fractionDigits: 2 }),
        ],
        relations: [
          {
            id: 'r-cliente',
            name: 'cliente',
            targetEntityId: 'e-cliente',
            cardinality: 'MANY_TO_ONE',
            required: true,
            inverseName: 'pedidos',
            joinColumn: null,
            joinTable: null,
          },
        ],
      },
    ],
  };

  /** El mismo modelo con tipos SQL elegidos en el id y en dos atributos. */
  const withSqlTypes: DomainModel = {
    ...model,
    idSettings: { ...model.idSettings, sqlType: 'bigint' },
    superclasses: [
      { ...model.superclasses[0], attributes: [{ ...model.superclasses[0].attributes[0], sqlType: 'boolean' }] },
      model.superclasses[1],
    ],
    entities: [
      { ...model.entities[0], attributes: [{ ...model.entities[0].attributes[0], sqlType: 'text' }] },
      model.entities[1],
    ],
  };

  /** Enum de estados con un valor con etiqueta y otro sin ella. */
  const status: ModelEnum = {
    id: 'n-estado',
    name: 'EstadoPedido',
    values: [
      { id: 'v-1', name: 'PENDIENTE_PAGO', label: 'Pendiente de pago' },
      { id: 'v-2', name: 'PAGADO', label: null },
    ],
  };

  /** El modelo con el enum, usado por un atributo de Pedido y otro de Auditable. */
  const withEnum: DomainModel = {
    ...model,
    superclasses: [
      {
        ...model.superclasses[0],
        attributes: [...model.superclasses[0].attributes,
          { ...attribute('a-origen', 'origen', 'STRING'), type: { scalar: null, enumId: 'n-estado' } }],
      },
      model.superclasses[1],
    ],
    entities: [
      model.entities[0],
      {
        ...model.entities[1],
        attributes: [...model.entities[1].attributes,
          { ...attribute('a-estado', 'estado', 'STRING'), type: { scalar: null, enumId: 'n-estado' } }],
      },
    ],
    enums: [status],
  };

  it('un modelo existente vuelve a la API exactamente igual', () => {
    expect(toDomainModel(modelForm(model))).toEqual(model);
  });

  it('conserva los tipos SQL elegidos; sin tipo SQL no envía el campo', () => {
    const converted = toDomainModel(modelForm(withSqlTypes));

    expect(converted).toEqual(withSqlTypes);
    expect('sqlType' in converted.entities[1].attributes[0]).toBe(false);
  });

  it('conserva los enums y los atributos que los usan; sin enums no envía el campo', () => {
    expect(toDomainModel(modelForm(withEnum))).toEqual(withEnum);
    expect('enums' in toDomainModel(modelForm(model))).toBe(false);
  });

  it('recorta los enums y deja null las etiquetas vacías', () => {
    const form = modelForm(withEnum);
    const modelEnum = form.controls.enums.at(0);
    modelEnum.controls.name.setValue('  EstadoPedido ');
    modelEnum.controls.values.at(0).patchValue({ name: ' PENDIENTE ', label: '   ' });

    const [converted] = toDomainModel(form).enums ?? [];

    expect(converted.name).toBe('EstadoPedido');
    expect(converted.values[0]).toEqual({ id: 'v-1', name: 'PENDIENTE', label: null });
  });

  it('un atributo enum no envía tipo simple ni tipo SQL', () => {
    const form = modelForm(withEnum);
    const state = form.controls.entities.at(1).controls.attributes.at(1);
    state.controls.sqlType.setValue('text');

    const converted = toDomainModel(form).entities[1].attributes[1];

    expect(converted.type).toEqual({ scalar: null, enumId: 'n-estado' });
    expect('sqlType' in converted).toBe(false);
  });

  it('sin modelo empieza con el modelo vacío por defecto', () => {
    expect(toDomainModel(modelForm())).toEqual(EMPTY_DOMAIN_MODEL);
  });

  it('copia los tipos SQL de un modelo ajustado por id interno, sin tocar lo demás', () => {
    const form = modelForm(withSqlTypes);
    const fitted: DomainModel = {
      ...withSqlTypes,
      idSettings: { ...withSqlTypes.idSettings, sqlType: 'number(19,0)' },
      superclasses: [{ ...withSqlTypes.superclasses[0], attributes: [{ ...withSqlTypes.superclasses[0].attributes[0], sqlType: null }] }, withSqlTypes.superclasses[1]],
      entities: [
        { ...withSqlTypes.entities[0], attributes: [{ ...withSqlTypes.entities[0].attributes[0], sqlType: 'clob' }] },
        withSqlTypes.entities[1],
      ],
    };

    applySqlTypes(form, fitted);

    const result = toDomainModel(form);
    expect(result.idSettings.sqlType).toBe('number(19,0)');
    expect(result.superclasses[0].attributes[0].sqlType).toBeUndefined();
    expect(result.entities[0].attributes[0].sqlType).toBe('clob');
    expect(result.entities[0].attributes[0].name).toBe('nombre');
  });

  it('los ids nuevos llevan el prefijo de su tipo y no se repiten', () => {
    expect(newElementId('entity')).toMatch(/^e-/);
    expect(newElementId('superclass')).toMatch(/^s-/);
    expect(newElementId('attribute')).toMatch(/^a-/);
    expect(newElementId('relation')).toMatch(/^r-/);
    expect(newElementId('enum')).toMatch(/^n-/);
    expect(newElementId('value')).toMatch(/^v-/);
    expect(newElementId('errorField')).toMatch(/^f-/);
    expect(newElementId('errorHandler')).toMatch(/^h-/);
    expect(newElementId('entity')).not.toBe(newElementId('entity'));
  });

  it('recorta los nombres y deja null los textos opcionales vacíos', () => {
    const form = modelForm(model);
    const order = form.controls.entities.at(1);
    order.patchValue({ name: '  Pedido  ', tableName: '   ', resourcePath: '', sequenceName: ' ' });
    order.controls.relations.at(0).patchValue({ inverseName: '  ' });

    const converted = toDomainModel(form).entities[1];

    expect(converted.name).toBe('Pedido');
    expect(converted.tableName).toBeNull();
    expect(converted.resourcePath).toBeNull();
    expect(converted.sequenceName).toBeNull();
    expect(converted.relations[0].inverseName).toBeNull();
  });

  it('agrega entidades, atributos y relaciones con ids propios', () => {
    const form = modelForm();
    const product = addEntity(form);
    const price = addAttribute(product.controls.attributes);
    const self = addRelation(product, product.controls.id.value);

    const [entity] = toDomainModel(form).entities;

    expect(entity.id).toMatch(/^e-/);
    expect(entity.attributes[0].id).toBe(price.controls.id.value);
    expect(entity.attributes[0].type).toEqual({ scalar: 'STRING', enumId: null });
    expect(entity.attributes[0].sqlType).toBeUndefined();
    expect(entity.relations[0].id).toBe(self.controls.id.value);
    expect(entity.relations[0].targetEntityId).toBe(entity.id);
    expect(entity.relations[0].cardinality).toBe('MANY_TO_ONE');
    expect(entity.api).toBeUndefined();
  });

  it('agrega enums sin valores y valores vacíos con ids propios', () => {
    const form = modelForm();
    const modelEnum = addEnum(form);
    expect(modelEnum.controls.values.length).toBe(0);

    const value = addEnumValue(modelEnum);
    const [converted] = toDomainModel(form).enums ?? [];

    expect(converted.id).toMatch(/^n-/);
    expect(converted.values).toEqual([{ id: value.controls.id.value, name: '', label: null }]);
  });

  it('mueve los valores de un enum y no se sale de los bordes', () => {
    const form = modelForm(withEnum);
    const modelEnum = form.controls.enums.at(0);
    const names = () => modelEnum.controls.values.getRawValue().map((value) => value.name);

    moveEnumValue(modelEnum, 1, -1);
    expect(names()).toEqual(['PAGADO', 'PENDIENTE_PAGO']);

    moveEnumValue(modelEnum, 0, -1);
    moveEnumValue(modelEnum, 1, 1);
    expect(names()).toEqual(['PAGADO', 'PENDIENTE_PAGO']);

    removeEnumValue(modelEnum, 0);
    expect(names()).toEqual(['PENDIENTE_PAGO']);
  });

  it('lista los atributos que usan un enum, de superclases y de entidades', () => {
    expect(attributesUsingEnum(modelForm(withEnum), 'n-estado')).toEqual(['Auditable › origen', 'Pedido › estado']);
    expect(attributesUsingEnum(modelForm(withEnum), 'n-nada')).toEqual([]);
  });

  it('al borrar un enum sus atributos pasan a String con el tipo SQL indicado', () => {
    const form = modelForm(withEnum);

    removeEnum(form, 'n-estado', 'varchar({length})');

    const result = toDomainModel(form);
    expect('enums' in result).toBe(false);
    expect(result.entities[1].attributes[1].type).toEqual({ scalar: 'STRING', enumId: null });
    expect(result.entities[1].attributes[1].sqlType).toBe('varchar({length})');
    expect(result.superclasses[0].attributes[1].type).toEqual({ scalar: 'STRING', enumId: null });
    expect(result.entities[0].attributes[0].type).toEqual({ scalar: 'STRING', enumId: null });
    expect(result.entities[0].attributes[0].sqlType).toBeUndefined();
  });

  it('sin base de datos, al borrar un enum sus atributos pasan a String sin tipo SQL', () => {
    const form = modelForm(withEnum);

    removeEnum(form, 'n-estado');

    expect(toDomainModel(form).entities[1].attributes[1].sqlType).toBeUndefined();
  });

  it('borrar un enum inexistente no cambia nada', () => {
    const form = modelForm(withEnum);

    removeEnum(form, 'n-nada');

    expect(toDomainModel(form)).toEqual(withEnum);
  });

  it('al borrar una entidad también se borran las relaciones que apuntan a ella', () => {
    const form = modelForm(model);

    expect(relationsPointingTo(form, 'e-cliente')).toBe(1);
    removeEntity(form, 'e-cliente');

    const result = toDomainModel(form);
    expect(result.entities.map((entity) => entity.id)).toEqual(['e-pedido']);
    expect(result.entities[0].relations).toEqual([]);
  });

  it('borrar una entidad inexistente no cambia nada', () => {
    const form = modelForm(model);

    removeEntity(form, 'e-nada');

    expect(toDomainModel(form)).toEqual(model);
  });

  it('al borrar una superclase sus hijas y entidades heredan del padre de la borrada', () => {
    const form = modelForm(model);
    const child = addSuperclass(form, 's-documento');

    removeSuperclass(form, 's-documento');

    const result = toDomainModel(form);
    expect(result.superclasses.map((superclass) => superclass.id)).toEqual(['s-auditable', child.controls.id.value]);
    expect(result.superclasses[1].parentId).toBe('s-auditable');
    expect(result.entities[1].superclassId).toBe('s-auditable');
  });

  it('al borrar una raíz, sus hijas quedan como raíces', () => {
    const form = modelForm(model);

    removeSuperclass(form, 's-auditable');

    const result = toDomainModel(form);
    expect(result.superclasses[0].parentId).toBeNull();
    expect(result.entities[0].superclassId).toBeNull();
  });

  it('una superclase no puede elegir como padre a sí misma ni a sus descendientes', () => {
    const form = modelForm(model);
    const grandchild = addSuperclass(form, 's-documento');

    expect(parentCandidates(form, 's-auditable')).toEqual([]);
    expect(parentCandidates(form, 's-documento').map((s) => s.id)).toEqual(['s-auditable']);
    expect(parentCandidates(form, grandchild.controls.id.value).map((s) => s.id)).toEqual([
      's-auditable',
      's-documento',
    ]);
  });

  it('ofrece los 22 tipos del backend', () => {
    expect(SCALAR_TYPES).toHaveLength(22);
    expect(SCALAR_TYPES.find((type) => type.value === 'BYTES')?.label).toBe('byte[]');
  });

  it('las restricciones permitidas dependen de la familia del tipo', () => {
    const none = { length: false, text: false, range: false, digits: false, temporal: false };

    expect(constraintRules('STRING')).toEqual({ ...none, length: true, text: true });
    expect(constraintRules('TEXT')).toEqual({ ...none, length: true, text: true });
    expect(constraintRules('BYTES')).toEqual({ ...none, length: true });
    expect(constraintRules('INTEGER')).toEqual({ ...none, range: true });
    expect(constraintRules('BIG_INTEGER')).toEqual({ ...none, range: true });
    expect(constraintRules('FLOAT')).toEqual({ ...none, range: true });
    expect(constraintRules('BIG_DECIMAL')).toEqual({ ...none, range: true, digits: true });
    expect(constraintRules('LOCAL_DATE')).toEqual({ ...none, temporal: true });
    expect(constraintRules('YEAR')).toEqual({ ...none, temporal: true });
    expect(constraintRules('ZONED_DATE_TIME')).toEqual({ ...none, temporal: true });
    expect(constraintRules('LOCAL_TIME')).toEqual(none);
    expect(constraintRules('OFFSET_TIME')).toEqual(none);
    expect(constraintRules('DURATION')).toEqual(none);
  });

  it('un atributo enum no admite restricciones y al pasar a enum se limpian todas', () => {
    const form = modelForm(model);
    const name = form.controls.entities.at(0).controls.attributes.at(0);
    name.controls.constraints.patchValue({ pattern: '[a-z]+', email: true });

    name.controls.enumId.setValue('n-estado');
    clearUnsupportedConstraints(name);

    expect(attributeConstraintRules(name)).toEqual(NO_RULES);
    expect(toDomainModel(form).entities[0].attributes[0].constraints).toEqual(NO_CONSTRAINTS);
  });

  it('al cambiar de tipo se limpian las restricciones que el nuevo no admite', () => {
    const form = modelForm(model);
    const name = form.controls.entities.at(0).controls.attributes.at(0);
    name.controls.constraints.patchValue({ pattern: '[a-z]+', email: true });

    name.controls.type.setValue('BIG_DECIMAL');
    clearUnsupportedConstraints(name);

    expect(toDomainModel(form).entities[0].attributes[0].constraints).toEqual(NO_CONSTRAINTS);
  });

  it('de texto a byte[] conserva la longitud pero quita patrón y email', () => {
    const form = modelForm(model);
    const name = form.controls.entities.at(0).controls.attributes.at(0);
    name.controls.constraints.patchValue({ pattern: '[a-z]+', email: true });

    name.controls.type.setValue('BYTES');
    clearUnsupportedConstraints(name);

    expect(toDomainModel(form).entities[0].attributes[0].constraints).toEqual({ ...NO_CONSTRAINTS, maxLength: 120 });
  });

  it('las restricciones que el nuevo tipo admite se conservan', () => {
    const form = modelForm(model);
    const total = form.controls.entities.at(1).controls.attributes.at(0);

    total.controls.type.setValue('INTEGER');
    clearUnsupportedConstraints(total);

    const constraints = toDomainModel(form).entities[1].attributes[0].constraints;
    expect(constraints.min).toBe(0);
    expect(constraints.integerDigits).toBeNull();
    expect(constraints.fractionDigits).toBeNull();
  });

  it('una colección deja de ser obligatoria y solo N‑N conserva la tabla intermedia', () => {
    const relation = modelForm(model).controls.entities.at(1).controls.relations.at(0);
    relation.patchValue({ joinTable: 'pedido_cliente' });

    relation.controls.cardinality.setValue('MANY_TO_MANY');
    applyCardinalityRules(relation);
    expect(relation.controls.required.value).toBe(false);
    expect(relation.controls.joinTable.value).toBe('pedido_cliente');

    relation.controls.cardinality.setValue('ONE_TO_ONE');
    applyCardinalityRules(relation);
    expect(relation.controls.joinTable.value).toBe('');
  });

  it('sabe qué cardinalidades son colecciones', () => {
    expect(isToMany('ONE_TO_MANY')).toBe(true);
    expect(isToMany('MANY_TO_MANY')).toBe(true);
    expect(isToMany('MANY_TO_ONE')).toBe(false);
    expect(isToMany('ONE_TO_ONE')).toBe(false);
  });

  it('solo ofrece como id los tipos que pueden serlo, y sus estrategias compatibles', () => {
    expect(ID_TYPES.map((type) => type.value)).toEqual(['STRING', 'INTEGER', 'LONG', 'SHORT', 'UUID']);
    expect(compatibleGenerations('UUID').map((g) => g.value)).toEqual(['UUID', 'ASSIGNED']);
    expect(compatibleGenerations('LONG').map((g) => g.value)).toEqual(['IDENTITY', 'SEQUENCE', 'ASSIGNED']);
    expect(compatibleGenerations('SHORT').map((g) => g.value)).toEqual(['IDENTITY', 'SEQUENCE', 'ASSIGNED']);
  });

  describe('API', () => {
    /** El modelo con Cliente paginado, búsqueda por nombre, nombre filtrable y de solo escritura, y sub‑recurso. */
    const withApi: DomainModel = {
      ...model,
      entities: [
        {
          ...model.entities[0],
          attributes: [{ ...model.entities[0].attributes[0], unique: true, access: 'WRITE_ONLY', filter: 'CONTAINS' }],
          api: { operations: ['LIST', 'GET', 'UPDATE'], listing: 'PAGED', lookupAttributeIds: ['a-nombre'] },
        },
        { ...model.entities[1], relations: [{ ...model.entities[1].relations[0], subresource: true }] },
      ],
    };

    it('conserva la API, el acceso, el filtro y el sub‑recurso', () => {
      expect(toDomainModel(modelForm(withApi))).toEqual(withApi);
    });

    it('lo que es igual al de fábrica no se envía', () => {
      const result = toDomainModel(modelForm(model));

      expect('api' in result.entities[0]).toBe(false);
      expect('access' in result.entities[0].attributes[0]).toBe(false);
      expect('filter' in result.entities[0].attributes[0]).toBe(false);
      expect('subresource' in result.entities[1].relations[0]).toBe(false);
      expect('errorResponse' in result).toBe(false);
    });

    it('envía las operaciones en el orden del backend y sin repetir', () => {
      const form = modelForm(model);
      form.controls.entities.at(0).controls.api.controls.operations.setValue(['DELETE', 'LIST', 'DELETE']);

      expect(toDomainModel(form).entities[0].api?.operations).toEqual(['LIST', 'DELETE']);
    });

    it('volver a la API de fábrica deja de enviarla', () => {
      const form = modelForm(withApi);
      form.controls.entities.at(0).controls.api.setValue({
        operations: ['DELETE', 'REPLACE', 'CREATE', 'GET', 'LIST'], listing: 'FULL', lookupAttributeIds: [],
      });

      expect('api' in toDomainModel(form).entities[0]).toBe(false);
    });

    it('cada tipo admite sus filtros, como el backend', () => {
      expect(filterModes('STRING')).toEqual(['NONE', 'CONTAINS']);
      expect(filterModes('TEXT')).toEqual(['NONE']);
      expect(filterModes('BYTES')).toEqual(['NONE']);
      expect(filterModes('INTEGER')).toEqual(['NONE', 'EQUALS', 'RANGE']);
      expect(filterModes('LOCAL_DATE')).toEqual(['NONE', 'EQUALS', 'RANGE']);
      expect(filterModes('DURATION')).toEqual(['NONE', 'EQUALS', 'RANGE']);
      expect(filterModes('BOOLEAN')).toEqual(['NONE', 'EQUALS']);
      expect(filterModes('UUID')).toEqual(['NONE', 'EQUALS']);
      expect(filterModes('STRING', true)).toEqual(['NONE', 'EQUALS']);
    });

    it('al cambiar de tipo se quita el filtro que el nuevo no admite y se conserva el que sí', () => {
      const form = modelForm(withApi);
      const name = form.controls.entities.at(0).controls.attributes.at(0);

      name.controls.type.setValue('INTEGER');
      clearUnsupportedConstraints(name);
      expect(name.controls.filter.value).toBe('NONE');

      name.controls.filter.setValue('RANGE');
      name.controls.type.setValue('BIG_DECIMAL');
      clearUnsupportedConstraints(name);
      expect(name.controls.filter.value).toBe('RANGE');
    });

    it('al borrar un enum sus atributos pierden el filtro de igualdad', () => {
      const form = modelForm(withEnum);
      const state = form.controls.entities.at(1).controls.attributes.at(1);
      state.controls.filter.setValue('EQUALS');

      removeEnum(form, 'n-estado');

      expect(state.controls.filter.value).toBe('NONE');
    });

    it('solo 1‑N y N‑1 conservan el sub‑recurso', () => {
      const relation = modelForm(withApi).controls.entities.at(1).controls.relations.at(0);
      expect(allowsSubresource('ONE_TO_MANY')).toBe(true);
      expect(allowsSubresource('ONE_TO_ONE')).toBe(false);

      relation.controls.cardinality.setValue('ONE_TO_MANY');
      applyCardinalityRules(relation);
      expect(relation.controls.subresource.value).toBe(true);

      relation.controls.cardinality.setValue('MANY_TO_MANY');
      applyCardinalityRules(relation);
      expect(relation.controls.subresource.value).toBe(false);
    });
  });

  describe('DTO de error', () => {
    /** Excepción propia de saldo insuficiente. */
    const custom: ErrorHandler = {
      id: 'h-1', kind: 'CUSTOM', enabled: true, status: 422, message: 'Saldo insuficiente',
      exceptionClass: 'SaldoInsuficienteException',
    };

    /** DTO ApiError con fecha OffsetDateTime y un campo propio; conflicto apagado y una excepción propia. */
    const errors: ErrorResponse = {
      className: 'ApiError',
      detailFieldName: 'campo',
      detailMessageName: 'mensaje',
      fields: [
        { id: 'f-1', name: 'fecha', kind: 'TIMESTAMP', type: 'OFFSET_DATE_TIME', fixedValue: null },
        { id: 'f-2', name: 'codigo', kind: 'CUSTOM', type: 'STRING', fixedValue: 'API-ERR' },
      ],
      handlers: [
        ...DEFAULT_ERROR_RESPONSE.handlers.map((handler) =>
          handler.kind === 'CONFLICT' ? { ...handler, enabled: false } : handler),
        custom,
      ],
    };

    it('el de fábrica tiene seis campos y ocho casos activos', () => {
      expect(DEFAULT_ERROR_RESPONSE.fields.map((field) => field.name))
        .toEqual(['timestamp', 'status', 'error', 'message', 'path', 'details']);
      expect(DEFAULT_ERROR_RESPONSE.fields[0].id).toBe('ef-timestamp');
      expect(DEFAULT_ERROR_RESPONSE.handlers).toHaveLength(8);
      expect(DEFAULT_ERROR_RESPONSE.handlers[4].id).toBe('eh-method-not-allowed');
      expect(DEFAULT_ERROR_RESPONSE.handlers.every((handler) => handler.enabled)).toBe(true);
    });

    it('conserva un DTO de error propio', () => {
      const withErrors: DomainModel = { ...model, errorResponse: errors };

      expect(toDomainModel(modelForm(withErrors))).toEqual(withErrors);
    });

    it('agrega al final los casos de fábrica que falten, como el backend', () => {
      const form = modelForm({ ...model, errorResponse: { ...DEFAULT_ERROR_RESPONSE, handlers: [custom] } });

      expect(toDomainModel(form).errorResponse?.handlers.map((handler) => handler.kind)).toEqual([
        'CUSTOM', 'NOT_FOUND', 'ROUTE_NOT_FOUND', 'VALIDATION', 'MALFORMED_JSON', 'METHOD_NOT_ALLOWED',
        'UNSUPPORTED_MEDIA_TYPE', 'CONFLICT', 'UNEXPECTED',
      ]);
    });

    it('aplica las reglas del backend: códigos y mensajes de fábrica, casos obligatorios y nombres vacíos', () => {
      const form = modelForm();
      const response = form.controls.errorResponse;
      response.controls.className.setValue('  ');
      response.controls.handlers.at(0).patchValue({ status: 999, message: '  ' });
      response.controls.handlers.at(2).controls.enabled.setValue(false);

      expect('errorResponse' in toDomainModel(form)).toBe(false);

      response.controls.handlers.at(1).controls.enabled.setValue(false);
      const result = toDomainModel(form).errorResponse;
      expect(result?.className).toBe('ErrorResponse');
      expect(result?.handlers[0]).toEqual(DEFAULT_ERROR_RESPONSE.handlers[0]);
      expect(result?.handlers[1].enabled).toBe(false);
      expect(result?.handlers[2].enabled).toBe(true);
    });

    it('agrega campos propios y vuelve a agregar los de fábrica que faltan', () => {
      const form = modelForm();
      const response = form.controls.errorResponse;
      removeErrorField(response, 0);
      expect(missingBuiltInFields(response)).toEqual(['TIMESTAMP']);

      const timestamp = addErrorField(response, 'TIMESTAMP');
      const own = addErrorField(response);

      expect(timestamp.getRawValue()).toEqual({
        id: 'ef-timestamp', name: 'timestamp', kind: 'TIMESTAMP', type: 'INSTANT', fixedValue: '',
      });
      expect(own.controls.id.value).toMatch(/^f-/);
      expect(own.controls.type.value).toBe('STRING');
      expect(missingBuiltInFields(response)).toEqual([]);
    });

    it('mueve los campos sin salirse de los bordes', () => {
      const response = modelForm().controls.errorResponse;
      const names = () => response.controls.fields.getRawValue().map((field) => field.name);

      moveErrorField(response, 1, -1);
      moveErrorField(response, 0, -1);

      expect(names().slice(0, 3)).toEqual(['status', 'timestamp', 'error']);
    });

    it('un campo propio envía su valor fijo; uno de fábrica no tiene', () => {
      const form = modelForm();
      const response = form.controls.errorResponse;
      addErrorField(response).patchValue({ name: ' codigo ', fixedValue: ' API-ERR ' });
      response.controls.fields.at(0).controls.fixedValue.setValue('ignorado');

      const result = toDomainModel(form).errorResponse;
      expect(result?.fields.at(-1)).toMatchObject({ name: 'codigo', fixedValue: 'API-ERR' });
      expect(result?.fields[0].fixedValue).toBeNull();
    });

    it('agrega y borra excepciones propias, pero no borra casos de fábrica', () => {
      const form = modelForm();
      const response = form.controls.errorResponse;
      const added = addCustomHandler(response);
      added.controls.exceptionClass.setValue(' LimiteException ');

      expect(toDomainModel(form).errorResponse?.handlers.at(-1)).toMatchObject({
        kind: 'CUSTOM', status: 400, message: 'Error de la aplicación', exceptionClass: 'LimiteException',
      });

      removeErrorHandler(response, 0);
      expect(response.controls.handlers.length).toBe(9);

      removeErrorHandler(response, 8);
      expect(response.controls.handlers.length).toBe(8);
      expect('errorResponse' in toDomainModel(form)).toBe(false);
    });

    it('conserva el formato ProblemDetail; con el DTO propio no envía el campo', () => {
      const withProblem: DomainModel = { ...model, errorResponse: { ...DEFAULT_ERROR_RESPONSE, format: 'PROBLEM_DETAIL' } };
      const form = modelForm(withProblem);

      expect(form.controls.errorResponse.controls.format.value).toBe('PROBLEM_DETAIL');
      expect(toDomainModel(form)).toEqual(withProblem);

      form.controls.errorResponse.controls.format.setValue('CUSTOM_DTO');
      expect('errorResponse' in toDomainModel(form)).toBe(false);
      expect(modelForm().controls.errorResponse.controls.format.value).toBe('CUSTOM_DTO');
    });

    it('en ProblemDetail los miembros estándar cubren código, texto, mensaje y ruta', () => {
      expect(writesErrorField('CUSTOM_DTO', 'STATUS')).toBe(true);
      expect(writesErrorField('CUSTOM_DTO', 'PATH')).toBe(true);
      expect(writesErrorField('PROBLEM_DETAIL', 'STATUS')).toBe(false);
      expect(writesErrorField('PROBLEM_DETAIL', 'ERROR')).toBe(false);
      expect(writesErrorField('PROBLEM_DETAIL', 'MESSAGE')).toBe(false);
      expect(writesErrorField('PROBLEM_DETAIL', 'PATH')).toBe(false);
      expect(writesErrorField('PROBLEM_DETAIL', 'TIMESTAMP')).toBe(true);
      expect(writesErrorField('PROBLEM_DETAIL', 'DETAILS')).toBe(true);
      expect(writesErrorField('PROBLEM_DETAIL', 'CUSTOM')).toBe(true);
    });
  });
});