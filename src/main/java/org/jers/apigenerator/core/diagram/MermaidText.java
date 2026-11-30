package org.jers.apigenerator.core.diagram;

import java.util.regex.Pattern;

/**
 * Textos seguros para Mermaid: identificadores sin caracteres especiales y
 * etiquetas sin comillas ni saltos de línea, para que un nombre mal escrito
 * en el modelo no rompa el diagrama.
 */
public final class MermaidText {

	/** Caracteres que no puede tener un identificador. */
	private static final Pattern INVALID_IDENTIFIER = Pattern.compile("[^A-Za-z0-9_]");

	/** Constructor privado: clase de utilidades sin estado. */
	private MermaidText() {
	}

	/**
	 * Identificador de una tabla, clase o columna.
	 *
	 * @param text nombre del modelo; {@code null} equivale a vacío
	 * @return el nombre con {@code _} en lugar de cada carácter no válido;
	 *         empieza por {@code _} si estaba vacío o empezaba por un dígito
	 */
	public static String identifier(final String text) {
		String safe = INVALID_IDENTIFIER.matcher(text == null ? "" : text.strip()).replaceAll("_");
		return safe.isEmpty() || Character.isDigit(safe.charAt(0)) ? "_" + safe : safe;
	}

	/**
	 * Etiqueta de una línea o un miembro.
	 *
	 * @param text texto libre; {@code null} equivale a vacío
	 * @return el texto sin comillas dobles ni saltos de línea
	 */
	public static String label(final String text) {
		return text == null ? "" : text.replace('"', '\'').replace('\n', ' ').replace('\r', ' ').strip();
	}

	/**
	 * Etiqueta entre comillas dobles.
	 *
	 * @param text texto libre
	 * @return la etiqueta segura entre comillas
	 */
	public static String quoted(final String text) {
		return "\"" + label(text) + "\"";
	}
}