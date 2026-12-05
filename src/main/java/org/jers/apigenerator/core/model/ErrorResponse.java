package org.jers.apigenerator.core.model;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * DTO de error de la API generada y los casos de su
 * {@code @RestControllerAdvice}.
 *
 * @param className         nombre de la clase; vacío usa {@value #DEFAULT_CLASS_NAME}.
 *                          En ProblemDetail no se usa
 * @param detailFieldName   nombre del campo con el atributo que falló en cada
 *                          elemento de {@code details}; vacío usa {@code field}
 * @param detailMessageName nombre del campo con el mensaje en cada elemento
 *                          de {@code details}; vacío usa {@code message}
 * @param fields            campos del DTO, en orden; {@code null} usa los de fábrica
 * @param handlers          casos, en orden; {@code null} usa los de fábrica y,
 *                          si falta alguno de fábrica, se agrega al final
 * @param format            formato del cuerpo; {@code null} usa el DTO propio
 */
public record ErrorResponse(
		String className,
		String detailFieldName,
		String detailMessageName,
		List<ErrorField> fields,
		List<ErrorHandler> handlers,
		ErrorFormat format) {

	/** Nombre de la clase si no se elige otro. */
	public static final String DEFAULT_CLASS_NAME = "ErrorResponse";

	/** Nombre del campo con el atributo de un error de validación, si no se elige otro. */
	public static final String DEFAULT_DETAIL_FIELD = "field";

	/** Nombre del campo con el mensaje de un error de validación, si no se elige otro. */
	public static final String DEFAULT_DETAIL_MESSAGE = "message";

	/** Prefijo de los ids de los campos de fábrica. */
	private static final String FIELD_ID_PREFIX = "ef-";

	/** Prefijo de los ids de los casos de fábrica. */
	private static final String HANDLER_ID_PREFIX = "eh-";

	/**
	 * Completa los valores por defecto, agrega los casos de fábrica que
	 * falten y protege las listas.
	 *
	 * @throws NullPointerException si algún campo o caso es {@code null}
	 */
	public ErrorResponse {
		className = Objects.requireNonNullElse(ModelText.optional(className), DEFAULT_CLASS_NAME);
		detailFieldName = Objects.requireNonNullElse(ModelText.optional(detailFieldName), DEFAULT_DETAIL_FIELD);
		detailMessageName = Objects.requireNonNullElse(ModelText.optional(detailMessageName),
				DEFAULT_DETAIL_MESSAGE);
		fields = fields == null ? defaultFields() : List.copyOf(fields);
		handlers = withBuiltIns(handlers == null ? List.of() : handlers);
		format = Objects.requireNonNullElse(format, ErrorFormat.CUSTOM_DTO);
	}

	/**
	 * DTO de error con el formato de un DTO propio; compatibilidad con el
	 * modelo anterior al formato.
	 *
	 * @param className         nombre de la clase
	 * @param detailFieldName   campo con el atributo de cada detalle
	 * @param detailMessageName campo con el mensaje de cada detalle
	 * @param fields            campos
	 * @param handlers          casos
	 */
	public ErrorResponse(final String className, final String detailFieldName, final String detailMessageName,
						 final List<ErrorField> fields, final List<ErrorHandler> handlers) {
		this(className, detailFieldName, detailMessageName, fields, handlers, null);
	}

	/**
	 * DTO de error de fábrica.
	 *
	 * @return {@code ErrorResponse} con timestamp, status, error, message,
	 *         path y details, los ocho casos de fábrica activos y formato de DTO propio
	 */
	public static ErrorResponse defaults() {
		return new ErrorResponse(null, null, null, null, null, null);
	}

	/**
	 * Id fijo de un campo de fábrica.
	 *
	 * @param kind clase de campo
	 * @return por ejemplo {@code ef-timestamp}
	 */
	public static String builtInFieldId(final ErrorFieldKind kind) {
		return FIELD_ID_PREFIX + kind.name().toLowerCase(Locale.ROOT).replace('_', '-');
	}

	/**
	 * Id fijo de un caso de fábrica.
	 *
	 * @param kind caso
	 * @return por ejemplo {@code eh-not-found}
	 */
	public static String builtInHandlerId(final ErrorHandlerKind kind) {
		return HANDLER_ID_PREFIX + kind.name().toLowerCase(Locale.ROOT).replace('_', '-');
	}

	/**
	 * Busca el primer campo de una clase.
	 *
	 * @param kind clase de campo
	 * @return el campo, o vacío si el DTO no lo tiene
	 */
	public Optional<ErrorField> findField(final ErrorFieldKind kind) {
		return fields.stream().filter(field -> field.kind() == kind).findFirst();
	}

	/**
	 * Campos de fábrica, en su orden.
	 *
	 * @return un campo por cada clase de fábrica
	 */
	private static List<ErrorField> defaultFields() {
		return Arrays.stream(ErrorFieldKind.values())
				.filter(ErrorFieldKind::builtIn)
				.map(kind -> ErrorField.builtIn(builtInFieldId(kind), kind))
				.toList();
	}

	/**
	 * Agrega al final los casos de fábrica que falten.
	 *
	 * @param given casos recibidos
	 * @return los recibidos, en su orden, y luego los de fábrica que faltaban
	 */
	private static List<ErrorHandler> withBuiltIns(final List<ErrorHandler> given) {
		List<ErrorHandler> all = new ArrayList<>(given);
		Set<ErrorHandlerKind> present = given.stream()
				.map(ErrorHandler::kind)
				.collect(Collectors.toCollection(() -> EnumSet.noneOf(ErrorHandlerKind.class)));
		for (ErrorHandlerKind kind : ErrorHandlerKind.values()) {
			if (kind.builtIn() && !present.contains(kind)) {
				all.add(ErrorHandler.builtIn(builtInHandlerId(kind), kind));
			}
		}
		return List.copyOf(all);
	}
}