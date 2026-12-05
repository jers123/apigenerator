package org.jers.apigenerator.config;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;

class SpaWebConfigTest {

	@ParameterizedTest
	@ValueSource(strings = {"", "projects", "projects/3f2504e0-4f89-11d3-9a0c-0305e82c3301", "docs",
			"docs/tipos-datos-sql-java"})
	void angularRoutesGetTheIndex(final String path) {
		assertThat(SpaWebConfig.servesIndex(path)).isTrue();
	}

	@ParameterizedTest
	@ValueSource(strings = {"api/v1/models", "v3/api-docs", "swagger-ui/index.html", "docs/no-existe.md",
			"docs/index.json", "main-ABC123.js", "assets/logo.png"})
	void theApiAndFilesDoNotGetTheIndex(final String path) {
		assertThat(SpaWebConfig.servesIndex(path)).isFalse();
	}

	@Test
	void aRouteNamedLikeAFolderGetsTheIndexAndFilesAreServedAsIs(@TempDir final Path root) throws IOException {
		Files.createDirectories(root.resolve("docs"));
		Files.writeString(root.resolve("docs/rest-y-soap.md"), "# REST y SOAP");
		Files.writeString(root.resolve("index.html"), "<app-root></app-root>");
		Resource location = new FileSystemResource(root.toFile().getAbsolutePath() + "/");
		SpaWebConfig.SpaFallbackResolver resolver = new SpaWebConfig.SpaFallbackResolver();

		assertThat(resolver.getResource("docs", location).getFilename()).isEqualTo("index.html");
		assertThat(resolver.getResource("docs/rest-y-soap.md", location).getFilename()).isEqualTo("rest-y-soap.md");
		assertThat(resolver.getResource("docs/no-existe.md", location)).isNull();
		assertThat(resolver.getResource("api/v1/nada", location)).isNull();
	}
}