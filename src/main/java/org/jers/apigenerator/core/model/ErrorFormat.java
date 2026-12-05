package org.jers.apigenerator.core.model;

import lombok.Getter;

import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/**
 * Formato del cuerpo de las respuestas de error de la API generada.
 */
@Getter
public enum ErrorFormat {

	/** Clase propia con los campos que se elijan. */
	CUSTOM_DTO("DTO propio", List.of()),

	/**
	 * {@code ProblemDetail} de Spring (RFC 9457): miembros estándar más
	 * propiedades extra. Código, texto del código, mensaje y ruta los cubren
	 * {@code status}, {@code title}, {@code detail} e {@code instance}.
	 */
	PROBLEM_DETAIL("ProblemDetail (RFC 9457)", List.of("type", "title", "status", "detail", "instance"));

	/** Clases de campo que cubren los miembros estándar de ProblemDetail. */
	private static final Set<ErrorFieldKind> COVERED_BY_MEMBERS = EnumSet.of(
			ErrorFieldKind.STATUS, ErrorFieldKind.ERROR, ErrorFieldKind.MESSAGE, ErrorFieldKind.PATH);

	/** Nombre legible. */
	private final String label;

	/** Miembros que el formato siempre escribe, en orden; ninguno en el DTO propio. */
	private final List<String> standardMembers;

	/**
	 * Declara un formato.
	 *
	 * @param label           nombre legible
	 * @param standardMembers miembros que siempre escribe
	 */
	ErrorFormat(final String label, final List<String> standardMembers) {
		this.label = label;
		this.standardMembers = standardMembers;
	}

	/**
	 * Indica si el formato escribe un campo de una clase con su propio nombre.
	 *
	 * @param kind clase de campo
	 * @return siempre en el DTO propio; en ProblemDetail, solo momento,
	 *         detalles y campos propios
	 */
	public boolean writes(final ErrorFieldKind kind) {
		return this == CUSTOM_DTO || !COVERED_BY_MEMBERS.contains(kind);
	}
}