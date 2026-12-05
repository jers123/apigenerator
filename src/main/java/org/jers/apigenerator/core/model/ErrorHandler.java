package org.jers.apigenerator.core.model;

import java.util.Objects;

/**
 * Caso del {@code @RestControllerAdvice} generado.
 *
 * @param id             id interno estable
 * @param kind           qué caso es
 * @param enabled        si se genera; {@code null} es sí, y los casos que no se
 *                       pueden apagar quedan siempre en {@code true}
 * @param status         código HTTP; en los casos de fábrica siempre es el
 *                       suyo y en uno propio es el elegido, o {@code null} si
 *                       falta (lo informa el validador)
 * @param message        mensaje; vacío usa el de fábrica
 * @param exceptionClass nombre de la excepción de un caso propio, por ejemplo
 *                       {@code SaldoInsuficienteException}; los de fábrica no tienen
 */
public record ErrorHandler(String id, ErrorHandlerKind kind, Boolean enabled, Integer status, String message,
						   String exceptionClass) {

	/**
	 * Ajusta el caso a las reglas de su clase.
	 *
	 * @throws org.jers.apigenerator.core.common.DomainValidationException si falta el id interno
	 * @throws NullPointerException si falta el caso
	 */
	public ErrorHandler {
		Objects.requireNonNull(kind, "kind es obligatorio");
		id = ModelText.internalId(id, "El caso de error '" + kind.getLabel() + "'");
		enabled = !kind.isOptional() || !Boolean.FALSE.equals(enabled);
		if (kind.builtIn()) {
			status = kind.getDefaultStatus();
		}
		message = Objects.requireNonNullElse(ModelText.optional(message), kind.getDefaultMessage());
		exceptionClass = kind == ErrorHandlerKind.CUSTOM ? ModelText.optional(exceptionClass) : null;
	}

	/**
	 * Crea un caso de fábrica activo, con su mensaje.
	 *
	 * @param id   id interno
	 * @param kind caso de fábrica
	 * @return el caso
	 */
	public static ErrorHandler builtIn(final String id, final ErrorHandlerKind kind) {
		return new ErrorHandler(id, kind, true, null, null, null);
	}
}