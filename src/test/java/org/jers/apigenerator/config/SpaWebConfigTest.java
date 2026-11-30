package org.jers.apigenerator.config;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

class SpaWebConfigTest {

	@ParameterizedTest
	@ValueSource(strings = {"", "projects", "projects/3f2504e0-4f89-11d3-9a0c-0305e82c3301", "docs/tipos-datos-sql-java"})
	void angularRoutesGetTheIndex(final String path) {
		assertThat(SpaWebConfig.servesIndex(path)).isTrue();
	}

	@ParameterizedTest
	@ValueSource(strings = {"api/v1/models", "v3/api-docs", "swagger-ui/index.html", "docs/no-existe.md",
			"main-ABC123.js", "assets/logo.png"})
	void theApiAndMissingFilesDoNotGetTheIndex(final String path) {
		assertThat(SpaWebConfig.servesIndex(path)).isFalse();
	}
}