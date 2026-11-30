package org.jers.apigenerator.application.draft;

import lombok.RequiredArgsConstructor;
import org.jers.apigenerator.core.draft.ProjectDraft;
import org.jers.apigenerator.core.draft.ProjectDraftNotFoundException;
import org.jers.apigenerator.core.draft.ProjectDraftRepository;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Casos de uso de los borradores de proyecto: listar, abrir, crear,
 * guardar, duplicar y borrar.
 */
@Service
@RequiredArgsConstructor
public class ProjectDraftService {

	/** Almacenamiento de los borradores. */
	private final ProjectDraftRepository repository;

	/** Reloj para las fechas de creación y guardado. */
	private final Clock clock;

	/**
	 * Devuelve todos los borradores.
	 *
	 * @return lista inmutable, del más reciente al más antiguo
	 */
	public List<ProjectDraft> findAll() {
		return repository.findAll();
	}

	/**
	 * Busca un borrador.
	 *
	 * @param id identificador
	 * @return el borrador
	 * @throws ProjectDraftNotFoundException si no existe
	 */
	public ProjectDraft findById(final String id) {
		return repository.findById(id).orElseThrow(() -> new ProjectDraftNotFoundException(id));
	}

	/**
	 * Crea un borrador con un id nuevo.
	 *
	 * @param name    nombre del borrador
	 * @param request contenido del asistente
	 * @return el borrador guardado
	 */
	public ProjectDraft create(final String name, final Map<String, Object> request) {
		var now = clock.instant();
		return repository.save(new ProjectDraft(newId(), name, now, now, request));
	}

	/**
	 * Guarda encima de un borrador existente; conserva su fecha de creación.
	 *
	 * @param id      identificador
	 * @param name    nombre nuevo
	 * @param request contenido nuevo
	 * @return el borrador guardado
	 * @throws ProjectDraftNotFoundException si no existe
	 */
	public synchronized ProjectDraft update(final String id, final String name, final Map<String, Object> request) {
		return repository.save(findById(id).updated(name, request, clock.instant()));
	}

	/**
	 * Copia un borrador con un id nuevo.
	 *
	 * @param id identificador del borrador a copiar
	 * @return la copia guardada
	 * @throws ProjectDraftNotFoundException si no existe
	 */
	public ProjectDraft duplicate(final String id) {
		return repository.save(findById(id).copy(newId(), clock.instant()));
	}

	/**
	 * Borra un borrador.
	 *
	 * @param id identificador
	 * @throws ProjectDraftNotFoundException si no existe
	 */
	public void delete(final String id) {
		if (!repository.delete(id)) {
			throw new ProjectDraftNotFoundException(id);
		}
	}

	/**
	 * Crea un id nuevo.
	 *
	 * @return UUID aleatorio en minúsculas
	 */
	private static String newId() {
		return UUID.randomUUID().toString();
	}
}