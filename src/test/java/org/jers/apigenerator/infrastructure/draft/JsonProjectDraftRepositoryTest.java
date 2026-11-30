package org.jers.apigenerator.infrastructure.draft;

import org.jers.apigenerator.core.draft.ProjectDraft;
import org.jers.apigenerator.infrastructure.storage.JsonFileStoreFactory;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalStateException;

class JsonProjectDraftRepositoryTest {

	private static final JsonMapper MAPPER = JsonMapper.builder().build();
	private static final String ID_1 = "3f2504e0-4f89-11d3-9a0c-0305e82c3301";
	private static final String ID_2 = "3f2504e0-4f89-11d3-9a0c-0305e82c3302";
	private static final Instant T0 = Instant.parse("2026-11-20T10:00:00Z");
	private static final Instant T1 = Instant.parse("2026-11-20T11:00:00Z");

	@TempDir
	private Path dataDir;

	private JsonProjectDraftRepository repository() {
		return new JsonProjectDraftRepository(new JsonFileStoreFactory(MAPPER, dataDir));
	}

	/** Contenido con objetos anidados, una lista y un null, como el del asistente. */
	private static Map<String, Object> request() {
		Map<String, Object> request = new LinkedHashMap<>();
		request.put("metadata", Map.of("groupId", "org.jers", "artifactId", "api-clientes"));
		request.put("database", null);
		request.put("model", Map.of("entities", List.of(Map.of("id", "e-1", "name", "Cliente"))));
		return request;
	}

	private static ProjectDraft draft(final String id, final String name, final Instant updatedAt) {
		return new ProjectDraft(id, name, T0, updatedAt, request());
	}

	private Path fileOf(final String id) {
		return dataDir.resolve("projects").resolve(id + ".json");
	}

	private void writeRaw(final String id, final String json) throws IOException {
		Files.createDirectories(dataDir.resolve("projects"));
		Files.writeString(fileOf(id), json);
	}

	@Test
	void aSavedDraftSurvivesARestartWithItsContentAndVersion() throws IOException {
		ProjectDraft draft = draft(ID_1, "API Clientes", T0);
		repository().save(draft);

		assertThat(repository().findById(ID_1)).contains(draft);
		assertThat(Files.readString(fileOf(ID_1))).contains("\"schemaVersion\" : 1");
	}

	@Test
	void withoutFolderThereAreNoDraftsAndTheListIsNewestFirst() {
		assertThat(repository().findAll()).isEmpty();

		JsonProjectDraftRepository repository = repository();
		repository.save(draft(ID_1, "Viejo", T0));
		repository.save(draft(ID_2, "Nuevo", T1));

		assertThat(repository().findAll()).extracting(ProjectDraft::name).containsExactly("Nuevo", "Viejo");
	}

	@Test
	void invalidIdsNeverReachTheDisk() {
		assertThat(repository().findById("../databases")).isEmpty();
		assertThat(repository().findById(null)).isEmpty();
		assertThat(repository().delete("../databases")).isFalse();
	}

	@Test
	void deleteRemovesTheFile() {
		JsonProjectDraftRepository repository = repository();
		repository.save(draft(ID_1, "API", T0));

		assertThat(repository.delete(ID_1)).isTrue();
		assertThat(repository.delete(ID_1)).isFalse();
		assertThat(fileOf(ID_1)).doesNotExist();
	}

	@Test
	void aCorruptFileIsSkippedInTheListButFailsWhenOpened() throws IOException {
		repository().save(draft(ID_1, "Sano", T0));
		writeRaw(ID_2, "{ esto no es json");

		assertThat(repository().findAll()).extracting(ProjectDraft::id).containsExactly(ID_1);
		assertThatIllegalStateException().isThrownBy(() -> repository().findById(ID_2))
				.withMessageContaining(ID_2);
	}

	@Test
	void aDraftFromANewerVersionIsRejectedNamingTheReason() throws IOException {
		writeRaw(ID_1, """
                {"schemaVersion": 99, "id": "%s", "name": "Futuro", "createdAt": "2026-11-20T10:00:00Z",
                 "updatedAt": "2026-11-20T10:00:00Z", "request": {}}
                """.formatted(ID_1));

		assertThat(repository().findAll()).isEmpty();
		assertThatIllegalStateException().isThrownBy(() -> repository().findById(ID_1))
				.withMessageContaining("versión más nueva");
	}

	@Test
	void aFileWhoseIdDiffersFromItsNameIsRejected() throws IOException {
		writeRaw(ID_1, """
                {"schemaVersion": 1, "id": "%s", "name": "Movido", "createdAt": "2026-11-20T10:00:00Z",
                 "updatedAt": "2026-11-20T10:00:00Z", "request": {}}
                """.formatted(ID_2));

		assertThat(repository().findAll()).isEmpty();
		assertThatIllegalStateException().isThrownBy(() -> repository().findById(ID_1))
				.withMessageContaining("no coincide");
	}

	@Test
	void otherFilesInTheFolderAreIgnored() throws IOException {
		repository().save(draft(ID_1, "API", T0));
		Files.writeString(dataDir.resolve("projects").resolve(ID_2 + ".json.tmp"), "{}");
		Files.writeString(dataDir.resolve("projects").resolve("notas.json"), "{}");

		assertThat(repository().findAll()).extracting(ProjectDraft::id).containsExactly(ID_1);
	}
}