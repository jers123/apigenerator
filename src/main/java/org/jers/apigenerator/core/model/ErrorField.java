package org.jers.apigenerator.core.model;

import java.util.Objects;

/**
 * Campo del DTO de error.
 *
 * @param id         id interno estable
 * @param name       nombre en camelCase, por ejemplo {@code timestamp}
 * @param kind       qué contiene
 * @param type       tipo Java; {@code null} usa el de su clase de campo y
 *                   en {@link ErrorFieldKind#DETAILS} siempre queda en {@code null}
 * @param fixedValue valor fijo de un campo propio, o {@code null} para dejarlo
 *                   en {@code null}; los campos de fábrica no tienen
 */
public record ErrorField(String id, String name, ErrorFieldKind kind, ScalarType type, String fixedValue) {

	/**
	 * Normaliza los textos y completa el tipo.
	 *
	 * @throws org.jers.apigenerator.core.common.DomainValidationException si falta el id interno
	 * @throws NullPointerException si falta la clase de campo
	 */
	public ErrorField {
		id = ModelText.internalId(id, "El campo de error '" + name + "'");
		name = ModelText.required(name);
		Objects.requireNonNull(kind, "kind es obligatorio");
		if (kind == ErrorFieldKind.DETAILS) {
			type = null;
		} else if (type == null) {
			type = kind.getDefaultType();
		}
		fixedValue = kind == ErrorFieldKind.CUSTOM ? ModelText.optional(fixedValue) : null;
	}

	/**
	 * Crea un campo de fábrica con su nombre y tipo por defecto.
	 *
	 * @param id   id interno
	 * @param kind clase de campo de fábrica
	 * @return el campo
	 */
	public static ErrorField builtIn(final String id, final ErrorFieldKind kind) {
		return new ErrorField(id, kind.getDefaultName(), kind, null, null);
	}
}