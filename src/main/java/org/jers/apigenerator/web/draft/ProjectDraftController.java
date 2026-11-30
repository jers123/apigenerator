package org.jers.apigenerator.web.draft;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.jers.apigenerator.application.draft.ProjectDraftService;
import org.jers.apigenerator.core.draft.ProjectDraft;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;

/**
 * API REST de los borradores de proyecto. Comparte la ruta base con el plan
 * del proyecto ({@code POST /api/v1/projects/plan}), que no cambia.
 */
@RestController
@RequestMapping(ProjectDraftController.BASE_PATH)
@RequiredArgsConstructor
@Tag(name = "Proyectos guardados", description = "Borradores del asistente para retomarlos después")
public class ProjectDraftController {

	/** Ruta base de los borradores. */
	static final String BASE_PATH = "/api/v1/projects";

	/** Casos de uso de los borradores. */
	private final ProjectDraftService service;

	/**
	 * Lista los borradores.
	 *
	 * @return filas de la lista, del más reciente al más antiguo
	 */
	@GetMapping
	@Operation(summary = "Lista los proyectos guardados")
	public List<ProjectDraftSummaryResponse> findAll() {
		return service.findAll().stream().map(ProjectDraftSummaryResponse::from).toList();
	}

	/**
	 * Devuelve un borrador completo.
	 *
	 * @param id identificador
	 * @return el borrador
	 */
	@GetMapping("/{id}")
	@Operation(summary = "Obtiene un proyecto guardado")
	public ProjectDraftResponse findById(@PathVariable final String id) {
		return ProjectDraftResponse.from(service.findById(id));
	}

	/**
	 * Guarda un proyecto nuevo.
	 *
	 * @param request nombre y contenido
	 * @return 201 con la cabecera {@code Location} y el borrador creado
	 */
	@PostMapping
	@Operation(summary = "Guarda un proyecto nuevo")
	public ResponseEntity<ProjectDraftResponse> create(@Valid @RequestBody final ProjectDraftRequest request) {
		return created(service.create(request.name(), request.request()));
	}

	/**
	 * Guarda encima de un proyecto existente.
	 *
	 * @param id      identificador
	 * @param request nombre y contenido nuevos
	 * @return el borrador guardado
	 */
	@PutMapping("/{id}")
	@Operation(summary = "Guarda los cambios de un proyecto")
	public ProjectDraftResponse update(@PathVariable final String id,
									   @Valid @RequestBody final ProjectDraftRequest request) {
		return ProjectDraftResponse.from(service.update(id, request.name(), request.request()));
	}

	/**
	 * Duplica un proyecto.
	 *
	 * @param id identificador del proyecto a copiar
	 * @return 201 con la cabecera {@code Location} y la copia
	 */
	@PostMapping("/{id}/duplicate")
	@Operation(summary = "Duplica un proyecto guardado")
	public ResponseEntity<ProjectDraftResponse> duplicate(@PathVariable final String id) {
		return created(service.duplicate(id));
	}

	/**
	 * Borra un proyecto.
	 *
	 * @param id identificador
	 * @return 204 sin cuerpo
	 */
	@DeleteMapping("/{id}")
	@Operation(summary = "Borra un proyecto guardado")
	public ResponseEntity<Void> delete(@PathVariable final String id) {
		service.delete(id);
		return ResponseEntity.noContent().build();
	}

	/**
	 * Respuesta 201 de un borrador recién creado.
	 *
	 * @param draft borrador creado
	 * @return respuesta con su ubicación
	 */
	private static ResponseEntity<ProjectDraftResponse> created(final ProjectDraft draft) {
		URI location = ServletUriComponentsBuilder.fromCurrentContextPath()
				.path(BASE_PATH + "/{id}")
				.buildAndExpand(draft.id())
				.toUri();
		return ResponseEntity.created(location).body(ProjectDraftResponse.from(draft));
	}
}