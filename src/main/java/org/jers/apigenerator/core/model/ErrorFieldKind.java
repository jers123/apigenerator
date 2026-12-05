package org.jers.apigenerator.core.model;

import lombok.Getter;

import java.util.Collections;
import java.util.EnumSet;
import java.util.Set;

/**
 * Clase de campo del DTO de error: qué contiene, su nombre y tipo por
 * defecto, y a qué tipos se puede cambiar.
 */
@Getter
public enum ErrorFieldKind {

	/** Momento del error. */
	TIMESTAMP("timestamp", ScalarType.INSTANT, EnumSet.of(ScalarType.INSTANT, ScalarType.OFFSET_DATE_TIME,
			ScalarType.LOCAL_DATE_TIME, ScalarType.ZONED_DATE_TIME)),

	/** Código HTTP, por ejemplo {@code 404}. */
	STATUS("status", ScalarType.INTEGER, EnumSet.of(ScalarType.INTEGER, ScalarType.STRING)),

	/** Texto del código HTTP, por ejemplo {@code Not Found}. */
	ERROR("error", ScalarType.STRING, EnumSet.of(ScalarType.STRING)),

	/** Mensaje del caso de error. */
	MESSAGE("message", ScalarType.STRING, EnumSet.of(ScalarType.STRING)),

	/** Ruta pedida, por ejemplo {@code /clientes/7}. */
	PATH("path", ScalarType.STRING, EnumSet.of(ScalarType.STRING)),

	/** Errores por campo de una validación; es una lista, sin tipo simple. */
	DETAILS("details", null, EnumSet.noneOf(ScalarType.class)),

	/** Campo propio, con un valor fijo opcional. */
	CUSTOM("", ScalarType.STRING, EnumSet.of(ScalarType.STRING, ScalarType.INTEGER, ScalarType.LONG,
			ScalarType.BOOLEAN, ScalarType.BIG_DECIMAL, ScalarType.UUID, ScalarType.INSTANT));

	/** Nombre del campo en un DTO de fábrica; vacío en un campo propio. */
	private final String defaultName;

	/** Tipo si no se elige otro, o {@code null} en {@link #DETAILS}. */
	private final ScalarType defaultType;

	/** Tipos que admite; no se puede cambiar. */
	private final Set<ScalarType> allowedTypes;

	/**
	 * Crea una clase de campo.
	 *
	 * @param defaultName  nombre por defecto
	 * @param defaultType  tipo por defecto, o {@code null}
	 * @param allowedTypes tipos que admite
	 */
	ErrorFieldKind(final String defaultName, final ScalarType defaultType, final EnumSet<ScalarType> allowedTypes) {
		this.defaultName = defaultName;
		this.defaultType = defaultType;
		this.allowedTypes = Collections.unmodifiableSet(allowedTypes);
	}

	/**
	 * Indica si es un campo de fábrica.
	 *
	 * @return {@code true} salvo en {@link #CUSTOM}
	 */
	public boolean builtIn() {
		return this != CUSTOM;
	}
}