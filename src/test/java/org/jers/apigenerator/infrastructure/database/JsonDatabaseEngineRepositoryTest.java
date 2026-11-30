package org.jers.apigenerator.infrastructure.database;

import org.jers.apigenerator.core.catalog.DependencyCatalog;
import org.jers.apigenerator.core.database.ColumnTypeTemplates;
import org.jers.apigenerator.core.database.DatabaseEngine;
import org.jers.apigenerator.core.database.DatabaseEngineNotFoundException;
import org.jers.apigenerator.core.database.DatabaseKind;
import org.jers.apigenerator.core.database.DuplicateDatabaseEngineException;
import org.jers.apigenerator.core.database.SqlType;
import org.jers.apigenerator.core.model.ScalarType;
import org.jers.apigenerator.infrastructure.catalog.JsonDependencyCatalogRepository;
import org.jers.apigenerator.infrastructure.storage.JsonFileStoreFactory;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.core.io.ClassPathResource;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalStateException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JsonDatabaseEngineRepositoryTest {

    private static final JsonMapper MAPPER = JsonMapper.builder().build();
    private static final ClassPathResource DEFAULTS = new ClassPathResource("defaults/databases.json");

    /** Id que nunca estará en los valores de fábrica. */
    private static final String TEST_ENGINE_ID = "motor-prueba";

    /** Orden alfabético sin distinguir mayúsculas, como el del archivo. */
    private static final Comparator<String> ALPHABETICAL =
            (a, b) -> a.toLowerCase(Locale.ROOT).compareTo(b.toLowerCase(Locale.ROOT));

    @TempDir
    private Path dataDir;

    private JsonDatabaseEngineRepository repository() {
        return new JsonDatabaseEngineRepository(new JsonFileStoreFactory(MAPPER, dataDir), DEFAULTS);
    }

    /** Motor ficticio, ajeno a los valores de fábrica, para crear y actualizar. */
    private static DatabaseEngine testEngine(final String label) {
        return new DatabaseEngine(TEST_ENGINE_ID, label, "mysql-driver", false, 3307, "root",
                "jdbc:mysql://{host}:{port}/{database}");
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> readJson(final InputStream input) {
        return MAPPER.readValue(input, Map.class);
    }

    private Map<String, Object> writtenFile() throws IOException {
        try (InputStream input = Files.newInputStream(dataDir.resolve("databases.json"))) {
            return readJson(input);
        }
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> enginesOf(final Map<String, Object> root) {
        return (List<Map<String, Object>>) root.get("engines");
    }

    private static List<String> templatesOf(final DatabaseEngine engine, final ScalarType javaType) {
        return engine.sqlTypesFor(javaType).stream().map(SqlType::template).toList();
    }

    private static List<DatabaseEngine> factoryEngines() throws IOException {
        try (InputStream input = DEFAULTS.getInputStream()) {
            return MAPPER.readValue(input, JsonDatabaseEngineRepository.DatabaseEngineFile.class).engines().stream()
                    .map(JsonDatabaseEngineRepository.StoredEngine::toDomain)
                    .toList();
        }
    }

    private void writeFile(final String content) throws IOException {
        Files.writeString(dataDir.resolve("databases.json"), content);
    }

    // ── Básico ───────────────────────────────────────────────────────

    @Test
    void firstRunCopiesTheFactoryDefaults() {
        assertThat(repository().findById("postgresql")).isPresent();
        assertThat(dataDir.resolve("databases.json")).exists();
    }

    @Test
    void aDeletedFileIsCopiedAgainFromTheFactory() throws IOException {
        repository();
        Files.delete(dataDir.resolve("databases.json"));

        assertThat(repository().findAll()).hasSize(7);
        assertThat(dataDir.resolve("databases.json")).exists();
    }

    @Test
    void theTestEngineIsNotAFactoryEngine() {
        assertThat(repository().findById(TEST_ENGINE_ID)).isEmpty();
    }

    @Test
    void createdEngineSurvivesARestart() {
        DatabaseEngine created = repository().create(testEngine("Motor de prueba"));

        assertThat(repository().findById(TEST_ENGINE_ID)).contains(created);
    }

    @Test
    void savedEnginesKeepTheirSqlTypesInAlphabeticalOrder() {
        JsonDatabaseEngineRepository repository = repository();

        DatabaseEngine created = repository.create(testEngine("Motor de prueba"));

        assertThat(created.sqlTypes()).extracting(SqlType::template).isSortedAccordingTo(ALPHABETICAL);
        assertThat(repository.findById(TEST_ENGINE_ID)).contains(created);
        assertThat(repository.findById("postgresql").orElseThrow().sqlTypes())
                .extracting(SqlType::template).isSortedAccordingTo(ALPHABETICAL);
    }

    @Test
    void updatedEngineSurvivesARestart() {
        repository().update(new DatabaseEngine("postgresql", "PostgreSQL 18", "postgresql-driver", false, 5433,
                "postgres", "jdbc:postgresql://{host}:{port}/{database}", DatabaseKind.RELATIONAL, true));

        DatabaseEngine reloaded = repository().findById("postgresql").orElseThrow();
        assertThat(reloaded.label()).isEqualTo("PostgreSQL 18");
        assertThat(reloaded.defaultPort()).isEqualTo(5433);
        assertThat(reloaded.supportsSequences()).isTrue();
    }

    @Test
    void duplicateIdIsRejectedAndFileStaysTheSame() throws IOException {
        JsonDatabaseEngineRepository repository = repository();
        repository.create(testEngine("Motor de prueba"));
        String before = Files.readString(dataDir.resolve("databases.json"));

        assertThatThrownBy(() -> repository.create(testEngine("Otro")))
                .isInstanceOf(DuplicateDatabaseEngineException.class);
        assertThat(Files.readString(dataDir.resolve("databases.json"))).isEqualTo(before);
    }

    @Test
    void updatingAnUnknownEngineFails() {
        assertThatThrownBy(() -> repository().update(testEngine("Motor de prueba")))
                .isInstanceOf(DatabaseEngineNotFoundException.class);
    }

    @Test
    void corruptFileStopsStartupNamingTheFile() throws IOException {
        writeFile("{ esto no es json");

        assertThatIllegalStateException()
                .isThrownBy(this::repository)
                .withMessageContaining("databases.json");
    }

    // ── Formato del archivo ──────────────────────────────────────────

    @Test
    @SuppressWarnings("unchecked")
    void theFileKeysTheSqlTypesAlphabeticallyWithTheirJavaTypesAndMarks() throws IOException {
        repository();
        Map<String, Object> root = writtenFile();

        assertThat(root.get("schemaVersion")).isEqualTo(JsonDatabaseEngineRepository.SCHEMA_VERSION);
        Map<String, Object> postgresql = enginesOf(root).stream()
                .filter(engine -> "postgresql".equals(engine.get("id"))).findFirst().orElseThrow();
        Map<String, List<Map<String, Object>>> types = (Map<String, List<Map<String, Object>>>) postgresql.get("sqlTypes");

        assertThat(types.get("text")).containsExactly(
                Map.of("javaType", "STRING", "default", false, "id", true),
                Map.of("javaType", "TEXT", "default", true, "id", false));
        assertThat(new ArrayList<>(types.keySet())).isSortedAccordingTo(ALPHABETICAL);
        assertThat(postgresql).doesNotContainKey("columnTypes");
    }

    @Test
    @SuppressWarnings("unchecked")
    void theFactoryFileIsInTheCurrentFormat() throws IOException {
        Map<String, Object> root;
        try (InputStream input = DEFAULTS.getInputStream()) {
            root = readJson(input);
        }

        assertThat(root.get("schemaVersion")).isEqualTo(JsonDatabaseEngineRepository.SCHEMA_VERSION);
        assertThat(enginesOf(root)).allSatisfy(engine -> {
            assertThat(engine.get("sqlTypes")).as("tipos de %s", engine.get("id")).isInstanceOf(Map.class);
            List<String> keys = new ArrayList<>(((Map<String, Object>) engine.get("sqlTypes")).keySet());
            assertThat(keys).as("orden de %s", engine.get("id")).isSortedAccordingTo(ALPHABETICAL);
        });
    }

    @Test
    void everyFactoryEngineHasADefaultForEveryJavaType() throws IOException {
        assertThat(factoryEngines()).allSatisfy(engine -> {
            for (ScalarType type : ScalarType.values()) {
                assertThat(engine.defaultFor(type)).as("%s: %s", engine.id(), type).isPresent();
            }
        });
    }

    @Test
    void inTheFactoryEveryRowOfAnIdCapableJavaTypeServesAsId() throws IOException {
        assertThat(factoryEngines()).allSatisfy(engine -> assertThat(engine.sqlTypes())
                .as("tipos de %s", engine.id())
                .allMatch(type -> type.idCapable() == type.javaType().isIdCapable()));
    }

    // ── Motores de fábrica ───────────────────────────────────────────

    static Stream<Arguments> factoryUrls() {
        return Stream.of(
                Arguments.of("ibm-db2", "jdbc:db2://db.local:50000/app"),
                Arguments.of("mariadb", "jdbc:mariadb://db.local:3306/app"),
                Arguments.of("mysql", "jdbc:mysql://db.local:3306/app"),
                Arguments.of("oracle", "jdbc:oracle:thin:@//db.local:1521/app"),
                Arguments.of("postgresql", "jdbc:postgresql://db.local:5432/app"),
                Arguments.of("sql-server",
                        "jdbc:sqlserver://db.local:1433;databaseName=app;encrypt=true;trustServerCertificate=true"));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("factoryUrls")
    void factoryTemplatesProduceTheCorrectUrls(final String id, final String expected) {
        DatabaseEngine engine = repository().findById(id).orElseThrow();

        assertThat(engine.jdbcUrl("db.local", engine.defaultPort(), "app")).isEqualTo(expected);
    }

    @ParameterizedTest(name = "{0} secuencias={1}")
    @CsvSource({"h2,true", "ibm-db2,true", "mariadb,true", "mysql,false", "oracle,true", "postgresql,true",
            "sql-server,true"})
    void factoryEnginesAreRelationalAndDeclareTheirSequences(final String id, final boolean sequences) {
        DatabaseEngine engine = repository().findById(id).orElseThrow();

        assertThat(engine.kind()).isEqualTo(DatabaseKind.RELATIONAL);
        assertThat(engine.supportsSequences()).isEqualTo(sequences);
    }

    @ParameterizedTest(name = "{0}: {1}")
    @CsvSource(nullValues = "NONE", value = {
            "h2,NONE",
            "ibm-db2,org.testcontainers:testcontainers-db2",
            "mariadb,org.testcontainers:testcontainers-mariadb",
            "mysql,org.testcontainers:testcontainers-mysql",
            "oracle,org.testcontainers:testcontainers-oracle-free",
            "postgresql,org.testcontainers:testcontainers-postgresql",
            "sql-server,org.testcontainers:testcontainers-mssqlserver"})
    void factoryEnginesDeclareTheirTestcontainersModule(final String id, final String module) {
        assertThat(repository().findById(id).orElseThrow().testcontainersModule()).isEqualTo(module);
    }

    @Test
    void everyFactoryEngineHasItsDriverGroupInTheCatalog() {
        DependencyCatalog catalog = new JsonDependencyCatalogRepository(new JsonFileStoreFactory(MAPPER, dataDir),
                new ClassPathResource("catalog/dependency-catalog.json")).catalog();

        assertThat(repository().findAll())
                .allSatisfy(engine -> assertThat(catalog.findGroup(engine.driverGroupId()))
                        .as("grupo '%s' de %s", engine.driverGroupId(), engine.id())
                        .isPresent());
    }

    @ParameterizedTest(name = "{0}: {1} = {2}")
    @CsvSource({
            "h2,UUID,uuid",
            "ibm-db2,UUID,char(16) for bit data",
            "mariadb,BOOLEAN,boolean",
            "mariadb,INSTANT,datetime(6)",
            "mysql,BOOLEAN,boolean",
            "mysql,UUID,binary(16)",
            "mysql,YEAR,year",
            "oracle,BOOLEAN,boolean",
            "oracle,DOUBLE,binary_double",
            "oracle,INSTANT,timestamp(6) with local time zone",
            "oracle,DURATION,interval day(9) to second(9)",
            "postgresql,TEXT,text",
            "postgresql,BYTES,bytea",
            "postgresql,DURATION,interval second(6)",
            "sql-server,STRING,nvarchar({length})",
            "sql-server,TEXT,nvarchar(max)",
            "sql-server,BYTE,smallint",
            "sql-server,UUID,uniqueidentifier",
            "sql-server,INSTANT,datetimeoffset(6)"})
    void factoryEnginesUseTheirOwnSqlTypesAsDefaults(final String id, final ScalarType type, final String expected) {
        assertThat(repository().findById(id).orElseThrow().columnTypes()).containsEntry(type, expected);
    }

    @Test
    void factoryEnginesHaveTheirAlternatives() {
        DatabaseEngine postgresql = repository().findById("postgresql").orElseThrow();

        assertThat(templatesOf(postgresql, ScalarType.STRING)).containsExactly("char({length})", "text",
                "varchar({length})");
        assertThat(templatesOf(postgresql, ScalarType.LONG)).containsExactly("bigint", "bigserial");
        assertThat(postgresql.defaultFor(ScalarType.STRING).orElseThrow().template()).isEqualTo("varchar({length})");
    }

    // ── Cambios que sobreviven al reinicio ───────────────────────────

    @Test
    void customColumnTypesSurviveARestart() {
        JsonDatabaseEngineRepository repository = repository();
        repository.update(repository.findById("postgresql").orElseThrow()
                .withColumnTypes(Map.of(ScalarType.STRING, "text")));

        assertThat(repository().findById("postgresql").orElseThrow().columnTypes())
                .containsEntry(ScalarType.STRING, "text");
    }

    @Test
    void aSavedListOfSqlTypesSurvivesARestartInAlphabeticalOrder() {
        JsonDatabaseEngineRepository repository = repository();
        List<SqlType> types = List.of(SqlType.defaultOf(ScalarType.STRING, "varchar({length})"),
                new SqlType("citext", ScalarType.STRING, false, false));
        repository.update(repository.findById("postgresql").orElseThrow().withSqlTypes(types));

        assertThat(repository().findById("postgresql").orElseThrow().sqlTypes())
                .containsExactly(types.get(1), types.get(0));
    }

    @Test
    void aRemovedModuleIsNotRestoredAfterARestart() {
        JsonDatabaseEngineRepository repository = repository();
        repository.update(repository.findById("postgresql").orElseThrow().withTestcontainersModule(null));

        assertThat(repository().findById("postgresql").orElseThrow().testcontainersModule()).isNull();
    }

    @Test
    void theUpdatedFileIsNotMigratedTwice() throws IOException {
        repository();
        String afterFirstStart = Files.readString(dataDir.resolve("databases.json"));

        repository();

        assertThat(Files.readString(dataDir.resolve("databases.json"))).isEqualTo(afterFirstStart);
    }

    // ── Archivos anteriores ──────────────────────────────────────────

    @Test
    void aFileWithoutKindOrSequencesStillLoadsAsRelationalWithoutSequences() throws IOException {
        writeFile("""
                {"engines": [{"id": "postgresql", "label": "PostgreSQL", "driverGroupId": "postgresql-driver",
                  "embedded": false, "defaultPort": 5432, "defaultUsername": "postgres",
                  "jdbcUrlTemplate": "jdbc:postgresql://{host}:{port}/{database}"}]}
                """);

        DatabaseEngine engine = repository().findById("postgresql").orElseThrow();

        assertThat(engine.kind()).isEqualTo(DatabaseKind.RELATIONAL);
        assertThat(engine.supportsSequences()).isFalse();
    }

    @Test
    void aFileWithoutTypesGetsFactoryTypesForFactoryEnginesAndAnsiForTheRest() throws IOException {
        writeFile("""
                {"engines": [
                  {"id": "postgresql", "label": "PostgreSQL", "driverGroupId": "postgresql-driver",
                   "embedded": false, "defaultPort": 5432, "defaultUsername": "postgres",
                   "jdbcUrlTemplate": "jdbc:postgresql://{host}:{port}/{database}", "supportsSequences": true},
                  {"id": "motor-prueba", "label": "Mío", "driverGroupId": "mysql-driver",
                   "embedded": false, "defaultPort": 3307, "defaultUsername": "root",
                   "jdbcUrlTemplate": "jdbc:mysql://{host}:{port}/{database}"}]}
                """);

        JsonDatabaseEngineRepository repository = repository();

        assertThat(repository.findById("postgresql").orElseThrow().columnTypes())
                .containsEntry(ScalarType.UUID, "uuid")
                .containsEntry(ScalarType.BYTES, "bytea");
        assertThat(repository.findById(TEST_ENGINE_ID).orElseThrow().columnTypes())
                .isEqualTo(ColumnTypeTemplates.ansi());
        assertThat(writtenFile().get("schemaVersion")).isEqualTo(JsonDatabaseEngineRepository.SCHEMA_VERSION);
    }

    @Test
    void aVersionTwoFileOnlyGetsTheNewTypesAndKeepsWhatItHad() throws IOException {
        writeFile("""
                {"schemaVersion": 2, "engines": [
                  {"id": "mysql", "label": "MySQL", "driverGroupId": "mysql-driver",
                   "embedded": false, "defaultPort": 3306, "defaultUsername": "root",
                   "jdbcUrlTemplate": "jdbc:mysql://{host}:{port}/{database}",
                   "columnTypes": {"STRING": "varchar({length}) character set utf8mb4", "BOOLEAN": "bit"}},
                  {"id": "motor-prueba", "label": "Mío", "driverGroupId": "otro-driver",
                   "embedded": false, "defaultPort": 3307, "defaultUsername": "root",
                   "jdbcUrlTemplate": "jdbc:mysql://{host}:{port}/{database}",
                   "columnTypes": {"STRING": "text"}}]}
                """);

        JsonDatabaseEngineRepository repository = repository();

        assertThat(repository.findById("mysql").orElseThrow().columnTypes())
                .containsEntry(ScalarType.STRING, "varchar({length}) character set utf8mb4")
                .containsEntry(ScalarType.BOOLEAN, "bit")
                .containsEntry(ScalarType.TEXT, "longtext")
                .containsEntry(ScalarType.YEAR, "year")
                .containsEntry(ScalarType.BYTES, "varbinary({length})");
        assertThat(repository.findById(TEST_ENGINE_ID).orElseThrow().columnTypes())
                .containsEntry(ScalarType.STRING, "text")
                .containsEntry(ScalarType.TEXT, "clob");
    }

    @Test
    void aVersionThreeFileGetsTheFactoryModulesAndKeepsItsOwn() throws IOException {
        writeFile("""
                {"schemaVersion": 3, "engines": [
                  {"id": "postgresql", "label": "PostgreSQL", "driverGroupId": "postgresql-driver",
                   "embedded": false, "defaultPort": 5432, "defaultUsername": "postgres",
                   "jdbcUrlTemplate": "jdbc:postgresql://{host}:{port}/{database}",
                   "columnTypes": {"STRING": "text"}},
                  {"id": "mysql", "label": "MySQL", "driverGroupId": "mysql-driver",
                   "embedded": false, "defaultPort": 3306, "defaultUsername": "root",
                   "jdbcUrlTemplate": "jdbc:mysql://{host}:{port}/{database}",
                   "testcontainersModule": "com.example:mi-mysql"},
                  {"id": "motor-prueba", "label": "Mío", "driverGroupId": "otro-driver",
                   "embedded": false, "defaultPort": 3307, "defaultUsername": "root",
                   "jdbcUrlTemplate": "jdbc:mysql://{host}:{port}/{database}"}]}
                """);

        JsonDatabaseEngineRepository repository = repository();

        DatabaseEngine postgresql = repository.findById("postgresql").orElseThrow();
        assertThat(postgresql.testcontainersModule()).isEqualTo("org.testcontainers:testcontainers-postgresql");
        assertThat(postgresql.columnTypes()).as("la versión 3 ya tenía sus tipos")
                .containsEntry(ScalarType.STRING, "text");
        assertThat(repository.findById("mysql").orElseThrow().testcontainersModule())
                .isEqualTo("com.example:mi-mysql");
        assertThat(repository.findById(TEST_ENGINE_ID).orElseThrow().testcontainersModule()).isNull();
    }

    @Test
    void aVersionFourFileKeepsItsDefaultsAndOnlyFactoryEnginesGetTheFactoryTypes() throws IOException {
        writeFile("""
                {"schemaVersion": 4, "engines": [
                  {"id": "postgresql", "label": "PostgreSQL", "driverGroupId": "postgresql-driver",
                   "embedded": false, "defaultPort": 5432, "defaultUsername": "postgres",
                   "jdbcUrlTemplate": "jdbc:postgresql://{host}:{port}/{database}",
                   "columnTypes": {"STRING": "text", "TEXT": "text"},
                   "testcontainersModule": "org.testcontainers:testcontainers-postgresql"},
                  {"id": "motor-prueba", "label": "Mío", "driverGroupId": "otro-driver",
                   "embedded": false, "defaultPort": 3307, "defaultUsername": "root",
                   "jdbcUrlTemplate": "jdbc:mysql://{host}:{port}/{database}"}]}
                """);

        JsonDatabaseEngineRepository repository = repository();

        DatabaseEngine postgresql = repository.findById("postgresql").orElseThrow();
        assertThat(postgresql.defaultFor(ScalarType.STRING).orElseThrow().template()).isEqualTo("text");
        assertThat(templatesOf(postgresql, ScalarType.STRING))
                .containsExactly("char({length})", "text", "varchar({length})");
        assertThat(postgresql.sqlTypesFor(ScalarType.STRING)).filteredOn(SqlType::defaultType).hasSize(1);
        assertThat(repository.findById(TEST_ENGINE_ID).orElseThrow().sqlTypes())
                .hasSize(ScalarType.values().length)
                .allMatch(SqlType::defaultType);
    }

    @Test
    void aVersionFiveFileKeepsItsRowsAndMarksAndGetsTheMissingFactoryTypes() throws IOException {
        writeFile("""
                {"schemaVersion": 5, "engines": [
                  {"id": "postgresql", "label": "PostgreSQL", "driverGroupId": "postgresql-driver",
                   "embedded": false, "defaultPort": 5432, "defaultUsername": "postgres",
                   "jdbcUrlTemplate": "jdbc:postgresql://{host}:{port}/{database}",
                   "testcontainersModule": "org.testcontainers:testcontainers-postgresql",
                   "sqlTypes": [
                     {"template": "text", "javaType": "STRING", "defaultType": true, "idCapable": false},
                     {"template": "varchar({length})", "javaType": "STRING", "defaultType": false, "idCapable": true}]},
                  {"id": "motor-prueba", "label": "Mío", "driverGroupId": "otro-driver",
                   "embedded": false, "defaultPort": 3307, "defaultUsername": "root",
                   "jdbcUrlTemplate": "jdbc:mysql://{host}:{port}/{database}",
                   "sqlTypes": [{"template": "citext", "javaType": "STRING", "defaultType": true, "idCapable": true}]}]}
                """);

        JsonDatabaseEngineRepository repository = repository();

        DatabaseEngine postgresql = repository.findById("postgresql").orElseThrow();
        assertThat(postgresql.sqlTypesFor(ScalarType.STRING)).contains(
                new SqlType("text", ScalarType.STRING, true, false),
                new SqlType("varchar({length})", ScalarType.STRING, false, true),
                new SqlType("char({length})", ScalarType.STRING, false, true));
        assertThat(postgresql.defaultFor(ScalarType.UUID).orElseThrow().template())
                .as("un tipo Java que no tenía filas recibe el predeterminado de fábrica")
                .isEqualTo("uuid");
        assertThat(repository.findById(TEST_ENGINE_ID).orElseThrow().sqlTypes())
                .containsExactly(new SqlType("citext", ScalarType.STRING, true, true));
        assertThat(writtenFile().get("schemaVersion")).isEqualTo(JsonDatabaseEngineRepository.SCHEMA_VERSION);
    }
}