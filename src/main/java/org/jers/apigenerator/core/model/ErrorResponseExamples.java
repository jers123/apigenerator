package org.jers.apigenerator.core.model;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Arma ejemplos de las respuestas de error para la vista previa: uno por
 * cada caso activo de recurso inexistente y de validación. Usa la primera
 * entidad con nombre del modelo o, si no hay, un cliente de ejemplo. Con
 * ProblemDetail, el cuerpo empieza por sus miembros estándar. No tiene
 * estado.
 */
public final class ErrorResponseExamples {

	/** Id de ejemplo. */
	private static final String SAMPLE_ID = "7";

	/** Entidad de ejemplo si el modelo no tiene. */
	private static final String SAMPLE_ENTITY = "Cliente";

	/** Ruta de ejemplo si el modelo no tiene entidades. */
	private static final String SAMPLE_PATH = "/clientes";

	/** Atributo de ejemplo si la entidad no tiene. */
	private static final String SAMPLE_ATTRIBUTE = "nombre";

	/** Mensaje de ejemplo de un atributo que falló. */
	private static final String NOT_NULL = "no debe ser nulo";

	/** Método de ejemplo. */
	private static final String SAMPLE_METHOD = "POST";

	/** Tipo de problema que usa Spring si no se indica otro. */
	private static final String ABOUT_BLANK = "about:blank";

	/** Frase de cada código HTTP de los casos de fábrica. */
	private static final Map<Integer, String> REASONS = Map.of(
			400, "Bad Request",
			404, "Not Found",
			405, "Method Not Allowed",
			409, "Conflict",
			415, "Unsupported Media Type",
			500, "Internal Server Error");

	/** Frase de un código sin frase conocida. */
	private static final String DEFAULT_REASON = "Error";

	/** Momento de ejemplo en el formato de cada tipo. */
	private static final Map<ScalarType, String> TIMESTAMPS = Map.of(
			ScalarType.INSTANT, "2026-01-15T15:30:00Z",
			ScalarType.OFFSET_DATE_TIME, "2026-01-15T10:30:00-05:00",
			ScalarType.LOCAL_DATE_TIME, "2026-01-15T10:30:00",
			ScalarType.ZONED_DATE_TIME, "2026-01-15T10:30:00-05:00[America/Bogota]");

	/** Constructor privado: clase de utilidades sin estado. */
	private ErrorResponseExamples() {
	}

	/**
	 * Ejemplos del DTO de error de un modelo.
	 *
	 * @param model modelo
	 * @return un ejemplo por cada caso activo de recurso inexistente y de
	 *         validación, en el orden de los casos
	 */
	public static List<ErrorExample> of(final DomainModel model) {
		ErrorResponse response = model.errorResponse();
		Sample sample = sample(model);
		List<ErrorExample> examples = new ArrayList<>();
		for (ErrorHandler handler : response.handlers()) {
			ErrorHandlerKind kind = handler.kind();
			if (handler.enabled() && (kind == ErrorHandlerKind.NOT_FOUND || kind == ErrorHandlerKind.VALIDATION)) {
				examples.add(example(response, handler, sample));
			}
		}
		return List.copyOf(examples);
	}

	/**
	 * Datos de ejemplo tomados del modelo.
	 *
	 * @param model modelo
	 * @return la primera entidad con nombre, su ruta y su primer atributo
	 *         obligatorio (o el primero); o los de un cliente de ejemplo
	 */
	private static Sample sample(final DomainModel model) {
		return model.entities().stream()
				.filter(entity -> !entity.name().isEmpty())
				.findFirst()
				.map(entity -> new Sample(entity.name(), entity.effectiveResourcePath(),
						entity.attributes().stream().filter(Attribute::required).findFirst()
								.or(() -> entity.attributes().stream().findFirst())
								.map(Attribute::name)
								.filter(name -> !name.isEmpty())
								.orElse(SAMPLE_ATTRIBUTE)))
				.orElse(new Sample(SAMPLE_ENTITY, SAMPLE_PATH, SAMPLE_ATTRIBUTE));
	}

	/**
	 * Ejemplo de un caso.
	 *
	 * @param response DTO de error
	 * @param handler  caso
	 * @param sample   datos de ejemplo
	 * @return el ejemplo: con ProblemDetail, sus miembros estándar y luego
	 *         las propiedades; los campos que escribe, en el orden del DTO
	 */
	private static ErrorExample example(final ErrorResponse response, final ErrorHandler handler,
										final Sample sample) {
		boolean notFound = handler.kind() == ErrorHandlerKind.NOT_FOUND;
		String path = notFound ? sample.path() + "/" + SAMPLE_ID : sample.path();
		String message = message(handler, sample, path);
		int status = handler.status();
		String reason = REASONS.getOrDefault(status, DEFAULT_REASON);
		Map<String, Object> body = new LinkedHashMap<>();
		if (response.format() == ErrorFormat.PROBLEM_DETAIL) {
			body.put("type", ABOUT_BLANK);
			body.put("title", reason);
			body.put("status", status);
			body.put("detail", message);
			body.put("instance", path);
		}
		for (ErrorField field : response.fields()) {
			if (response.format().writes(field.kind())) {
				Object value = switch (field.kind()) {
					case TIMESTAMP -> TIMESTAMPS.get(field.type());
					case STATUS -> field.type() == ScalarType.STRING ? String.valueOf(status) : status;
					case ERROR -> reason;
					case MESSAGE -> message;
					case PATH -> path;
					case DETAILS -> notFound ? List.of() : List.of(detail(response, sample));
					case CUSTOM -> typed(field.type(), field.fixedValue());
				};
				body.put(field.name(), value);
			}
		}
		return new ErrorExample(handler.kind().getLabel(), status, Collections.unmodifiableMap(body));
	}

	/**
	 * Mensaje del caso con sus marcadores reemplazados; los que el caso no
	 * admite quedan tal cual.
	 *
	 * @param handler caso
	 * @param sample  datos de ejemplo
	 * @param path    ruta de ejemplo
	 * @return el mensaje
	 */
	private static String message(final ErrorHandler handler, final Sample sample, final String path) {
		Map<String, String> values = Map.of(
				"entidad", sample.entity(),
				"id", SAMPLE_ID,
				"ruta", path,
				"metodo", SAMPLE_METHOD);
		String message = handler.message();
		for (String placeholder : handler.kind().getPlaceholders()) {
			message = message.replace("{" + placeholder + "}", values.get(placeholder));
		}
		return message;
	}

	/**
	 * Elemento de ejemplo de los detalles de una validación.
	 *
	 * @param response DTO de error, con los nombres de sus dos campos
	 * @param sample   datos de ejemplo
	 * @return mapa con el atributo y su mensaje
	 */
	private static Map<String, Object> detail(final ErrorResponse response, final Sample sample) {
		Map<String, Object> detail = new LinkedHashMap<>();
		detail.put(response.detailFieldName(), sample.attribute());
		detail.put(response.detailMessageName(), NOT_NULL);
		return Collections.unmodifiableMap(detail);
	}

	/**
	 * Valor fijo de un campo propio con su tipo.
	 *
	 * @param type  tipo del campo
	 * @param value valor escrito, o {@code null}
	 * @return número, booleano o texto; {@code null} sin valor; el texto
	 *         escrito si no se puede convertir
	 */
	private static Object typed(final ScalarType type, final String value) {
		if (value == null) {
			return null;
		}
		try {
			return switch (type) {
				case INTEGER -> Integer.parseInt(value);
				case LONG -> Long.parseLong(value);
				case BIG_DECIMAL -> new BigDecimal(value);
				case BOOLEAN -> Boolean.parseBoolean(value);
				default -> value;
			};
		} catch (NumberFormatException e) {
			return value;
		}
	}

	/**
	 * Datos de ejemplo.
	 *
	 * @param entity    nombre de la entidad
	 * @param path      ruta de la entidad
	 * @param attribute atributo que falla en la validación
	 */
	private record Sample(String entity, String path, String attribute) {
	}
}