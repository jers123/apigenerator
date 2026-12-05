package org.jers.apigenerator.web.model;

import org.jers.apigenerator.application.model.ModelService;
import org.jers.apigenerator.testsupport.InMemoryDatabaseEngineRepository;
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

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ModelController.class)
@Import({ModelService.class, ModelControllerTest.Fakes.class})
class ModelControllerTest {

	@TestConfiguration
	static class Fakes {
		@Bean
		InMemoryDatabaseEngineRepository databaseEngineRepository() {
			return new InMemoryDatabaseEngineRepository(InMemoryDatabaseEngineRepository.postgresql());
		}
	}

	/** Cliente (nombre) y Pedido (fecha) con Pedido N‑1 Cliente obligatoria, inverso "pedidos". */
	private static final String CLIENTS_AND_ORDERS = """
            {"idSettings": {"type": "LONG", "generation": "IDENTITY"},
             "entities": [
               {"id": "e-cliente", "name": "Cliente",
                "attributes": [{"id": "a-nombre", "name": "nombre", "type": {"scalar": "STRING"}, "required": true}]},
               {"id": "e-pedido", "name": "Pedido",
                "attributes": [{"id": "a-fecha", "name": "fecha", "type": {"scalar": "LOCAL_DATE"}, "required": true}],
                "relations": [{"id": "r-cliente", "name": "cliente", "targetEntityId": "e-cliente",
                               "cardinality": "MANY_TO_ONE", "required": true, "inverseName": "pedidos"}]}]}
            """;

	/** Superclase Base (activo, columna es_activo) con el id en la raíz y Cliente que hereda de ella. */
	private static final String WITH_SUPERCLASS = """
            {"idSettings": {"type": "LONG", "generation": "IDENTITY", "placement": "ROOT_SUPERCLASS"},
             "audit": {"createdAt": true, "updatedAt": false},
             "superclasses": [
               {"id": "s-base", "name": "Base",
                "attributes": [{"id": "a-activo", "name": "activo", "columnName": "es_activo",
                                "type": {"scalar": "BOOLEAN"}}]}],
             "entities": [
               {"id": "e-cliente", "name": "Cliente", "superclassId": "s-base",
                "attributes": [{"id": "a-nombre", "name": "nombre", "type": {"scalar": "STRING"}}]}]}
            """;

	/** Cliente con "nombre" en un tipo SQL que el PostgreSQL de prueba (ANSI) no tiene. */
	private static final String WITH_UNKNOWN_SQL_TYPE = """
            {"entities": [
               {"id": "e-cliente", "name": "Cliente",
                "attributes": [{"id": "a-nombre", "name": "nombre", "type": {"scalar": "STRING"},
                                "sqlType": "citext"}]}]}
            """;

	@Autowired
	private MockMvc mockMvc;

	private ResultActions send(final String path, final String body, final String engineId) throws Exception {
		MockHttpServletRequestBuilder request = post(path).contentType(MediaType.APPLICATION_JSON).content(body);
		if (engineId != null) {
			request = request.param("engineId", engineId);
		}
		return mockMvc.perform(request);
	}

	private ResultActions validate(final String body) throws Exception {
		return send("/api/v1/models/validate", body, null);
	}

	private ResultActions diagrams(final String body, final String engineId) throws Exception {
		return send("/api/v1/models/diagrams", body, engineId);
	}

	@Test
	@DisplayName("Un modelo válido responde sin problemas, con nombres derivados, inversos y mapeos")
	void validModelReturnsDerivedNames() throws Exception {
		validate(CLIENTS_AND_ORDERS)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(true))
				.andExpect(jsonPath("$.issues").isEmpty())
				.andExpect(jsonPath("$.entities[0].tableName").value("cliente"))
				.andExpect(jsonPath("$.entities[0].resourcePath").value("/clientes"))
				.andExpect(jsonPath("$.entities[0].inverses[0].name").value("pedidos"))
				.andExpect(jsonPath("$.entities[0].inverses[0].cardinality").value("ONE_TO_MANY"))
				.andExpect(jsonPath("$.entities[1].columns['a-fecha']").value("fecha"))
				.andExpect(jsonPath("$.superclasses").isEmpty())
				.andExpect(jsonPath("$.relations[0].ownerEntityId").value("e-pedido"))
				.andExpect(jsonPath("$.relations[0].joinColumn").value("cliente_id"));
	}

	@Test
	@DisplayName("Devuelve las columnas de los atributos de cada superclase")
	void returnsSuperclassColumns() throws Exception {
		validate(WITH_SUPERCLASS)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(true))
				.andExpect(jsonPath("$.superclasses[0].superclassId").value("s-base"))
				.andExpect(jsonPath("$.superclasses[0].columns['a-activo']").value("es_activo"));
	}

	@Test
	@DisplayName("Con el id en la raíz, una entidad sin superclase es un error")
	void rootPlacementNeedsInheritance() throws Exception {
		validate(WITH_SUPERCLASS.replace(", \"superclassId\": \"s-base\"", ""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(false))
				.andExpect(jsonPath("$.issues[?(@.elementId == 'e-cliente')].message",
						hasItem(containsString("Debe heredar"))));
	}

	@Test
	@DisplayName("Un modelo con errores responde 200, valid=false y cada problema con su elemento")
	void invalidModelStillReturnsOk() throws Exception {
		validate(CLIENTS_AND_ORDERS.replace("\"name\": \"Cliente\"", "\"name\": \"cliente\""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(false))
				.andExpect(jsonPath("$.issues[0].severity").value("ERROR"))
				.andExpect(jsonPath("$.issues[0].elementId").value("e-cliente"))
				.andExpect(jsonPath("$.issues[0].location").value("cliente"))
				.andExpect(jsonPath("$.issues[0].message", containsString("PascalCase")));
	}

	@Test
	@DisplayName("Un aviso no invalida el modelo")
	void warningsKeepTheModelValid() throws Exception {
		validate("""
                {"entities": [{"id": "e-1", "name": "Etiqueta"}]}
                """)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(true))
				.andExpect(jsonPath("$.issues[0].severity").value("WARNING"));
	}

	@Test
	@DisplayName("Un cuerpo vacío es un modelo vacío y válido")
	void emptyBodyIsAnEmptyModel() throws Exception {
		validate("{}")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(true))
				.andExpect(jsonPath("$.entities").isEmpty());
	}

	@Test
	@DisplayName("Un elemento sin id interno responde 400 con el mensaje del dominio")
	void missingInternalIdIsBadRequest() throws Exception {
		validate("""
                {"entities": [{"name": "Cliente"}]}
                """)
				.andExpect(status().isBadRequest())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
				.andExpect(jsonPath("$.title").value("Datos inválidos"))
				.andExpect(jsonPath("$.detail", containsString("id interno")));
	}

	@Test
	@DisplayName("Sin motor no se revisan los tipos SQL")
	void withoutEngineTheSqlTypesAreNotChecked() throws Exception {
		validate(WITH_UNKNOWN_SQL_TYPE)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(true));
	}

	@Test
	@DisplayName("Con motor, un tipo SQL que el motor no tiene es un error del atributo")
	void withEngineAnUnknownSqlTypeIsAnError() throws Exception {
		send("/api/v1/models/validate", WITH_UNKNOWN_SQL_TYPE, "postgresql")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(false))
				.andExpect(jsonPath("$.issues[?(@.elementId == 'a-nombre')].message",
						hasItem(containsString("«citext» no existe en PostgreSQL"))));
	}

	@Test
	@DisplayName("Validar con un motor que no existe responde 404")
	void validateWithUnknownEngineIsNotFound() throws Exception {
		send("/api/v1/models/validate", CLIENTS_AND_ORDERS, "motor-nada")
				.andExpect(status().isNotFound());
	}

	@Test
	@DisplayName("Ajustar a un motor cambia los tipos que no tiene por el predeterminado y avisa")
	void fitChangesTheMissingSqlTypes() throws Exception {
		send("/api/v1/models/fit", WITH_UNKNOWN_SQL_TYPE, "postgresql")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.model.entities[0].attributes[0].sqlType").value("varchar({length})"))
				.andExpect(jsonPath("$.changes[0].severity").value("WARNING"))
				.andExpect(jsonPath("$.changes[0].elementId").value("a-nombre"));
	}

	@Test
	@DisplayName("Ajustar sin motor quita los tipos SQL")
	void fitWithoutEngineRemovesTheSqlTypes() throws Exception {
		send("/api/v1/models/fit", WITH_UNKNOWN_SQL_TYPE, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.model.entities[0].attributes[0].sqlType").value(nullValue()))
				.andExpect(jsonPath("$.changes").isEmpty());
	}

	@Test
	@DisplayName("Informa los grupos que el modelo agrega solos, con los valores de fábrica")
	void returnsTheModelDependencyGroups() throws Exception {
		mockMvc.perform(get("/api/v1/models/dependency-groups"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.persistenceGroupId").value("spring-data"))
				.andExpect(jsonPath("$.validationGroupId").value("validation"));
	}

	@Test
	@DisplayName("Con un motor dibuja los dos diagramas, con sus tablas y clases enlazadas al modelo")
	void drawsBothDiagramsWithTheChosenEngine() throws Exception {
		diagrams(CLIENTS_AND_ORDERS, "postgresql")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.er.source", containsString("cliente ||..o{ pedido")))
				.andExpect(jsonPath("$.er.nodes[0].name").value("cliente"))
				.andExpect(jsonPath("$.er.nodes[0].elementId").value("e-cliente"))
				.andExpect(jsonPath("$.classes.source", containsString("class Pedido")))
				.andExpect(jsonPath("$.classes.nodes[1].elementId").value("e-pedido"));
	}

	@Test
	@DisplayName("Sin motor solo dibuja el diagrama de clases")
	void withoutEngineOnlyTheClassDiagram() throws Exception {
		diagrams(CLIENTS_AND_ORDERS, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.er").value(nullValue()))
				.andExpect(jsonPath("$.classes.source", containsString("classDiagram")));
	}

	@Test
	@DisplayName("Un motor que no existe responde 404")
	void unknownEngineIsNotFound() throws Exception {
		diagrams(CLIENTS_AND_ORDERS, "motor-nada")
				.andExpect(status().isNotFound());
	}

	@Test
	@DisplayName("Devuelve las rutas de cada entidad, con el sub‑recurso que llega por el inverso")
	void returnsTheRoutesOfEachEntity() throws Exception {
		validate(CLIENTS_AND_ORDERS.replace("\"inverseName\": \"pedidos\"",
				"\"inverseName\": \"pedidos\", \"subresource\": true"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(true))
				.andExpect(jsonPath("$.entities[0].routes", hasSize(6)))
				.andExpect(jsonPath("$.entities[0].routes[0].httpMethod").value("GET"))
				.andExpect(jsonPath("$.entities[0].routes[0].path").value("/clientes"))
				.andExpect(jsonPath("$.entities[0].routes[2].successStatus").value(201))
				.andExpect(jsonPath("$.entities[0].routes[5].path").value("/clientes/{id}/pedidos"))
				.andExpect(jsonPath("$.entities[0].routes[5].sourceId").value("r-cliente"))
				.andExpect(jsonPath("$.entities[1].routes", hasSize(5)));
	}

	@Test
	@DisplayName("La API de cada entidad cambia sus rutas")
	void theEntityApiChangesItsRoutes() throws Exception {
		validate(CLIENTS_AND_ORDERS.replace("\"name\": \"Cliente\",",
				"\"name\": \"Cliente\", \"api\": {\"operations\": [\"LIST\"], \"listing\": \"PAGED\"},"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.entities[0].routes", hasSize(1)))
				.andExpect(jsonPath("$.entities[0].routes[0].description").value("Listar (paginado)"));
	}

	@Test
	@DisplayName("Devuelve los ejemplos del DTO de error con los datos de la primera entidad")
	void returnsTheErrorExamples() throws Exception {
		validate(CLIENTS_AND_ORDERS)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.errorExamples", hasSize(2)))
				.andExpect(jsonPath("$.errorExamples[0].status").value(404))
				.andExpect(jsonPath("$.errorExamples[0].body.message").value("No existe Cliente con id 7"))
				.andExpect(jsonPath("$.errorExamples[0].body.path").value("/clientes/7"))
				.andExpect(jsonPath("$.errorExamples[0].body.details").isEmpty())
				.andExpect(jsonPath("$.errorExamples[1].label").value("Validación"))
				.andExpect(jsonPath("$.errorExamples[1].body.details[0].field").value("nombre"));
	}
}