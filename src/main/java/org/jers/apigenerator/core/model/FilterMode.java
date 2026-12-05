package org.jers.apigenerator.core.model;

import java.util.Collections;
import java.util.EnumSet;
import java.util.Objects;
import java.util.Set;

/**
 * Cómo se filtra el listado de una entidad por un atributo.
 */
public enum FilterMode {

	/** No se filtra por este atributo. */
	NONE,

	/** Igual al valor recibido, por ejemplo {@code ?estado=PAGADO}. */
	EQUALS,

	/** Contiene el texto recibido, sin distinguir mayúsculas, por ejemplo {@code ?nombre=ana}. */
	CONTAINS,

	/** Entre dos valores, ambos opcionales, por ejemplo {@code ?totalMin=10&totalMax=50}. */
	RANGE;

	/**
	 * Indica si el atributo filtra el listado.
	 *
	 * @return {@code true} salvo en {@link #NONE}
	 */
	public boolean active() {
		return this != NONE;
	}

	/**
	 * Modos que admite un tipo de atributo.
	 *
	 * @param type tipo del atributo
	 * @return siempre {@link #NONE} y, además: «contiene» en los textos;
	 *         igualdad o rango en números, fechas, horas y duraciones;
	 *         igualdad en enums, {@code Boolean} y {@code UUID}. Los textos
	 *         largos y los bytes no se filtran. El conjunto no se puede cambiar
	 * @throws NullPointerException si falta el tipo
	 */
	public static Set<FilterMode> allowedFor(final AttributeType type) {
		Objects.requireNonNull(type, "type es obligatorio");
		if (type.usesEnum()) {
			return only(EnumSet.of(NONE, EQUALS));
		}
		ScalarType scalar = type.scalar();
		if (scalar.isLob()) {
			return only(EnumSet.of(NONE));
		}
		return switch (scalar.getFamily()) {
			case TEXT -> only(EnumSet.of(NONE, CONTAINS));
			case INTEGRAL, DECIMAL, FLOATING, TEMPORAL, TIME, DURATION -> only(EnumSet.of(NONE, EQUALS, RANGE));
			case BOOLEAN, IDENTIFIER -> only(EnumSet.of(NONE, EQUALS));
			case BINARY -> only(EnumSet.of(NONE));
		};
	}

	/**
	 * Protege un conjunto de modos.
	 *
	 * @param modes modos
	 * @return el mismo conjunto, sin poder cambiarlo
	 */
	private static Set<FilterMode> only(final EnumSet<FilterMode> modes) {
		return Collections.unmodifiableSet(modes);
	}
}