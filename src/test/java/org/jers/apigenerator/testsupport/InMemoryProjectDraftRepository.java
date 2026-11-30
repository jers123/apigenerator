package org.jers.apigenerator.testsupport;

import org.jers.apigenerator.core.draft.ProjectDraft;
import org.jers.apigenerator.core.draft.ProjectDraftRepository;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Repositorio de borradores en memoria, con el mismo contrato que el de archivos. */
public final class InMemoryProjectDraftRepository implements ProjectDraftRepository {

	private final Map<String, ProjectDraft> drafts = new LinkedHashMap<>();

	/** Deja el repositorio vacío; para aislar cada test. */
	public void reset() {
		drafts.clear();
	}

	@Override
	public List<ProjectDraft> findAll() {
		return drafts.values().stream()
				.sorted(Comparator.comparing(ProjectDraft::updatedAt).reversed())
				.toList();
	}

	@Override
	public Optional<ProjectDraft> findById(final String id) {
		return Optional.ofNullable(drafts.get(id));
	}

	@Override
	public ProjectDraft save(final ProjectDraft draft) {
		drafts.put(draft.id(), draft);
		return draft;
	}

	@Override
	public boolean delete(final String id) {
		return drafts.remove(id) != null;
	}
}