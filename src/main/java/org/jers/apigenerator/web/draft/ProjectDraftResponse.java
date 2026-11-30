package org.jers.apigenerator.web.draft;

import org.jers.apigenerator.core.draft.ProjectDraft;

import java.time.Instant;
import java.util.Map;

/**
 * Borrador completo, para abrirlo en el asistente o exportarlo.
 *
 * @param id        identificador
 * @param name      nombre del borrador
 * @param createdAt cuándo se creó
 * @param updatedAt cuándo se guardó por última vez
 * @param request   contenido del asistente
 */
public record ProjectDraftResponse(String id, String name, Instant createdAt, Instant updatedAt,
								   Map<String, Object> request) {

	/**
	 * Convierte un borrador del núcleo.
	 *
	 * @param draft borrador
	 * @return respuesta para la API
	 */
	public static ProjectDraftResponse from(final ProjectDraft draft) {
		return new ProjectDraftResponse(draft.id(), draft.name(), draft.createdAt(), draft.updatedAt(),
				draft.request());
	}
}