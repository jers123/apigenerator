package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.common.DomainValidationException;
import org.jers.apigenerator.core.model.ScalarType;

import java.util.Collections;
import java.util.EnumMap;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Plantillas del tipo SQL de una columna.
 *
 * <p>Una plantilla puede usar {@code {length}}, {@code {precision}} y
 * {@code {scale}}, por ejemplo {@code varchar({length})} o
 * {@code numeric({precision},{scale})}. Se usan para dibujar el diagrama
 * entidad‑relación con los tipos del motor elegido.</p>
 */
public final class ColumnTypeTemplates {

	/** Longitud de un texto sin longitud máxima; igual que en Hibernate. */
	public static final int DEFAULT_LENGTH = 255;

	/** Precisión de un decimal sin dígitos enteros definidos; igual que en Hibernate. */
	public static final int DEFAULT_PRECISION = 38;

	/** Escala de un decimal sin dígitos decimales definidos; igual que en Hibernate. */
	public static final int DEFAULT_SCALE = 2;

	/** Marcador de una plantilla, con lo que va entre llaves. */
	private static final Pattern PLACEHOLDER = Pattern.compile("\\{([^{}]*)}");

	/** Marcadores admitidos, sin llaves. */
	private static final Set<String> ALLOWED = Set.of("length", "precision", "scale");

	/** Plantillas ANSI, para motores sin tipos propios. */
	private static final Map<ScalarType, String> ANSI = buildAnsi();

	/** Constructor privado: clase de utilidades sin estado. */
	private ColumnTypeTemplates() {
	}

	/**
	 * Plantillas ANSI de todos los tipos.
	 *
	 * @return mapa inmutable con todos los {@link ScalarType}
	 */
	public static Map<ScalarType, String> ansi() {
		return ANSI;
	}

	/**
	 * Valida las plantillas recibidas y completa con las ANSI los tipos que
	 * falten o vengan en {@code null}.
	 *
	 * @param templates plantillas por tipo; puede ser {@code null} o parcial
	 * @return mapa inmutable con todos los {@link ScalarType}, sin espacios
	 *         sobrantes
	 * @throws DomainValidationException si una plantilla está en blanco o usa
	 *                                   un marcador desconocido
	 */
	public static Map<ScalarType, String> complete(final Map<ScalarType, String> templates) {
		EnumMap<ScalarType, String> result = new EnumMap<>(ANSI);
		if (templates != null) {
			templates.forEach((type, template) -> {
				if (type != null && template != null) {
					result.put(type, validateTemplate(template, "El tipo SQL de " + type));
				}
			});
		}
		return Collections.unmodifiableMap(result);
	}

	/**
	 * Valida una plantilla.
	 *
	 * @param template plantilla recibida
	 * @param owner    a quién pertenece, para el mensaje; por ejemplo
	 *                 {@code El tipo SQL de STRING}
	 * @return la plantilla sin espacios al inicio ni al final
	 * @throws DomainValidationException si falta, está en blanco o usa un
	 *                                   marcador desconocido
	 */
	public static String validateTemplate(final String template, final String owner) {
		String stripped = template == null ? "" : template.strip();
		if (stripped.isEmpty()) {
			throw new DomainValidationException(owner + " es obligatorio y no puede estar en blanco");
		}
		Matcher matcher = PLACEHOLDER.matcher(stripped);
		while (matcher.find()) {
			if (!ALLOWED.contains(matcher.group(1))) {
				throw new DomainValidationException(owner + " usa " + matcher.group()
						+ "; solo se admiten {length}, {precision} y {scale}");
			}
		}
		return stripped;
	}

	/**
	 * Arma el tipo SQL de una columna con las restricciones del atributo.
	 *
	 * @param template       plantilla del tipo
	 * @param maxLength      longitud máxima, o {@code null} para
	 *                       {@value #DEFAULT_LENGTH}
	 * @param integerDigits  dígitos enteros, o {@code null}
	 * @param fractionDigits dígitos decimales, o {@code null} para
	 *                       {@value #DEFAULT_SCALE}
	 * @return el tipo, por ejemplo {@code varchar(120)} o {@code numeric(12,2)};
	 *         sin dígitos enteros, la precisión es {@value #DEFAULT_PRECISION}
	 */
	public static String render(final String template, final Integer maxLength, final Integer integerDigits,
								final Integer fractionDigits) {
		int scale = fractionDigits != null ? fractionDigits : DEFAULT_SCALE;
		int precision = integerDigits != null ? integerDigits + scale : Math.max(DEFAULT_PRECISION, scale);
		int length = maxLength != null ? maxLength : DEFAULT_LENGTH;
		return template
				.replace("{length}", String.valueOf(length))
				.replace("{precision}", String.valueOf(precision))
				.replace("{scale}", String.valueOf(scale));
	}

	/**
	 * Arma las plantillas ANSI. Donde el estándar no tiene un tipo propio
	 * (entero de 8 bits, año o duración) se usa el más cercano.
	 *
	 * @return mapa inmutable con todos los tipos
	 */
	private static Map<ScalarType, String> buildAnsi() {
		EnumMap<ScalarType, String> ansi = new EnumMap<>(ScalarType.class);
		ansi.put(ScalarType.STRING, "varchar({length})");
		ansi.put(ScalarType.TEXT, "clob");
		ansi.put(ScalarType.INTEGER, "integer");
		ansi.put(ScalarType.LONG, "bigint");
		ansi.put(ScalarType.SHORT, "smallint");
		ansi.put(ScalarType.BYTE, "smallint");
		ansi.put(ScalarType.BIG_INTEGER, "numeric(38,0)");
		ansi.put(ScalarType.BIG_DECIMAL, "numeric({precision},{scale})");
		ansi.put(ScalarType.DOUBLE, "double precision");
		ansi.put(ScalarType.FLOAT, "real");
		ansi.put(ScalarType.BOOLEAN, "boolean");
		ansi.put(ScalarType.LOCAL_DATE, "date");
		ansi.put(ScalarType.LOCAL_DATE_TIME, "timestamp");
		ansi.put(ScalarType.LOCAL_TIME, "time");
		ansi.put(ScalarType.OFFSET_DATE_TIME, "timestamp with time zone");
		ansi.put(ScalarType.ZONED_DATE_TIME, "timestamp with time zone");
		ansi.put(ScalarType.OFFSET_TIME, "time with time zone");
		ansi.put(ScalarType.INSTANT, "timestamp with time zone");
		ansi.put(ScalarType.YEAR, "integer");
		ansi.put(ScalarType.DURATION, "numeric(21,0)");
		ansi.put(ScalarType.UUID, "char(36)");
		ansi.put(ScalarType.BYTES, "varbinary({length})");
		return Collections.unmodifiableMap(ansi);
	}
}