package org.jers.apigenerator.core.draft;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ProjectDraftTest {

	private static final String ID = "3f2504e0-4f89-11d3-9a0c-0305e82c3301";
	private static final Instant CREATED = Instant.parse("2026-11-20T10:00:00Z");
	private static final Instant LATER = Instant.parse("2026-11-20T12:00:00Z");

	private static ProjectDraft draft(final String id, final String name, final Map<String, Object> request) {
		return new ProjectDraft(id, name, CREATED, CREATED, request);
	}

	@Test
	void theIdMustBeALowercaseUuid() {
		assertThatIllegalArgumentException().isThrownBy(() -> draft("../databases", "API", Map.of()))
				.withMessageContaining("UUID");
		assertThatIllegalArgumentException().isThrownBy(() -> draft(ID.toUpperCase(), "API", Map.of()));
		assertThat(ProjectDraft.isValidId(ID)).isTrue();
		assertThat(ProjectDraft.isValidId("nada")).isFalse();
		assertThat(ProjectDraft.isValidId(null)).isFalse();
	}

	@Test
	void theNameIsRequiredAndTrimmed() {
		assertThatIllegalArgumentException().isThrownBy(() -> draft(ID, "  ", Map.of()))
				.withMessageContaining("nombre");
		assertThat(draft(ID, "  API Clientes  ", Map.of()).name()).isEqualTo("API Clientes");
	}

	@Test
	void theContentKeepsNullsAndCannotBeChangedFromOutside() {
		Map<String, Object> request = new HashMap<>();
		request.put("database", null);
		ProjectDraft draft = draft(ID, "API", request);

		request.put("otro", "valor");

		assertThat(draft.request()).containsEntry("database", null).doesNotContainKey("otro");
		assertThatThrownBy(() -> draft.request().put("x", 1)).isInstanceOf(UnsupportedOperationException.class);
	}

	@Test
	void anUpdateKeepsIdAndCreation() {
		ProjectDraft updated = draft(ID, "API", Map.of()).updated("API v2", Map.of("a", 1), LATER);

		assertThat(updated.id()).isEqualTo(ID);
		assertThat(updated.createdAt()).isEqualTo(CREATED);
		assertThat(updated.updatedAt()).isEqualTo(LATER);
		assertThat(updated.name()).isEqualTo("API v2");
		assertThat(updated.request()).containsEntry("a", 1);
	}

	@Test
	void aCopyHasANewIdTheSameContentAndANameMarkedAsCopy() {
		String otherId = "3f2504e0-4f89-11d3-9a0c-0305e82c3302";

		ProjectDraft copy = draft(ID, "API", Map.of("a", 1)).copy(otherId, LATER);

		assertThat(copy.id()).isEqualTo(otherId);
		assertThat(copy.name()).isEqualTo("API (copia)");
		assertThat(copy.createdAt()).isEqualTo(LATER);
		assertThat(copy.request()).containsEntry("a", 1);
	}
}