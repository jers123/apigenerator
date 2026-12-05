package org.jers.apigenerator.core.model;

/**
 * Cómo devuelve una entidad su listado.
 */
public enum ListingMode {

	/** Todos los registros en una lista. */
	FULL,

	/** Por páginas, con {@code page}, {@code size} y {@code sort}. */
	PAGED
}