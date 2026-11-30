package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.common.DomainValidationException;
import org.jers.apigenerator.core.model.ScalarType;

import java.util.Objects;

/**
 * Tipo SQL de un motor junto con el tipo Java que le corresponde. Un tipo
 * Java puede tener varios tipos SQL, y un mismo texto SQL puede servir a
 * varios tipos Java: cada combinación es una fila.
 *
 * @param template    plantilla del tipo; puede usar {@code {length}},
 *                    {@code {precision}} y {@code {scale}}
 * @param javaType    tipo Java del atributo que usa esta columna
 * @param defaultType si es el predeterminado de su tipo Java en el motor
 * @param idCapable   si se puede elegir para la columna del id
 */
public record SqlType(String template, ScalarType javaType, boolean defaultType, boolean idCapable) {

	/**
	 * Valida la fila.
	 *
	 * @throws NullPointerException      si falta el tipo Java
	 * @throws DomainValidationException si la plantilla está en blanco, usa
	 *                                   un marcador desconocido o se marca
	 *                                   como id con un tipo Java que no lo admite
	 */
	public SqlType {
		Objects.requireNonNull(javaType, "javaType es obligatorio");
		template = ColumnTypeTemplates.validateTemplate(template, "El tipo SQL de " + javaType);
		if (idCapable && !javaType.isIdCapable()) {
			throw new DomainValidationException("El tipo SQL '" + template + "' no puede servir como id: el tipo Java "
					+ javaType.getJavaType() + " (" + javaType + ") no admite id");
		}
	}

	/**
	 * Fila predeterminada de un tipo Java, marcada como id si el tipo lo admite.
	 *
	 * @param javaType tipo Java
	 * @param template plantilla
	 * @return la fila
	 */
	public static SqlType defaultOf(final ScalarType javaType, final String template) {
		return new SqlType(template, javaType, true, javaType.isIdCapable());
	}

	/**
	 * Fila alternativa de un tipo Java, marcada como id si el tipo lo admite.
	 *
	 * @param javaType tipo Java
	 * @param template plantilla
	 * @return la fila, no predeterminada
	 */
	public static SqlType alternativeOf(final ScalarType javaType, final String template) {
		return new SqlType(template, javaType, false, javaType.isIdCapable());
	}

	/**
	 * Texto que se muestra en las listas.
	 *
	 * @return por ejemplo {@code varchar({length}) - (String)}
	 */
	public String label() {
		return template + " - (" + javaType.getJavaType() + ")";
	}

	/**
	 * Indica si es la misma combinación de plantilla y tipo Java.
	 *
	 * @param otherTemplate plantilla
	 * @param otherJavaType tipo Java
	 * @return {@code true} si coinciden las dos
	 */
	public boolean matches(final String otherTemplate, final ScalarType otherJavaType) {
		return javaType == otherJavaType && template.equals(otherTemplate);
	}

	/**
	 * Copia de la fila con otra marca de predeterminado.
	 *
	 * @param value nueva marca
	 * @return fila nueva con el resto igual
	 */
	public SqlType withDefault(final boolean value) {
		return new SqlType(template, javaType, value, idCapable);
	}
}