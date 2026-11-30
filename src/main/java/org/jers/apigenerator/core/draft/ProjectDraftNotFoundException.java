package org.jers.apigenerator.core.draft;

import java.io.Serial;

/**
 * Se lanza al buscar, guardar, duplicar o borrar un borrador que no existe.
 */
public class ProjectDraftNotFoundException extends RuntimeException {

	/** Versión de serialización de la excepción. */
	@Serial
	private static final long serialVersionUID = 1L;

	/**
	 * Crea la excepción.
	 *
	 * @param id identificador buscado
	 */
	public ProjectDraftNotFoundException(final String id) {
		super("No existe el borrador '" + id + "'");
	}
}