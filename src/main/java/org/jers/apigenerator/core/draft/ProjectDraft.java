package org.jers.apigenerator.core.draft;

import org.jers.apigenerator.core.common.Preconditions;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;

/**
 * Borrador de un proyecto: lo que el usuario lleva en el asistente, guardado
 * para retomarlo después. El contenido se guarda tal cual, aunque esté
 * incompleto o tenga errores; se valida al calcular el plan, no al guardar.
 *
 * @param id        identificador estable: un UUID en minúsculas
 * @param name      nombre del borrador, visible en la lista de proyectos
 * @param createdAt cuándo se creó
 * @param updatedAt cuándo se guardó por última vez
 * @param request   contenido del asistente; el núcleo no lo interpreta y
 *                  conserva los valores {@code null}
 */
public record ProjectDraft(String id, String name, Instant createdAt, Instant updatedAt,
						   Map<String, Object> request) {

	/** Sufijo del nombre de una copia. */
	public static final String COPY_SUFFIX = " (copia)";

	/** UUID en minúsculas; impide que el id escape de la carpeta de borradores. */
	private static final Pattern ID_PATTERN =
			Pattern.compile("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");

	/**
	 * Valida el id y el nombre, y protege el contenido de cambios externos.
	 *
	 * @throws org.jers.apigenerator.core.common.DomainValidationException si el
	 *         id no es un UUID o el nombre está en blanco
	 * @throws NullPointerException si falta una fecha o el contenido
	 */
	public ProjectDraft {
		Preconditions.requireFormat(id, ID_PATTERN, "El id del borrador", "use un UUID en minúsculas");
		name = Preconditions.requireText(name, "El nombre del borrador").strip();
		Objects.requireNonNull(createdAt, "createdAt es obligatorio");
		Objects.requireNonNull(updatedAt, "updatedAt es obligatorio");
		Objects.requireNonNull(request, "request es obligatorio");
		request = Collections.unmodifiableMap(new LinkedHashMap<>(request));
	}

	/**
	 * Indica si un texto puede ser id de un borrador.
	 *
	 * @param id texto recibido, por ejemplo de una URL
	 * @return {@code true} si es un UUID en minúsculas
	 */
	public static boolean isValidId(final String id) {
		return id != null && ID_PATTERN.matcher(id).matches();
	}

	/**
	 * Nueva versión del borrador con otro nombre y contenido.
	 *
	 * @param newName    nombre nuevo
	 * @param newRequest contenido nuevo
	 * @param now        momento del guardado
	 * @return el borrador con el mismo id y fecha de creación
	 */
	public ProjectDraft updated(final String newName, final Map<String, Object> newRequest, final Instant now) {
		return new ProjectDraft(id, newName, createdAt, now, newRequest);
	}

	/**
	 * Copia del borrador con otro id.
	 *
	 * @param newId id de la copia
	 * @param now   momento de la copia; será su creación y su último guardado
	 * @return copia con el nombre terminado en {@value #COPY_SUFFIX}
	 */
	public ProjectDraft copy(final String newId, final Instant now) {
		return new ProjectDraft(newId, name + COPY_SUFFIX, now, now, request);
	}
}