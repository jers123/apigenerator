package org.jers.apigenerator.core.model;

import lombok.Getter;

import java.util.List;

/**
 * Caso que atiende el {@code @RestControllerAdvice} generado: su código HTTP,
 * su mensaje de fábrica, si se puede apagar y qué marcadores admite su
 * mensaje, por ejemplo {@code {id}}.
 */
@Getter
public enum ErrorHandlerKind {

	/** El recurso pedido no existe; lo lanza el servicio generado. */
	NOT_FOUND("Recurso no existe", Codes.NOT_FOUND, "No existe {entidad} con id {id}", true, "entidad", "id"),

	/** La ruta no existe ({@code NoResourceFoundException}). */
	ROUTE_NOT_FOUND("Ruta inexistente", Codes.NOT_FOUND, "La ruta {ruta} no existe", true, "ruta"),

	/** Falló la validación del cuerpo ({@code MethodArgumentNotValidException}); no se puede apagar. */
	VALIDATION("Validación", Codes.BAD_REQUEST, "Los datos no son válidos", false),

	/** El cuerpo no es un JSON válido ({@code HttpMessageNotReadableException}). */
	MALFORMED_JSON("JSON mal formado", Codes.BAD_REQUEST, "El cuerpo de la petición no es un JSON válido", true),

	/** La ruta existe pero no con ese método ({@code HttpRequestMethodNotSupportedException}). */
	METHOD_NOT_ALLOWED("Método no permitido", Codes.METHOD_NOT_ALLOWED,
			"El método {metodo} no está permitido en {ruta}", true, "metodo", "ruta"),

	/** El tipo de contenido no es JSON ({@code HttpMediaTypeNotSupportedException}). */
	UNSUPPORTED_MEDIA_TYPE("Tipo de contenido", Codes.UNSUPPORTED_MEDIA_TYPE, "Solo se acepta application/json",
			true),

	/** Un valor único se repite ({@code DataIntegrityViolationException}). */
	CONFLICT("Valor único repetido", Codes.CONFLICT, "Ya existe un registro con ese valor", true),

	/** Cualquier otro error; se registra en el log y no se puede apagar. */
	UNEXPECTED("Error inesperado", Codes.INTERNAL_SERVER_ERROR, "Ocurrió un error inesperado", false),

	/** Excepción propia del proyecto generado, con el código que elija el usuario. */
	CUSTOM("Excepción propia", Codes.BAD_REQUEST, "Error de la aplicación", true);

	/** Nombre legible. */
	private final String label;

	/** Código HTTP; en {@link #CUSTOM} es solo el que se propone. */
	private final int defaultStatus;

	/** Mensaje de fábrica. */
	private final String defaultMessage;

	/** Si se puede apagar. */
	private final boolean optional;

	/** Marcadores que admite el mensaje, sin llaves. */
	private final List<String> placeholders;

	/**
	 * Crea un caso.
	 *
	 * @param label          nombre legible
	 * @param defaultStatus  código HTTP
	 * @param defaultMessage mensaje de fábrica
	 * @param optional       si se puede apagar
	 * @param placeholders   marcadores que admite el mensaje
	 */
	ErrorHandlerKind(final String label, final int defaultStatus, final String defaultMessage,
					 final boolean optional, final String... placeholders) {
		this.label = label;
		this.defaultStatus = defaultStatus;
		this.defaultMessage = defaultMessage;
		this.optional = optional;
		this.placeholders = List.of(placeholders);
	}

	/**
	 * Indica si es un caso de fábrica.
	 *
	 * @return {@code true} salvo en {@link #CUSTOM}
	 */
	public boolean builtIn() {
		return this != CUSTOM;
	}

	/**
	 * Códigos HTTP; en una clase aparte para poder usarlos en las constantes del enum.
	 */
	private static final class Codes {

		/** Petición inválida. */
		static final int BAD_REQUEST = 400;

		/** No encontrado. */
		static final int NOT_FOUND = 404;

		/** Método no permitido. */
		static final int METHOD_NOT_ALLOWED = 405;

		/** Conflicto. */
		static final int CONFLICT = 409;

		/** Tipo de contenido no soportado. */
		static final int UNSUPPORTED_MEDIA_TYPE = 415;

		/** Error interno. */
		static final int INTERNAL_SERVER_ERROR = 500;

		/** Constructor privado: solo constantes. */
		private Codes() {
		}
	}
}