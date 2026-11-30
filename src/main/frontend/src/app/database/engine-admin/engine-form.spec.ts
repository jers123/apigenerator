import { FormControl } from "@angular/forms";
import { addSqlType, applyJavaType, columnTypeExample, columnTypeTemplate, compareText, engineForm, javaTypesWithoutRows, removeSqlType, replaceSqlTypes, SCALAR_TYPES_ALPHABETICAL, setDefaultSqlType, sortSqlTypes, sqlTypeLabel, SqlTypesForm, sqlTypesForm, sqlTypesFromColumnTypes, toEngineRequest } from "./engine-form";
import { ANSI_COLUMN_TYPES } from "../column-types.testing";
import { DatabaseEngine, SqlType } from "../database.models";

describe('engine-form', () => {
  /** Filas ya en orden alfabético. */
  const rows: SqlType[] = [
    { template: 'bigint', javaType: 'LONG', defaultType: true, idCapable: true },
    { template: 'text', javaType: 'STRING', defaultType: false, idCapable: false },
    { template: 'varchar({length})', javaType: 'STRING', defaultType: true, idCapable: true },
  ];
  const postgresql: DatabaseEngine = {
    id: 'postgresql', label: 'PostgreSQL', driverGroupId: 'postgresql-driver', embedded: false, defaultPort: 5432,
    defaultUsername: 'postgres', jdbcUrlTemplate: 'jdbc:postgresql://{host}:{port}/{database}',
    kind: 'RELATIONAL', supportsSequences: true, columnTypes: { ...ANSI_COLUMN_TYPES, UUID: 'uuid' },
    sqlTypes: rows, exampleUrl: '', testcontainersModule: 'org.testcontainers:testcontainers-postgresql',
  };

  const defaults = (form: ReturnType<typeof sqlTypesForm>) => form.getRawValue().map((row) => row.defaultType);
  const templates = (form: ReturnType<typeof sqlTypesForm>) => form.getRawValue().map((row) => row.template);

  it('el ejemplo usa los mismos valores por defecto que el backend', () => {
    expect(columnTypeExample('varchar({length})')).toBe('varchar(255)');
    expect(columnTypeExample(' numeric({precision},{scale}) ')).toBe('numeric(38,2)');
    expect(columnTypeExample('uuid')).toBe('uuid');
  });

  it('solo admite los marcadores {length}, {precision} y {scale}', () => {
    expect(columnTypeTemplate(new FormControl('numeric({precision},{scale})'))).toBeNull();
    expect(columnTypeTemplate(new FormControl('varchar({size})'))).toEqual({ placeholder: '{size}' });
  });

  it('muestra cada tipo SQL con su tipo Java', () => {
    expect(sqlTypeLabel('varchar({length})', 'STRING')).toBe('varchar({length}) - (String)');
    expect(sqlTypeLabel('text', 'TEXT')).toBe('text - (String (texto largo))');
  });

  it('compara textos sin distinguir mayúsculas, como el archivo del backend', () => {
    expect(['varchar', 'Text', 'bigint'].sort(compareText)).toEqual(['bigint', 'Text', 'varchar']);
    expect(['time with time zone', 'timestamp', 'time'].sort(compareText))
      .toEqual(['time', 'time with time zone', 'timestamp']);
  });

  it('ofrece los tipos Java en orden alfabético de su nombre', () => {
    expect(SCALAR_TYPES_ALPHABETICAL).toHaveLength(22);
    expect(SCALAR_TYPES_ALPHABETICAL.slice(0, 5).map((type) => type.label))
      .toEqual(['BigDecimal', 'BigInteger', 'Boolean', 'Byte', 'byte[]']);
    expect(SCALAR_TYPES_ALPHABETICAL.at(-1)?.label).toBe('ZonedDateTime');
  });

  it('un motor existente usa su tabla; uno anterior a las listas, sus tipos como predeterminados; uno nuevo, ninguna', () => {
    expect(engineForm(postgresql).controls.sqlTypes.getRawValue()).toEqual(rows);

    const old = engineForm({ ...postgresql, sqlTypes: undefined }).controls.sqlTypes.getRawValue();
    expect(old).toHaveLength(22);
    expect(old.find((row) => row.javaType === 'UUID')).toEqual(
      { template: 'uuid', javaType: 'UUID', defaultType: true, idCapable: true });

    expect(engineForm().controls.sqlTypes.length).toBe(0);
  });

  it('la tabla arranca en orden alfabético aunque las filas lleguen desordenadas', () => {
    const form = sqlTypesForm([rows[2], rows[0], rows[1]]);

    expect(templates(form)).toEqual(['bigint', 'text', 'varchar({length})']);
  });

  it('los tipos ANSI dan una fila predeterminada por tipo Java; sirven como id solo los tipos que lo admiten', () => {
    const ansi = sqlTypesFromColumnTypes(ANSI_COLUMN_TYPES);

    expect(ansi).toHaveLength(22);
    expect(ansi.every((row) => row.defaultType)).toBe(true);
    expect(ansi.filter((row) => row.idCapable).map((row) => row.javaType))
      .toEqual(['STRING', 'INTEGER', 'LONG', 'SHORT', 'UUID']);
  });

  it('una tabla vacía es válida', () => {
    expect(sqlTypesForm([]).valid).toBe(true);
  });

  it('una fila repetida o dos predeterminados del mismo tipo Java dejan la tabla inválida', () => {
    expect(sqlTypesForm([...rows, rows[1]]).getError('duplicate')).toBe('text - (String)');
    expect(sqlTypesForm([rows[2], { ...rows[1], defaultType: true }]).getError('multipleDefaults')).toBe('String');
    expect(sqlTypesForm([rows[1]]).getError('missingDefault')).toBe('String');
  });

  it('una fila sin tipo SQL, con un marcador desconocido o sin tipo Java es inválida', () => {
    const form = sqlTypesForm(rows);
    const row = addSqlType(form);

    expect(row.controls.javaType.hasError('required')).toBe(true);
    row.controls.template.setValue('varchar({len})');
    expect(row.controls.template.hasError('placeholder')).toBe(true);
    expect(form.valid).toBe(false);
  });

  it('"sirve como id" está deshabilitado si el tipo Java no lo admite', () => {
    const form = sqlTypesForm([{ template: 'boolean', javaType: 'BOOLEAN', defaultType: true, idCapable: true }]);

    expect(form.at(0).controls.idCapable.disabled).toBe(true);
    expect(form.at(0).controls.idCapable.value).toBe(false);
  });

  it('marcar un predeterminado desmarca solo los demás de su tipo Java', () => {
    const form = sqlTypesForm(rows);

    setDefaultSqlType(form, 1);

    expect(defaults(form)).toEqual([true, true, false]);
  });

  it('agregar una fila la pone en su lugar alfabético; si su tipo Java no tenía filas queda como predeterminada', () => {
    const form = sqlTypesForm(rows);

    addSqlType(form, { template: 'uuid', javaType: 'UUID', defaultType: false, idCapable: true });
    addSqlType(form, { template: 'char({length})', javaType: 'STRING', defaultType: false, idCapable: true });

    expect(templates(form)).toEqual(['bigint', 'char({length})', 'text', 'uuid', 'varchar({length})']);
    expect(defaults(form)).toEqual([true, false, false, true, true]);
  });

  it('una fila vacía queda al final hasta que se ordena con su tipo SQL escrito', () => {
    const form = sqlTypesForm(rows);
    const row = addSqlType(form);
    expect(form.at(3)).toBe(row);

    row.controls.template.setValue('Citext');
    sortSqlTypes(form);

    expect(templates(form)).toEqual(['bigint', 'Citext', 'text', 'varchar({length})']);
    expect(form.at(1)).toBe(row);
  });

  it('borrar el predeterminado pasa el predeterminado a la siguiente fila del mismo tipo Java', () => {
    const form = sqlTypesForm(rows);

    removeSqlType(form, 2);

    expect(form.getRawValue().map((row) => [row.template, row.defaultType]))
      .toEqual([['bigint', true], ['text', true]]);
  });

  it('cambiar el tipo Java reacomoda los predeterminados y "sirve como id"', () => {
    const form = sqlTypesForm(rows);

    form.at(2).controls.javaType.setValue('BOOLEAN');
    applyJavaType(form, 2);

    expect(defaults(form)).toEqual([true, true, true]);
    expect(form.at(2).controls.idCapable.disabled).toBe(true);

    form.at(2).controls.javaType.setValue('LONG');
    applyJavaType(form, 2);

    expect(defaults(form)).toEqual([true, true, false]);
    expect(form.at(2).controls.idCapable.enabled).toBe(true);
    expect(form.at(2).controls.idCapable.value).toBe(true);
    expect(form.valid).toBe(true);
  });

  it('reemplazar la tabla deja solo las filas nuevas, en orden alfabético', () => {
    const form = sqlTypesForm(rows);

    replaceSqlTypes(form, sqlTypesFromColumnTypes(ANSI_COLUMN_TYPES));

    expect(form.length).toBe(22);
    expect(form.at(0).getRawValue().template).toBe('bigint');
    expect(form.at(21).getRawValue().template).toBe('varchar({length})');
    expect(templates(form)).toEqual([...templates(form)].sort(compareText));
  });

  it('informa los tipos Java sin filas', () => {
    const missing = javaTypesWithoutRows(sqlTypesForm(rows)).map((type) => type.value);

    expect(missing).toHaveLength(20);
    expect(missing).not.toContain('STRING');
    expect(missing).toContain('UUID');
  });

  it('la petición lleva la tabla recortada y no los tipos por tipo Java', () => {
    const form = engineForm(postgresql);
    form.controls.sqlTypes.at(1).controls.template.setValue('  text ');

    const request = toEngineRequest(form);

    expect(request.sqlTypes).toEqual(rows);
    expect('columnTypes' in request).toBe(false);
  });

  it('carga el módulo de Testcontainers y lo envía recortado; vacío, lo quita', () => {
    const form = engineForm(postgresql);
    expect(form.controls.testcontainersModule.value).toBe('org.testcontainers:testcontainers-postgresql');

    form.controls.testcontainersModule.setValue('  com.example:mi-modulo ');
    expect(toEngineRequest(form).testcontainersModule).toBe('com.example:mi-modulo');

    form.controls.testcontainersModule.setValue('');
    expect(form.controls.testcontainersModule.valid).toBe(true);
    expect(toEngineRequest(form).testcontainersModule).toBe('');
  });

  it('un módulo sin groupId:artifactId no es válido', () => {
    const module = engineForm(postgresql).controls.testcontainersModule;

    module.setValue('testcontainers-postgresql');

    expect(module.hasError('pattern')).toBe(true);
  });

  it('un motor embebido no envía módulo de Testcontainers', () => {
    const form = engineForm(postgresql);
    form.controls.embedded.setValue(true);

    expect(toEngineRequest(form).testcontainersModule).toBeNull();
  });
});