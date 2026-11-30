package org.jers.apigenerator.core.draft;

import java.util.List;
import java.util.Optional;

/**
 * Puerto de salida para guardar y consultar borradores de proyecto.
 */
public interface ProjectDraftRepository {

	/**
	 * Devuelve los borradores que se pueden leer, del más reciente al más antiguo.
	 *
	 * @return lista inmutable
	 */
	List<ProjectDraft> findAll();

	/**
	 * Busca un borrador por su id.
	 *
	 * @param id identificador; uno con formato inválido nunca existe
	 * @return el borrador, o vacío si no existe
	 */
	Optional<ProjectDraft> findById(String id);

	/**
	 * Crea o reemplaza un borrador de forma permanente.
	 *
	 * @param draft borrador a guardar
	 * @return el borrador guardado
	 */
	ProjectDraft save(ProjectDraft draft);

	/**
	 * Borra un borrador.
	 *
	 * @param id identificador
	 * @return {@code true} si existía y se borró
	 */
	boolean delete(String id);
}