package org.jers.apigenerator.core.model;

import java.math.BigDecimal;
import java.time.DateTimeException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Reglas del DTO de error y de los casos de su {@code @RestControllerAdvice}.
 * Las usa {@link ModelApiRules}; no tiene estado.
 *
 * <p>Los problemas del DTO en general llevan el elemento
 * {@value #ELEMENT_ID}; los de un campo o un caso, su id interno. Con
 * ProblemDetail no se revisa el nombre de la clase, no hace falta ningún
 * campo y ningún campo que se escriba puede llamarse como un miembro
 * estándar.</p>
 */
final class ErrorResponseRules {

	/** Elemento de los problemas del DTO en general, para que la pantalla los ubique. */
	static final String ELEMENT_ID = "error-response";

	/** Ubicación legible del DTO. */
	private static final String LOCATION = "Errores";

	/** Separador de la ubicación legible. */
	private static final String ARROW = " › ";

	/** Final obligatorio del nombre de una excepción propia. */
	private static final String EXCEPTION_SUFFIX = "Exception";

	/** Menor código de error HTTP. */
	private static final int MIN_STATUS = 400;

	/** Mayor código de error HTTP. */
	private static final int MAX_STATUS = 599;

	/** Marcador de un mensaje, por ejemplo {@code {id}}. */
	private static final Pattern PLACEHOLDER = Pattern.compile("\\{([^{}]*)}");

	/** Constructor privado: clase de utilidades sin estado. */
	private ErrorResponseRules() {
	}

	/**
	 * Revisa el DTO de error del modelo.
	 *
	 * @param model modelo
	 * @return problemas encontrados, en orden
	 */
	static List<ModelIssue> check(final DomainModel model) {
		ErrorResponse response = model.errorResponse();
		List<ModelIssue> issues = new ArrayList<>();
		if (response.format() == ErrorFormat.CUSTOM_DTO) {
			checkClassName(model, response.className(), issues);
		}
		checkInternalIds(response, issues);
		checkFields(response, issues);
		checkHandlers(response, issues);
		return List.copyOf(issues);
	}

	/**
	 * Revisa el nombre de la clase: PascalCase, sin chocar con el código
	 * generado ni con otra clase del modelo.
	 *
	 * @param model     modelo
	 * @param className nombre de la clase
	 * @param issues    donde se anotan los problemas
	 */
	private static void checkClassName(final DomainModel model, final String className,
									   final List<ModelIssue> issues) {
		if (!ModelValidator.ENTITY_NAME.matcher(className).matches()) {
			error(issues, ELEMENT_ID, LOCATION, "«" + className + "» debe estar en PascalCase sin tildes ni espacios, "
					+ "por ejemplo ApiError");
			return;
		}
		if (ReservedWords.reservedClassName(className)) {
			error(issues, ELEMENT_ID, LOCATION, "«" + className + "» choca con una clase que usa el código generado "
					+ "(Java, JPA o Spring); use otro nombre");
		}
		Map<String, String> classes = new HashMap<>();
		model.superclasses().forEach(s -> classes.putIfAbsent(lower(s.name()), "la superclase " + s.name()));
		model.entities().forEach(e -> classes.putIfAbsent(lower(e.name()), "la entidad " + e.name()));
		model.enums().forEach(n -> classes.putIfAbsent(lower(n.name()), "el enum " + n.name()));
		String owner = classes.get(lower(className));
		if (owner != null) {
			error(issues, ELEMENT_ID, LOCATION, "La clase del DTO de error se llama «" + className + "», igual que "
					+ owner);
		}
	}

	/**
	 * Revisa que ningún id interno se repita entre campos y casos.
	 *
	 * @param response DTO de error
	 * @param issues   donde se anotan los problemas
	 */
	private static void checkInternalIds(final ErrorResponse response, final List<ModelIssue> issues) {
		Set<String> seen = new HashSet<>();
		List<String> ids = new ArrayList<>();
		response.fields().forEach(field -> ids.add(field.id()));
		response.handlers().forEach(handler -> ids.add(handler.id()));
		for (String id : ids) {
			if (!seen.add(id)) {
				error(issues, id, LOCATION, "El id interno '" + id + "' se repite: cada elemento necesita el suyo");
			}
		}
	}

	/**
	 * Revisa los campos y los nombres de {@code details}, y avisa si falta
	 * el mensaje o el detalle de la validación.
	 *
	 * @param response DTO de error
	 * @param issues   donde se anotan los problemas
	 */
	private static void checkFields(final ErrorResponse response, final List<ModelIssue> issues) {
		ErrorFormat format = response.format();
		if (format == ErrorFormat.CUSTOM_DTO && response.fields().isEmpty()) {
			error(issues, ELEMENT_ID, LOCATION, "Debe tener al menos un campo");
		}
		Set<String> names = new HashSet<>();
		Set<ErrorFieldKind> builtIns = EnumSet.noneOf(ErrorFieldKind.class);
		for (ErrorField field : response.fields()) {
			String at = member(field.name());
			checkMemberName(field.name(), field.id(), at, issues);
			if (!field.name().isEmpty() && !names.add(field.name())) {
				error(issues, field.id(), at, "«" + field.name() + "» se repite en el DTO de error");
			}
			if (format.writes(field.kind()) && format.getStandardMembers().contains(field.name())) {
				error(issues, field.id(), at, "«" + field.name() + "» choca con un miembro estándar de "
						+ format.getLabel() + " (" + String.join(", ", format.getStandardMembers()) + ")");
			}
			if (field.kind().builtIn() && !builtIns.add(field.kind())) {
				error(issues, field.id(), at, "Solo puede haber un campo de la clase «"
						+ field.kind().getDefaultName() + "»");
			}
			if (field.type() != null && !field.kind().getAllowedTypes().contains(field.type())) {
				error(issues, field.id(), at, "El tipo " + field.type().getJavaType() + " no aplica a este campo: use "
						+ field.kind().getAllowedTypes().stream().map(ScalarType::getJavaType)
						.collect(Collectors.joining(" o ")));
			}
			if (field.fixedValue() != null && field.type() != null && !fits(field.type(), field.fixedValue())) {
				error(issues, field.id(), at, "El valor fijo «" + field.fixedValue() + "» no sirve para "
						+ field.type().getJavaType());
			}
		}
		if (response.findField(ErrorFieldKind.DETAILS).isPresent()) {
			String at = member(response.findField(ErrorFieldKind.DETAILS).orElseThrow().name());
			checkMemberName(response.detailFieldName(), ELEMENT_ID, at, issues);
			checkMemberName(response.detailMessageName(), ELEMENT_ID, at, issues);
			if (response.detailFieldName().equals(response.detailMessageName())) {
				error(issues, ELEMENT_ID, at, "Los dos campos de cada detalle se llaman igual («"
						+ response.detailFieldName() + "»)");
			}
		} else {
			warning(issues, ELEMENT_ID, LOCATION, "Sin campo de detalles no se sabrá qué atributo falló en una "
					+ "validación");
		}
		if (format == ErrorFormat.CUSTOM_DTO && response.findField(ErrorFieldKind.MESSAGE).isEmpty()) {
			warning(issues, ELEMENT_ID, LOCATION, "Sin campo de mensaje, los mensajes de los casos no llegan al "
					+ "cliente");
		}
	}

	/**
	 * Revisa los casos: sin repetir los de fábrica, las excepciones propias
	 * y los marcadores de cada mensaje.
	 *
	 * @param response DTO de error
	 * @param issues   donde se anotan los problemas
	 */
	private static void checkHandlers(final ErrorResponse response, final List<ModelIssue> issues) {
		Set<ErrorHandlerKind> builtIns = EnumSet.noneOf(ErrorHandlerKind.class);
		Set<String> exceptions = new HashSet<>();
		for (ErrorHandler handler : response.handlers()) {
			ErrorHandlerKind kind = handler.kind();
			String at = member(kind == ErrorHandlerKind.CUSTOM && handler.exceptionClass() != null
					? handler.exceptionClass()
					: kind.getLabel());
			if (kind.builtIn() && !builtIns.add(kind)) {
				error(issues, handler.id(), at, "El caso «" + kind.getLabel() + "» está repetido");
			}
			if (kind == ErrorHandlerKind.CUSTOM) {
				checkCustom(handler, at, exceptions, issues);
			}
			Matcher matcher = PLACEHOLDER.matcher(handler.message());
			while (matcher.find()) {
				if (!kind.getPlaceholders().contains(matcher.group(1))) {
					warning(issues, handler.id(), at, "«" + matcher.group() + "» no aplica a este caso: quedará tal "
							+ "cual en el mensaje");
				}
			}
		}
	}

	/**
	 * Revisa una excepción propia: nombre y código.
	 *
	 * @param handler    caso propio
	 * @param location   ubicación legible
	 * @param exceptions nombres ya usados
	 * @param issues     donde se anotan los problemas
	 */
	private static void checkCustom(final ErrorHandler handler, final String location, final Set<String> exceptions,
									final List<ModelIssue> issues) {
		String name = handler.exceptionClass();
		if (name == null) {
			error(issues, handler.id(), location, "Falta el nombre de la excepción");
		} else if (!ModelValidator.ENTITY_NAME.matcher(name).matches() || !name.endsWith(EXCEPTION_SUFFIX)
				|| name.equals(EXCEPTION_SUFFIX)) {
			error(issues, handler.id(), location, "«" + name + "» debe estar en PascalCase y terminar en Exception, "
					+ "por ejemplo SaldoInsuficienteException");
		} else if (!exceptions.add(name)) {
			error(issues, handler.id(), location, "La excepción «" + name + "» está repetida");
		}
		Integer status = handler.status();
		if (status == null || status < MIN_STATUS || status > MAX_STATUS) {
			error(issues, handler.id(), location, "El código debe estar entre " + MIN_STATUS + " y " + MAX_STATUS);
		}
	}

	/**
	 * Revisa el nombre de un campo.
	 *
	 * @param name      nombre
	 * @param elementId elemento afectado
	 * @param location  ubicación legible
	 * @param issues    donde se anotan los problemas
	 */
	private static void checkMemberName(final String name, final String elementId, final String location,
										final List<ModelIssue> issues) {
		if (name.isEmpty()) {
			error(issues, elementId, location, "El nombre es obligatorio");
		} else if (!ModelValidator.MEMBER_NAME.matcher(name).matches()) {
			error(issues, elementId, location, "«" + name + "» debe estar en camelCase sin tildes ni espacios, por "
					+ "ejemplo timestamp");
		} else if (ReservedWords.javaKeyword(name)) {
			error(issues, elementId, location, "«" + name + "» es una palabra reservada de Java");
		}
	}

	/**
	 * Indica si un valor fijo sirve para un tipo.
	 *
	 * @param type  tipo del campo
	 * @param value valor escrito
	 * @return {@code true} si se puede convertir
	 */
	private static boolean fits(final ScalarType type, final String value) {
		try {
			switch (type) {
				case INTEGER -> Integer.parseInt(value);
				case LONG -> Long.parseLong(value);
				case BIG_DECIMAL -> new BigDecimal(value);
				case UUID -> UUID.fromString(value);
				case INSTANT -> Instant.parse(value);
				case BOOLEAN -> {
					return "true".equals(value) || "false".equals(value);
				}
				default -> {
					return true;
				}
			}
			return true;
		} catch (IllegalArgumentException | DateTimeException e) {
			return false;
		}
	}

	/**
	 * Ubicación legible de un campo o caso.
	 *
	 * @param name nombre del campo, del caso o de la excepción
	 * @return por ejemplo {@code Errores › timestamp}
	 */
	private static String member(final String name) {
		return LOCATION + ARROW + (name.isEmpty() ? "(sin nombre)" : name);
	}

	/**
	 * Nombre en minúsculas, para comparar sin distinguir mayúsculas.
	 *
	 * @param name nombre
	 * @return el nombre en minúsculas
	 */
	private static String lower(final String name) {
		return name.toLowerCase(Locale.ROOT);
	}

	/**
	 * Anota un error.
	 *
	 * @param issues    donde se anota
	 * @param elementId elemento afectado
	 * @param location  ubicación legible
	 * @param message   explicación
	 */
	private static void error(final List<ModelIssue> issues, final String elementId, final String location,
							  final String message) {
		issues.add(new ModelIssue(IssueSeverity.ERROR, elementId, location, message));
	}

	/**
	 * Anota un aviso.
	 *
	 * @param issues    donde se anota
	 * @param elementId elemento afectado
	 * @param location  ubicación legible
	 * @param message   explicación
	 */
	private static void warning(final List<ModelIssue> issues, final String elementId, final String location,
								final String message) {
		issues.add(new ModelIssue(IssueSeverity.WARNING, elementId, location, message));
	}
}