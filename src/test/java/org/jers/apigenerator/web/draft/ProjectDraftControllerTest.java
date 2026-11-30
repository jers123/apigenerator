package org.jers.apigenerator.web.draft;

import com.jayway.jsonpath.JsonPath;
import org.jers.apigenerator.application.draft.ProjectDraftService;
import org.jers.apigenerator.testsupport.InMemoryProjectDraftRepository;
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

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.endsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ProjectDraftController.class)
@Import({ProjectDraftService.class, ProjectDraftControllerTest.Fakes.class})
class ProjectDraftControllerTest {

	private static final Instant NOW = Instant.parse("2026-11-20T17:00:00Z");

	@TestConfiguration
	static class Fakes {
		@Bean
		InMemoryProjectDraftRepository projectDraftRepository() {
			return new InMemoryProjectDraftRepository();
		}

		@Bean
		Clock clock() {
			return Clock.fixed(NOW, ZoneOffset.UTC);
		}
	}

	/** Borrador a medias: metadatos, una base con contraseña y un modelo con dos entidades. */
	private static final String BODY = """
            {"name": "API Clientes",
             "request": {"metadata": {"groupId": "org.jers", "artifactId": "api-clientes"},
                         "database": {"engineId": "postgresql", "password": "secreto"},
                         "testDatabase": null,
                         "model": {"entities": [{"id": "e-1"}, {"id": "e-2"}]}}}
            """;

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private InMemoryProjectDraftRepository repository;

	@BeforeEach
	void reset() {
		repository.reset();
	}

	private String create(final String body) throws Exception {
		String json = mockMvc.perform(post("/api/v1/projects").contentType(MediaType.APPLICATION_JSON).content(body))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		return JsonPath.read(json, "$.id");
	}

	@Test
	@DisplayName("Crear responde 201 con su ubicación y al abrirlo devuelve el contenido tal cual, contraseña incluida")
	void createAndOpen() throws Exception {
		String id = create(BODY);

		mockMvc.perform(get("/api/v1/projects/{id}", id))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("API Clientes"))
				.andExpect(jsonPath("$.createdAt").value("2026-11-20T17:00:00Z"))
				.andExpect(jsonPath("$.request.database.password").value("secreto"))
				.andExpect(jsonPath("$.request.testDatabase").isEmpty())
				.andExpect(jsonPath("$.request.model.entities.length()").value(2));
	}

	@Test
	@DisplayName("Crear responde con la cabecera Location del borrador")
	void createReturnsLocation() throws Exception {
		mockMvc.perform(post("/api/v1/projects").contentType(MediaType.APPLICATION_JSON).content(BODY))
				.andExpect(status().isCreated())
				.andExpect(header().string("Location", containsString("/api/v1/projects/")));
	}

	@Test
	@DisplayName("La lista resume nombre, coordenadas, entidades y fecha")
	void listSummarizes() throws Exception {
		String id = create(BODY);

		mockMvc.perform(get("/api/v1/projects"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].id").value(id))
				.andExpect(jsonPath("$[0].name").value("API Clientes"))
				.andExpect(jsonPath("$[0].groupId").value("org.jers"))
				.andExpect(jsonPath("$[0].artifactId").value("api-clientes"))
				.andExpect(jsonPath("$[0].entityCount").value(2))
				.andExpect(jsonPath("$[0].updatedAt").value("2026-11-20T17:00:00Z"));
	}

	@Test
	@DisplayName("Un borrador sin metadatos ni modelo también aparece en la lista")
	void incompleteDraftIsListed() throws Exception {
		create("""
                {"name": "A medias", "request": {}}
                """);

		mockMvc.perform(get("/api/v1/projects"))
				.andExpect(jsonPath("$[0].name").value("A medias"))
				.andExpect(jsonPath("$[0].artifactId").isEmpty())
				.andExpect(jsonPath("$[0].entityCount").value(0));
	}

	@Test
	@DisplayName("Guardar encima cambia nombre y contenido")
	void update() throws Exception {
		String id = create(BODY);

		mockMvc.perform(put("/api/v1/projects/{id}", id).contentType(MediaType.APPLICATION_JSON)
						.content(BODY.replace("API Clientes", "API Clientes v2")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(id))
				.andExpect(jsonPath("$.name").value("API Clientes v2"));
	}

	@Test
	@DisplayName("Duplicar responde 201 con la copia marcada en el nombre")
	void duplicate() throws Exception {
		String id = create(BODY);

		mockMvc.perform(post("/api/v1/projects/{id}/duplicate", id))
				.andExpect(status().isCreated())
				.andExpect(header().string("Location", containsString("/api/v1/projects/")))
				.andExpect(jsonPath("$.name").value(endsWith("(copia)")))
				.andExpect(jsonPath("$.request.metadata.artifactId").value("api-clientes"));
	}

	@Test
	@DisplayName("Borrar responde 204 y después el borrador ya no existe")
	void deleteDraft() throws Exception {
		String id = create(BODY);

		mockMvc.perform(delete("/api/v1/projects/{id}", id)).andExpect(status().isNoContent());

		mockMvc.perform(get("/api/v1/projects/{id}", id))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.title").value("Proyecto guardado no encontrado"));
	}

	@Test
	@DisplayName("Un id inexistente o con formato inválido responde 404")
	void unknownIdIsNotFound() throws Exception {
		mockMvc.perform(get("/api/v1/projects/{id}", "3f2504e0-4f89-11d3-9a0c-0305e82c3309"))
				.andExpect(status().isNotFound());
		mockMvc.perform(get("/api/v1/projects/{id}", "nada"))
				.andExpect(status().isNotFound());
		mockMvc.perform(delete("/api/v1/projects/{id}", "nada"))
				.andExpect(status().isNotFound());
	}

	@Test
	@DisplayName("Sin nombre o sin contenido responde 400")
	void missingNameOrContentIsRejected() throws Exception {
		mockMvc.perform(post("/api/v1/projects").contentType(MediaType.APPLICATION_JSON)
						.content("{\"name\": \" \", \"request\": {}}"))
				.andExpect(status().isBadRequest());
		mockMvc.perform(post("/api/v1/projects").contentType(MediaType.APPLICATION_JSON)
						.content("{\"name\": \"API\"}"))
				.andExpect(status().isBadRequest());
	}
}