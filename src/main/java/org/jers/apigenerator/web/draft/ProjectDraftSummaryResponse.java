package org.jers.apigenerator.web.draft;

import org.jers.apigenerator.core.draft.ProjectDraft;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Fila de la lista de proyectos. Los datos se leen del contenido con
 * tolerancia: si falta alguno, como en un borrador a medias, sale vacío.
 *
 * @param id          identificador
 * @param name        nombre del borrador
 * @param groupId     groupId del proyecto, o {@code null} si aún no tiene
 * @param artifactId  artifactId del proyecto, o {@code null} si aún no tiene
 * @param entityCount cantidad de entidades del modelo
 * @param updatedAt   cuándo se guardó por última vez
 */
public record ProjectDraftSummaryResponse(String id, String name, String groupId, String artifactId,
										  int entityCount, Instant updatedAt) {

	/**
	 * Resume un borrador del núcleo.
	 *
	 * @param draft borrador
	 * @return fila de la lista
	 */
	public static ProjectDraftSummaryResponse from(final ProjectDraft draft) {
		Map<?, ?> metadata = asMap(draft.request().get("metadata"));
		Map<?, ?> model = asMap(draft.request().get("model"));
		int entityCount = model.get("entities") instanceof List<?> entities ? entities.size() : 0;
		return new ProjectDraftSummaryResponse(draft.id(), draft.name(), asText(metadata.get("groupId")),
				asText(metadata.get("artifactId")), entityCount, draft.updatedAt());
	}

	/**
	 * Lee un objeto JSON del contenido.
	 *
	 * @param value valor del contenido
	 * @return el objeto, o uno vacío si no lo es
	 */
	private static Map<?, ?> asMap(final Object value) {
		return value instanceof Map<?, ?> map ? map : Map.of();
	}

	/**
	 * Lee un texto del contenido.
	 *
	 * @param value valor del contenido
	 * @return el texto, o {@code null} si no lo es
	 */
	private static String asText(final Object value) {
		return value instanceof String text ? text : null;
	}
}