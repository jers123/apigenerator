package org.jers.apigenerator.application.draft;

import org.jers.apigenerator.core.draft.ProjectDraft;
import org.jers.apigenerator.core.draft.ProjectDraftNotFoundException;
import org.jers.apigenerator.testsupport.InMemoryProjectDraftRepository;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ProjectDraftServiceTest {

	private static final Instant T0 = Instant.parse("2026-11-20T10:00:00Z");
	private static final Instant T1 = Instant.parse("2026-11-20T11:00:00Z");
	private static final String MISSING = "3f2504e0-4f89-11d3-9a0c-0305e82c3309";

	private final InMemoryProjectDraftRepository repository = new InMemoryProjectDraftRepository();

	private ProjectDraftService serviceAt(final Instant now) {
		return new ProjectDraftService(repository, Clock.fixed(now, ZoneOffset.UTC));
	}

	@Test
	void createAssignsAnIdAndTheCurrentTime() {
		ProjectDraft created = serviceAt(T0).create("API", Map.of("a", 1));

		assertThat(ProjectDraft.isValidId(created.id())).isTrue();
		assertThat(created.createdAt()).isEqualTo(T0);
		assertThat(created.updatedAt()).isEqualTo(T0);
		assertThat(repository.findById(created.id())).contains(created);
	}

	@Test
	void updateKeepsTheCreationAndReplacesTheContent() {
		ProjectDraft created = serviceAt(T0).create("API", Map.of("a", 1));

		ProjectDraft updated = serviceAt(T1).update(created.id(), "API v2", Map.of("a", 2));

		assertThat(updated.createdAt()).isEqualTo(T0);
		assertThat(updated.updatedAt()).isEqualTo(T1);
		assertThat(updated.request()).containsEntry("a", 2);
		assertThat(serviceAt(T1).findById(created.id()).name()).isEqualTo("API v2");
	}

	@Test
	void duplicateCreatesAnIndependentCopy() {
		ProjectDraft created = serviceAt(T0).create("API", Map.of("a", 1));

		ProjectDraft copy = serviceAt(T1).duplicate(created.id());

		assertThat(copy.id()).isNotEqualTo(created.id());
		assertThat(copy.name()).isEqualTo("API (copia)");
		assertThat(copy.createdAt()).isEqualTo(T1);
		assertThat(repository.findAll()).hasSize(2);
	}

	@Test
	void deleteRemovesTheDraft() {
		ProjectDraft created = serviceAt(T0).create("API", Map.of());

		serviceAt(T0).delete(created.id());

		assertThat(repository.findAll()).isEmpty();
	}

	@Test
	void aMissingDraftIsReportedNamingItsId() {
		ProjectDraftService service = serviceAt(T0);

		assertThatThrownBy(() -> service.findById(MISSING)).isInstanceOf(ProjectDraftNotFoundException.class)
				.hasMessageContaining(MISSING);
		assertThatThrownBy(() -> service.update(MISSING, "API", Map.of()))
				.isInstanceOf(ProjectDraftNotFoundException.class);
		assertThatThrownBy(() -> service.duplicate(MISSING)).isInstanceOf(ProjectDraftNotFoundException.class);
		assertThatThrownBy(() -> service.delete(MISSING)).isInstanceOf(ProjectDraftNotFoundException.class);
	}
}