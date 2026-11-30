package org.jers.apigenerator.web.security;

import org.jers.apigenerator.application.security.SecurityMechanismService;
import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.testsupport.InMemorySecurityCatalogRepository;
import org.jers.apigenerator.testsupport.TestSecurityCatalogs;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(SecurityBaseController.class)
@Import({SecurityMechanismService.class, SecurityBaseControllerTest.Fakes.class})
class SecurityBaseControllerTest {

	@TestConfiguration
	static class Fakes {
		@Bean
		InMemorySecurityCatalogRepository securityCatalogRepository() {
			return new InMemorySecurityCatalogRepository(TestSecurityCatalogs.small());
		}
	}

	/** Dependencia de Spring Security en JSON. */
	private static final String STARTER = """
            {"name": "Spring Security", "groupId": "org.springframework.boot",
             "artifactId": "spring-boot-starter-security", "kind": "LIBRARY",
             "mavenScope": "COMPILE", "gradleScope": "IMPLEMENTATION", "includedByDefault": true}""";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private InMemorySecurityCatalogRepository repository;

	@BeforeEach
	void resetCatalog() {
		repository.reset(TestSecurityCatalogs.small());
	}

	private ResultActions update(final String dependencies) throws Exception {
		return mockMvc.perform(put("/api/v1/security/base").contentType(MediaType.APPLICATION_JSON)
				.content("{\"dependencies\": [" + dependencies + "]}"));
	}

	@Test
	@DisplayName("GET devuelve las dependencias base en orden")
	void returnsTheBase() throws Exception {
		mockMvc.perform(get("/api/v1/security/base"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.dependencies[*].artifactId",
						contains("spring-boot-starter-security", "spring-boot-starter-security-test")));
	}

	@Test
	@DisplayName("PUT reemplaza la base y conserva los métodos")
	void replacesTheBaseKeepingTheMechanisms() throws Exception {
		update(STARTER)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.dependencies[*].artifactId", contains("spring-boot-starter-security")));

		assertThat(repository.catalog().base()).extracting(Dependency::artifactId)
				.containsExactly("spring-boot-starter-security");
		assertThat(repository.catalog().mechanisms()).isEqualTo(TestSecurityCatalogs.small().mechanisms());
	}

	@Test
	@DisplayName("PUT de una base vacía responde 400")
	void emptyBaseIsRejected() throws Exception {
		update("")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.detail", containsString("al menos una")));
	}

	@Test
	@DisplayName("PUT con un artefacto repetido responde 400 nombrándolo")
	void repeatedArtifactIsRejected() throws Exception {
		update(STARTER + ", " + STARTER)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.detail", containsString("spring-boot-starter-security")));
	}

	@Test
	@DisplayName("PUT de una dependencia sin artifactId responde 400")
	void incompleteDependencyIsRejected() throws Exception {
		update(STARTER.replace("\"artifactId\": \"spring-boot-starter-security\",", ""))
				.andExpect(status().isBadRequest());
	}
}