package org.jers.apigenerator.web.database;

import org.jers.apigenerator.application.database.DatabaseEngineService;
import org.jers.apigenerator.core.catalog.DependencyGroup;
import org.jers.apigenerator.core.database.DatabaseEngine;
import org.jers.apigenerator.core.database.SqlType;
import org.jers.apigenerator.core.model.ScalarType;
import org.jers.apigenerator.testsupport.InMemoryDatabaseEngineRepository;
import org.jers.apigenerator.testsupport.InMemoryDependencyCatalogRepository;
import org.jers.apigenerator.testsupport.TestCatalogs;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.endsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(DatabaseEngineController.class)
@Import({DatabaseEngineService.class, DatabaseEngineControllerTest.Fakes.class})
class DatabaseEngineControllerTest {

    @TestConfiguration
    static class Fakes {
        @Bean
        InMemoryDatabaseEngineRepository databaseEngineRepository() {
            return new InMemoryDatabaseEngineRepository();
        }

        @Bean
        InMemoryDependencyCatalogRepository catalogRepository() {
            return new InMemoryDependencyCatalogRepository(TestCatalogs.small());
        }
    }

    private static final String MARIADB_URL = "jdbc:mariadb://{host}:{port}/{database}";
    private static final String POSTGRES_URL = "jdbc:postgresql://{host}:{port}/{database}";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private InMemoryDatabaseEngineRepository repository;

    @Autowired
    private InMemoryDependencyCatalogRepository catalog;

    @BeforeEach
    void resetState() {
        repository.reset(InMemoryDatabaseEngineRepository.postgresql());
        catalog.reset(TestCatalogs.small());
    }

    /**
     * Cuerpo JSON de un motor en el puerto 3306 con su grupo de driver.
     * El nombre del grupo es "{groupName}" y tiene una sola librería.
     */
    private static String engineJson(final String id, final String label, final String template,
                                     final String groupId, final String groupName, final String category) {
        return """
                {"id": "%s", "label": "%s", "embedded": false, "defaultPort": 3306,
                 "defaultUsername": "root", "jdbcUrlTemplate": "%s",
                 "driverGroup": {"id": "%s", "name": "%s", "category": "%s", "selectedByDefault": false,
                   "dependencies": [{"name": "Driver JDBC", "groupId": "org.example", "artifactId": "%s",
                     "kind": "LIBRARY", "mavenScope": "COMPILE", "gradleScope": "IMPLEMENTATION",
                     "includedByDefault": true, "reactive": false}]}}
                """.formatted(id, label, template, groupId, groupName, category, groupId);
    }

    /** MariaDB con su propio grupo "mariadb-driver". */
    private static String mariadb() {
        return engineJson("mariadb", "MariaDB", MARIADB_URL, "mariadb-driver", "MariaDB Driver", "DATABASE");
    }

    /** PostgreSQL con su grupo "postgresql", como el del repositorio de prueba. */
    private static String postgresql() {
        return engineJson("postgresql", "PostgreSQL", POSTGRES_URL, "postgresql", "PostgreSQL Driver", "DATABASE");
    }

    /**
     * Agrega propiedades después de "embedded"; la coma que las separa de
     * "defaultPort" ya está en el cuerpo, así que no deben terminar en coma.
     */
    private static String with(final String body, final String properties) {
        return body.replace("\"embedded\": false", "\"embedded\": false, " + properties);
    }

    private ResultActions send(final MockHttpServletRequestBuilder request, final String body) throws Exception {
        return mockMvc.perform(request.contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private DependencyGroup group(final String id) {
        return catalog.catalog().findGroup(id).orElseThrow();
    }

    @Test
    @DisplayName("GET lista los motores con su grupo de driver, su tipo, sus tipos SQL y su URL de ejemplo")
    void listsEnginesWithExampleUrl() throws Exception {
        mockMvc.perform(get("/api/v1/databases"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("postgresql"))
                .andExpect(jsonPath("$[0].driverGroupId").value("postgresql"))
                .andExpect(jsonPath("$[0].kind").value("RELATIONAL"))
                .andExpect(jsonPath("$[0].columnTypes.STRING").value("varchar({length})"))
                .andExpect(jsonPath("$[0].sqlTypes[0].template").value("varchar({length})"))
                .andExpect(jsonPath("$[0].sqlTypes[0].javaType").value("STRING"))
                .andExpect(jsonPath("$[0].sqlTypes[0].defaultType").value(true))
                .andExpect(jsonPath("$[0].sqlTypes[0].idCapable").value(true))
                .andExpect(jsonPath("$[0].exampleUrl").value("jdbc:postgresql://localhost:5432/mi_base"));
    }

    @Test
    @DisplayName("POST crea el motor y su grupo de driver, y responde 201 con Location")
    void createSavesEngineAndGroup() throws Exception {
        send(post("/api/v1/databases"), mariadb())
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", endsWith("/api/v1/databases/mariadb")))
                .andExpect(jsonPath("$.driverGroupId").value("mariadb-driver"))
                .andExpect(jsonPath("$.exampleUrl").value("jdbc:mariadb://localhost:3306/mi_base"));

        assertThat(group("mariadb-driver").name()).isEqualTo("MariaDB Driver");
    }

    @Test
    @DisplayName("POST guarda el tipo y el soporte de secuencias; sin tipo se asume relacional")
    void createKeepsKindAndSequences() throws Exception {
        send(post("/api/v1/databases"), with(mariadb(), "\"supportsSequences\": true"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.kind").value("RELATIONAL"))
                .andExpect(jsonPath("$.supportsSequences").value(true));

        assertThat(repository.findById("mariadb").orElseThrow().supportsSequences()).isTrue();
    }

    @Test
    @DisplayName("POST con un motor de documentos responde 400 porque aún no está soportado")
    void documentEngineIsRejected() throws Exception {
        send(post("/api/v1/databases"), with(mariadb(), "\"kind\": \"DOCUMENT\""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("todavía no están soportados")));

        assertThat(catalog.catalog().findGroup("mariadb-driver")).isEmpty();
    }

    @Test
    @DisplayName("POST con un id de motor existente responde 409 y no crea el grupo")
    void duplicateEngineReturnsConflict() throws Exception {
        send(post("/api/v1/databases"),
                engineJson("postgresql", "Otro", POSTGRES_URL, "otro-driver", "Otro Driver", "DATABASE"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.title").value("Motor de base de datos repetido"));

        assertThat(catalog.catalog().findGroup("otro-driver")).isEmpty();
    }

    @Test
    @DisplayName("POST con un grupo que ya existe responde 409 y no crea el motor")
    void existingGroupReturnsConflict() throws Exception {
        send(post("/api/v1/databases"),
                engineJson("mariadb", "MariaDB", MARIADB_URL, "postgresql", "MariaDB Driver", "DATABASE"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.title").value("Grupo de dependencias repetido"));

        assertThat(repository.findById("mariadb")).isEmpty();
    }

    @Test
    @DisplayName("POST con un grupo que no es de base de datos responde 400")
    void nonDatabaseGroupIsRejected() throws Exception {
        send(post("/api/v1/databases"),
                engineJson("mariadb", "MariaDB", MARIADB_URL, "mariadb-driver", "MariaDB Driver", "OTHER"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("DATABASE")));

        assertThat(repository.findById("mariadb")).isEmpty();
    }

    @Test
    @DisplayName("POST con una plantilla inválida responde 400 y no crea el grupo")
    void invalidTemplateReturnsBadRequest() throws Exception {
        send(post("/api/v1/databases"), engineJson("mariadb", "MariaDB", "jdbc:mariadb://{host}:{port}/{db}",
                "mariadb-driver", "MariaDB Driver", "DATABASE"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail", containsString("{db}")));

        assertThat(catalog.catalog().findGroup("mariadb-driver")).isEmpty();
    }

    @Test
    @DisplayName("POST sin driverGroup responde 400")
    void missingDriverGroupIsRejected() throws Exception {
        send(post("/api/v1/databases"), """
                {"id": "mariadb", "label": "MariaDB", "embedded": false, "defaultPort": 3306,
                 "defaultUsername": "root", "jdbcUrlTemplate": "%s"}
                """.formatted(MARIADB_URL))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("PUT edita el motor y reemplaza su grupo de driver")
    void updateEditsEngineAndGroup() throws Exception {
        send(put("/api/v1/databases/postgresql"), engineJson("postgresql", "PostgreSQL 18", POSTGRES_URL,
                "postgresql", "PostgreSQL 18 Driver", "DATABASE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.label").value("PostgreSQL 18"));

        assertThat(group("postgresql").name()).isEqualTo("PostgreSQL 18 Driver");
    }

    @Test
    @DisplayName("PUT con un grupo nuevo lo crea y lo asigna al motor")
    void updateWithNewGroupCreatesIt() throws Exception {
        send(put("/api/v1/databases/postgresql"), engineJson("postgresql", "PostgreSQL", POSTGRES_URL,
                "postgresql-driver", "PostgreSQL Nuevo", "DATABASE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.driverGroupId").value("postgresql-driver"));

        assertThat(catalog.catalog().findGroup("postgresql-driver")).isPresent();
    }

    @Test
    @DisplayName("PUT con el grupo de otro motor responde 400 y no cambia nada")
    void groupOfAnotherEngineIsRejected() throws Exception {
        send(post("/api/v1/databases"), mariadb()).andExpect(status().isCreated());

        send(put("/api/v1/databases/postgresql"), engineJson("postgresql", "PostgreSQL", POSTGRES_URL,
                "mariadb-driver", "Robado", "DATABASE"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("mariadb")));

        assertThat(group("mariadb-driver").name()).isEqualTo("MariaDB Driver");
    }

    @Test
    @DisplayName("PUT con un grupo existente que no es de base de datos responde 400 y no lo toca")
    void existingNonDatabaseGroupIsRejected() throws Exception {
        send(put("/api/v1/databases/postgresql"), engineJson("postgresql", "PostgreSQL", POSTGRES_URL,
                "lombok", "Lombok Driver", "DATABASE"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("lombok")));

        assertThat(group("lombok").name()).isEqualTo("Lombok");
        assertThat(repository.findById("postgresql").orElseThrow().driverGroupId()).isEqualTo("postgresql");
    }

    @Test
    @DisplayName("PUT de un motor inexistente responde 404 y no crea el grupo")
    void updateUnknownEngineReturnsNotFound() throws Exception {
        send(put("/api/v1/databases/mariadb"), mariadb())
                .andExpect(status().isNotFound());

        assertThat(catalog.catalog().findGroup("mariadb-driver")).isEmpty();
    }

    @Test
    @DisplayName("PUT no permite cambiar el id")
    void idInBodyMustMatchUrl() throws Exception {
        send(put("/api/v1/databases/postgresql"), mariadb())
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("no se puede cambiar")));
    }

    @Test
    @DisplayName("GET default-column-types devuelve los tipos ANSI de todos los tipos de atributo")
    void defaultColumnTypesAreAnsi() throws Exception {
        mockMvc.perform(get("/api/v1/databases/default-column-types"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.STRING").value("varchar({length})"))
                .andExpect(jsonPath("$.BIG_DECIMAL").value("numeric({precision},{scale})"))
                .andExpect(jsonPath("$.UUID").value("char(36)"));
    }

    @Test
    @DisplayName("Las sugerencias de tipos SQL ya no existen")
    void theSuggestionEndpointsAreGone() throws Exception {
        mockMvc.perform(get("/api/v1/databases/sql-type-options")).andExpect(status().is4xxClientError());
        mockMvc.perform(get("/api/v1/databases/column-type-options")).andExpect(status().is4xxClientError());
    }

    @Test
    @DisplayName("POST con un tipo por tipo Java los guarda como predeterminados y completa los que faltan con los ANSI")
    void createKeepsColumnTypes() throws Exception {
        send(post("/api/v1/databases"), with(mariadb(),
                "\"columnTypes\": {\"STRING\": \"varchar({length}) character set utf8mb4\", \"BOOLEAN\": \"bit\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.columnTypes.STRING").value("varchar({length}) character set utf8mb4"))
                .andExpect(jsonPath("$.columnTypes.BOOLEAN").value("bit"))
                .andExpect(jsonPath("$.columnTypes.UUID").value("char(36)"));

        assertThat(repository.findById("mariadb").orElseThrow().columnTypes())
                .containsEntry(ScalarType.BOOLEAN, "bit");
    }

    @Test
    @DisplayName("POST con un tipo SQL que usa un marcador desconocido responde 400 y no crea nada")
    void invalidColumnTypeIsRejected() throws Exception {
        send(post("/api/v1/databases"), with(mariadb(), "\"columnTypes\": {\"STRING\": \"varchar({size})\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("{size}")));

        assertThat(repository.findById("mariadb")).isEmpty();
        assertThat(catalog.catalog().findGroup("mariadb-driver")).isEmpty();
    }

    @Test
    @DisplayName("POST con una lista de tipos SQL la guarda tal cual; un tipo Java sin filas muestra el ANSI")
    void createKeepsTheListOfSqlTypes() throws Exception {
        send(post("/api/v1/databases"), with(mariadb(), """
                "sqlTypes": [
                  {"template": "varchar({length})", "javaType": "STRING", "defaultType": true, "idCapable": true},
                  {"template": "text", "javaType": "STRING", "defaultType": false, "idCapable": false},
                  {"template": "int", "javaType": "INTEGER", "defaultType": true, "idCapable": true}]"""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sqlTypes.length()").value(3))
                .andExpect(jsonPath("$.columnTypes.INTEGER").value("int"))
                .andExpect(jsonPath("$.columnTypes.UUID").value("char(36)"));

        DatabaseEngine saved = repository.findById("mariadb").orElseThrow();
        assertThat(saved.sqlTypesFor(ScalarType.STRING)).hasSize(2);
        assertThat(saved.sqlTypesFor(ScalarType.UUID)).isEmpty();
    }

    @Test
    @DisplayName("POST con dos predeterminados para un mismo tipo Java responde 400 y no crea nada")
    void twoDefaultsForOneJavaTypeAreRejected() throws Exception {
        send(post("/api/v1/databases"), with(mariadb(), """
                "sqlTypes": [
                  {"template": "varchar({length})", "javaType": "STRING", "defaultType": true, "idCapable": true},
                  {"template": "text", "javaType": "STRING", "defaultType": true, "idCapable": false}]"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("más de un tipo SQL predeterminado")));

        assertThat(catalog.catalog().findGroup("mariadb-driver")).isEmpty();
    }

    @Test
    @DisplayName("PUT sin tipos SQL conserva los que ya tenía el motor")
    void updateWithoutColumnTypesKeepsTheCurrentOnes() throws Exception {
        repository.reset(InMemoryDatabaseEngineRepository.postgresql()
                .withColumnTypes(Map.of(ScalarType.STRING, "text", ScalarType.UUID, "uuid")));

        send(put("/api/v1/databases/postgresql"), postgresql())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.columnTypes.STRING").value("text"))
                .andExpect(jsonPath("$.columnTypes.UUID").value("uuid"));
    }

    @Test
    @DisplayName("PUT con un tipo por tipo Java cambia los predeterminados y conserva las alternativas")
    void updateWithColumnTypesKeepsTheAlternatives() throws Exception {
        DatabaseEngine current = InMemoryDatabaseEngineRepository.postgresql();
        List<SqlType> types = new ArrayList<>(current.sqlTypes());
        types.add(SqlType.alternativeOf(ScalarType.STRING, "text"));
        repository.reset(current.withSqlTypes(types));

        send(put("/api/v1/databases/postgresql"), with(postgresql(), "\"columnTypes\": {\"STRING\": \"char({length})\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.columnTypes.STRING").value("char({length})"));

        DatabaseEngine saved = repository.findById("postgresql").orElseThrow();
        assertThat(saved.hasSqlType("text", ScalarType.STRING)).isTrue();
        assertThat(saved.hasSqlType("varchar({length})", ScalarType.STRING)).isTrue();
        assertThat(saved.sqlTypesFor(ScalarType.STRING)).filteredOn(SqlType::defaultType).hasSize(1);
    }
}