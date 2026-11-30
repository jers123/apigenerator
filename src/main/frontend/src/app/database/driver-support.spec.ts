import { DatabaseEngine } from "./database.models";
import { driverIssue, driverSupportOf, driverSupports, missingDrivers, NO_DRIVER } from "./driver-support";
import { DependencyGroup } from "../catalog/catalog.models";

describe('driver-support', () => {
  const postgresql: DatabaseEngine = {
    id: 'postgresql', label: 'PostgreSQL', driverGroupId: 'postgresql-driver', embedded: false, defaultPort: 5432,
    defaultUsername: 'postgres', jdbcUrlTemplate: 'jdbc:postgresql://{host}:{port}/{database}',
    kind: 'RELATIONAL', supportsSequences: true, exampleUrl: 'jdbc:postgresql://localhost:5432/mi_base',
  };

  const driver = (artifactId: string, reactive: boolean) => ({
    name: artifactId, groupId: 'org.postgresql', artifactId, version: null, kind: 'LIBRARY' as const,
    mavenScope: 'RUNTIME' as const, gradleScope: 'RUNTIME_ONLY' as const, includedByDefault: !reactive, reactive,
    followsSpringBoot: false,
  });

  const group = (jdbc: boolean, r2dbc: boolean): DependencyGroup => ({
    id: 'postgresql-driver', name: 'PostgreSQL Driver', category: 'DATABASE', categoryLabel: 'Database',
    selectedByDefault: false, requiresDatabase: false,
    standardDependencies: jdbc ? [driver('postgresql', false)] : [],
    reactiveDependencies: [...(jdbc ? [driver('postgresql', false)] : []), ...(r2dbc ? [driver('r2dbc-postgresql', true)] : [])],
  });

  it('las dependencias no reactivas son JDBC y las reactivas R2DBC', () => {
    expect(driverSupportOf(group(true, true))).toEqual({ jdbc: true, r2dbc: true });
    expect(driverSupportOf(group(true, false))).toEqual({ jdbc: true, r2dbc: false });
    expect(driverSupportOf(group(false, true))).toEqual({ jdbc: false, r2dbc: true });
  });

  it('un motor cuyo grupo no está en el catálogo no tiene driver', () => {
    expect(driverSupports([postgresql], []).get('postgresql')).toEqual(NO_DRIVER);
    expect(driverSupports([postgresql], [group(true, true)]).get('postgresql')).toEqual({ jdbc: true, r2dbc: true });
  });

  it('un proyecto no reactivo necesita JDBC y uno reactivo, JDBC y R2DBC', () => {
    expect(missingDrivers({ jdbc: true, r2dbc: false }, false)).toEqual([]);
    expect(missingDrivers({ jdbc: false, r2dbc: true }, false)).toEqual(['JDBC']);
    expect(missingDrivers({ jdbc: true, r2dbc: false }, true)).toEqual(['R2DBC']);
    expect(missingDrivers(NO_DRIVER, true)).toEqual(['JDBC', 'R2DBC']);
  });

  it('explica el problema nombrando el motor y cómo resolverlo', () => {
    const reactive = driverIssue(postgresql, { jdbc: true, r2dbc: false }, true)!;
    expect(reactive).toContain('PostgreSQL');
    expect(reactive).toContain('la dependencia R2DBC, que necesita un proyecto reactivo');
    expect(reactive).toContain('quita «Reactivo»');

    const standard = driverIssue(postgresql, { jdbc: false, r2dbc: true }, false)!;
    expect(standard).toContain('la dependencia JDBC.');
    expect(standard).not.toContain('Reactivo');

    expect(driverIssue(postgresql, { jdbc: true, r2dbc: true }, true)).toBeNull();
  });
});