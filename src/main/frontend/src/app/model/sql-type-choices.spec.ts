import { NO_CONSTRAINTS } from "./model-form";
import { DomainModel, EMPTY_DOMAIN_MODEL } from "./model.models";
import { chosenKey, chosenLabel, findChoice, hasExplicitSqlTypes, sqlTypeGroups, sqlTypeKey } from "./sql-type-choices";
import { DatabaseEngine } from "../database/database.models";

describe('sql-type-choices', () => {
  const engine: DatabaseEngine = {
    id: 'postgresql', label: 'PostgreSQL', driverGroupId: 'postgresql-driver', embedded: false, defaultPort: 5432,
    defaultUsername: 'postgres', jdbcUrlTemplate: '', kind: 'RELATIONAL', supportsSequences: true, exampleUrl: '',
    sqlTypes: [
      { template: 'bigint', javaType: 'LONG', defaultType: true, idCapable: true },
      { template: 'boolean', javaType: 'BOOLEAN', defaultType: true, idCapable: false },
      { template: 'char({length})', javaType: 'STRING', defaultType: false, idCapable: true },
      { template: 'text', javaType: 'STRING', defaultType: false, idCapable: false },
      { template: 'varchar({length})', javaType: 'STRING', defaultType: true, idCapable: true },
    ],
  };

  it('agrupa por tipo Java en orden alfabético, con el predeterminado primero', () => {
    const groups = sqlTypeGroups(engine);

    expect(groups.map((group) => group.label)).toEqual(['Boolean', 'Long', 'String']);
    expect(groups[2].choices.map((choice) => choice.label))
      .toEqual(['varchar({length}) (predeterminado)', 'char({length})', 'text']);
  });

  it('para el id solo ofrece las filas que sirven como id', () => {
    const groups = sqlTypeGroups(engine, true);

    expect(groups.map((group) => group.label)).toEqual(['Long', 'String']);
    expect(groups[1].choices.map((choice) => choice.template)).toEqual(['varchar({length})', 'char({length})']);
  });

  it('sin motor o sin tipos SQL no hay grupos', () => {
    expect(sqlTypeGroups(null)).toEqual([]);
    expect(sqlTypeGroups({ ...engine, sqlTypes: undefined })).toEqual([]);
  });

  it('sin tipo SQL elegido marca el predeterminado del motor', () => {
    expect(chosenKey(engine, 'STRING', null)).toBe(sqlTypeKey('STRING', 'varchar({length})'));
    expect(chosenKey(engine, 'STRING', 'text')).toBe(sqlTypeKey('STRING', 'text'));
    expect(chosenKey(engine, 'UUID', null)).toBeNull();
    expect(chosenLabel(engine, 'STRING', null)).toBe('varchar({length}) - (String)');
    expect(chosenLabel(null, 'STRING', null)).toBe('');
  });

  it('busca una opción por su clave', () => {
    const groups = sqlTypeGroups(engine);

    expect(findChoice(groups, sqlTypeKey('STRING', 'text'))?.template).toBe('text');
    expect(findChoice(groups, sqlTypeKey('UUID', 'uuid'))).toBeUndefined();
  });

  it('sabe si el modelo tiene tipos SQL elegidos', () => {
    const withAttribute: DomainModel = {
      ...EMPTY_DOMAIN_MODEL,
      superclasses: [{
        id: 's-1', name: 'Base', parentId: null,
        attributes: [{
          id: 'a-1', name: 'codigo', columnName: null, type: { scalar: 'STRING', enumId: null },
          required: false, unique: false, constraints: NO_CONSTRAINTS, sqlType: 'text',
        }],
      }],
    };

    expect(hasExplicitSqlTypes(EMPTY_DOMAIN_MODEL)).toBe(false);
    expect(hasExplicitSqlTypes({ ...EMPTY_DOMAIN_MODEL, idSettings: { ...EMPTY_DOMAIN_MODEL.idSettings, sqlType: 'bigint' } }))
      .toBe(true);
    expect(hasExplicitSqlTypes(withAttribute)).toBe(true);
  });
});