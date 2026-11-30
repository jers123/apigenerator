package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.core.catalog.DependencyKind;
import org.jers.apigenerator.core.catalog.GradleScope;
import org.jers.apigenerator.core.catalog.MavenScope;
import org.jers.apigenerator.core.model.ScalarType;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class DatabaseEngineTest {

    private static final String MARIADB_URL = "jdbc:mariadb://{host}:{port}/{database}";

    private static DatabaseEngine server(final String template) {
        return new DatabaseEngine("mariadb", "MariaDB", "mariadb-driver", false, 3306, "root", template);
    }

    private static DatabaseEngine withModule(final boolean embedded, final String module) {
        return new DatabaseEngine("mariadb", "MariaDB", "mariadb-driver", embedded, 3306, "root",
                embedded ? "jdbc:h2:mem:{database}" : MARIADB_URL, DatabaseKind.RELATIONAL, true, null, module);
    }

    private static SqlType row(final String template, final ScalarType javaType, final boolean defaultType) {
        return new SqlType(template, javaType, defaultType, javaType.isIdCapable());
    }

    private static DatabaseEngine withRows(final SqlType... rows) {
        return server(MARIADB_URL).withSqlTypes(List.of(rows));
    }

    @Test
    void rendersTheTemplateWithTheConnectionData() {
        assertThat(server(MARIADB_URL).jdbcUrl("db.local", 3307, "app"))
                .isEqualTo("jdbc:mariadb://db.local:3307/app");
    }

    @Test
    void embeddedEngineDoesNotNeedHostPortOrDefaultPort() {
        DatabaseEngine h2 = new DatabaseEngine("h2", "H2", "h2-database", true, 9999, "sa",
                "jdbc:h2:mem:{database}");

        assertThat(h2.defaultPort()).isNull();
        assertThat(h2.jdbcUrl(null, 0, "testdb")).isEqualTo("jdbc:h2:mem:testdb");
    }

    @Test
    void unknownPlaceholderIsRejectedNamingIt() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> server("jdbc:mariadb://{host}:{port}/{db}"))
                .withMessageContaining("{db}");
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "mariadb://{host}:{port}/{database}",   // no empieza por jdbc:
            "jdbc:mariadb://{host}:{port}/app",     // sin {database}
            "jdbc:mariadb://localhost/{database}"}) // con servidor pero sin {host}/{port}
    void invalidTemplatesAreRejected(final String template) {
        assertThatIllegalArgumentException().isThrownBy(() -> server(template));
    }

    @Test
    void serverEngineNeedsAValidDefaultPort() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new DatabaseEngine("x", "X", "x-driver", false, null, "root",
                        "jdbc:x://{host}:{port}/{database}"))
                .withMessageContaining("defaultPort");
    }

    @ParameterizedTest
    @ValueSource(strings = {"SqlServer", "sql_server", "-sql", "sql-"})
    void invalidIdIsRejected(final String id) {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new DatabaseEngine(id, "X", "x-driver", false, 1, "u",
                        "jdbc:x://{host}:{port}/{database}"))
                .withMessageContaining("id");
    }

    @Test
    void theShortConstructorCreatesARelationalEngineWithoutSequences() {
        DatabaseEngine engine = server(MARIADB_URL);

        assertThat(engine.kind()).isEqualTo(DatabaseKind.RELATIONAL);
        assertThat(engine.supportsSequences()).isFalse();
    }

    @Test
    void aMissingKindMeansRelational() {
        DatabaseEngine engine = new DatabaseEngine("mariadb", "MariaDB", "mariadb-driver", false, 3306, "root",
                MARIADB_URL, null, true);

        assertThat(engine.kind()).isEqualTo(DatabaseKind.RELATIONAL);
        assertThat(engine.supportsSequences()).isTrue();
    }

    @Test
    void documentEnginesAreNotSupportedYet() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new DatabaseEngine("mongodb", "MongoDB", "mongodb-driver", false, 27017, "root",
                        MARIADB_URL, DatabaseKind.DOCUMENT, false))
                .withMessageContaining("Documentos (NoSQL)");
    }

    // ── Tipos SQL ────────────────────────────────────────────────────

    @Test
    void withoutSqlTypesTheEngineHasTheAnsiOnesAllAsDefaults() {
        DatabaseEngine engine = server(MARIADB_URL);

        assertThat(engine.columnTypes()).isEqualTo(ColumnTypeTemplates.ansi());
        assertThat(engine.sqlTypes()).hasSize(ScalarType.values().length).allMatch(SqlType::defaultType);
        assertThat(engine.defaultFor(ScalarType.LONG).orElseThrow().idCapable()).isTrue();
        assertThat(engine.defaultFor(ScalarType.TEXT).orElseThrow().idCapable()).isFalse();
    }

    @Test
    void aJavaTypeCanHaveSeveralSqlTypesWithOneDefault() {
        DatabaseEngine engine = withRows(row("varchar({length})", ScalarType.STRING, true),
                row("text", ScalarType.STRING, false), row("int", ScalarType.INTEGER, true));

        assertThat(engine.sqlTypesFor(ScalarType.STRING)).extracting(SqlType::template)
                .containsExactly("varchar({length})", "text");
        assertThat(engine.defaultFor(ScalarType.STRING).orElseThrow().template()).isEqualTo("varchar({length})");
        assertThat(engine.columnType(ScalarType.STRING, 80, null, null)).isEqualTo("varchar(80)");
        assertThat(engine.hasSqlType("text", ScalarType.STRING)).isTrue();
        assertThat(engine.hasSqlType("text", ScalarType.TEXT)).isFalse();
    }

    @Test
    void oneSqlTypeCanServeSeveralJavaTypes() {
        DatabaseEngine engine = withRows(row("integer", ScalarType.INTEGER, true), row("integer", ScalarType.YEAR, true));

        assertThat(engine.defaultFor(ScalarType.YEAR).orElseThrow().template()).isEqualTo("integer");
    }

    @Test
    void aJavaTypeWithoutRowsHasNoDefaultAndItsColumnFallsBackToAnsi() {
        DatabaseEngine engine = withRows(row("varchar({length})", ScalarType.STRING, true));

        assertThat(engine.defaultFor(ScalarType.LONG)).isEmpty();
        assertThat(engine.sqlTypesFor(ScalarType.LONG)).isEmpty();
        assertThat(engine.columnType(ScalarType.LONG, null, null, null)).isEqualTo("bigint");
    }

    @Test
    void aJavaTypeWithRowsNeedsExactlyOneDefault() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withRows(row("text", ScalarType.STRING, false)))
                .withMessageContaining("ninguno es el predeterminado");
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withRows(row("text", ScalarType.STRING, true),
                        row("varchar({length})", ScalarType.STRING, true)))
                .withMessageContaining("más de un tipo SQL predeterminado");
    }

    @Test
    void aRepeatedRowIsRejected() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withRows(row("text", ScalarType.STRING, true), row("text", ScalarType.STRING, false)))
                .withMessageContaining("repetido");
    }

    @Test
    void withColumnTypesChangesTheDefaultAndKeepsTheAlternatives() {
        DatabaseEngine engine = withRows(row("varchar({length})", ScalarType.STRING, true),
                row("text", ScalarType.STRING, false));

        DatabaseEngine toText = engine.withColumnTypes(Map.of(ScalarType.STRING, "text"));
        assertThat(toText.defaultFor(ScalarType.STRING).orElseThrow().template()).isEqualTo("text");
        assertThat(toText.hasSqlType("varchar({length})", ScalarType.STRING)).isTrue();

        DatabaseEngine toChar = toText.withColumnTypes(Map.of(ScalarType.STRING, "char({length})"));
        assertThat(toChar.sqlTypesFor(ScalarType.STRING)).hasSize(3);
        assertThat(toChar.defaultFor(ScalarType.STRING).orElseThrow().template()).isEqualTo("char({length})");
    }

    @Test
    void columnTypeAppliesTheDefaultTemplateWithTheConstraints() {
        DatabaseEngine engine = server(MARIADB_URL).withColumnTypes(Map.of(
                ScalarType.STRING, "varchar({length}) character set utf8mb4",
                ScalarType.BIG_DECIMAL, "decimal({precision},{scale})"));

        assertThat(engine.columnType(ScalarType.STRING, 80, null, null))
                .isEqualTo("varchar(80) character set utf8mb4");
        assertThat(engine.columnType(ScalarType.BIG_DECIMAL, null, 10, 2)).isEqualTo("decimal(12,2)");
        assertThat(engine.columnType(ScalarType.UUID, null, null, null)).isEqualTo("char(36)");
    }

    @Test
    void withColumnTypesKeepsTheRestOfTheEngine() {
        DatabaseEngine original = withModule(false, "org.testcontainers:testcontainers-mariadb");

        DatabaseEngine changed = original.withColumnTypes(Map.of(ScalarType.BOOLEAN, "bit"));

        assertThat(changed.columnTypes()).containsEntry(ScalarType.BOOLEAN, "bit");
        assertThat(changed.hasSqlType("boolean", ScalarType.BOOLEAN)).isTrue();
        assertThat(changed.testcontainersModule()).isEqualTo("org.testcontainers:testcontainers-mariadb");
        assertThat(changed.withColumnTypes(original.columnTypes()).columnTypes()).isEqualTo(original.columnTypes());
    }

    @Test
    void anInvalidColumnTypeIsRejected() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> server(MARIADB_URL).withColumnTypes(Map.of(ScalarType.STRING, "varchar({len})")))
                .withMessageContaining("{len}");
    }

    // ── Testcontainers ───────────────────────────────────────────────

    @Test
    void withoutAModuleThereIsNoTestcontainersLibrary() {
        assertThat(server(MARIADB_URL).testcontainersModule()).isNull();
        assertThat(server(MARIADB_URL).testcontainersDependency()).isEmpty();
    }

    @Test
    void theModuleBecomesATestLibraryManagedBySpringBoot() {
        Dependency library = withModule(false, " org.testcontainers:testcontainers-mariadb ")
                .testcontainersDependency().orElseThrow();

        assertThat(library.coordinates()).isEqualTo("org.testcontainers:testcontainers-mariadb");
        assertThat(library.name()).isEqualTo("Testcontainers MariaDB");
        assertThat(library.version()).isNull();
        assertThat(library.kind()).isEqualTo(DependencyKind.LIBRARY);
        assertThat(library.mavenScope()).isEqualTo(MavenScope.TEST);
        assertThat(library.gradleScope()).isEqualTo(GradleScope.TEST_IMPLEMENTATION);
    }

    @Test
    void anEmbeddedEngineNeverHasAModule() {
        assertThat(withModule(true, "org.testcontainers:testcontainers-mariadb").testcontainersModule()).isNull();
    }

    @Test
    void aBlankModuleMeansNone() {
        assertThat(withModule(false, "  ").testcontainersModule()).isNull();
    }

    @Test
    void aModuleWithoutGroupIdAndArtifactIdIsRejected() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withModule(false, "testcontainers-mariadb"))
                .withMessageContaining("testcontainersModule")
                .withMessageContaining("groupId:artifactId");
    }

    @Test
    void withTestcontainersModuleKeepsTheRestOfTheEngine() {
        DatabaseEngine original = server(MARIADB_URL);

        DatabaseEngine changed = original.withTestcontainersModule("org.testcontainers:testcontainers-mariadb");

        assertThat(changed.testcontainersModule()).isEqualTo("org.testcontainers:testcontainers-mariadb");
        assertThat(changed.withTestcontainersModule(null)).isEqualTo(original);
    }
}