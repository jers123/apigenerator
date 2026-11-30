package org.jers.apigenerator.web.model;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.jers.apigenerator.application.model.ModelService;
import org.jers.apigenerator.core.database.SqlTypeFit;
import org.jers.apigenerator.core.diagram.ModelDiagrams;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.project.ModelDependencyGroups;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * API REST del modelo de dominio.
 */
@RestController
@RequestMapping("/api/v1/models")
@RequiredArgsConstructor
@Tag(name = "Modelo", description = "Validación, tipos SQL, nombres derivados y diagramas del modelo de dominio")
public class ModelController {

	/** Casos de uso del modelo. */
	private final ModelService service;

	/**
	 * Valida el modelo y devuelve sus problemas y nombres derivados. Siempre
	 * responde 200: tener errores es el resultado, no un fallo de la petición.
	 *
	 * @param model    modelo tal como está en la pantalla
	 * @param engineId motor de la base de desarrollo; con él también se
	 *                 revisan los tipos SQL
	 * @return problemas, nombres efectivos, inversos y mapeo de relaciones
	 */
	@PostMapping("/validate")
	@Operation(summary = "Valida el modelo y devuelve sus problemas y nombres derivados")
	public ModelValidationResponse validate(@RequestBody final DomainModel model,
											@RequestParam(required = false) final String engineId) {
		return ModelValidationResponse.from(model, service.validate(model, engineId), service.derive(model));
	}

	/**
	 * Ajusta los tipos SQL del modelo a un motor: conserva los que tiene y
	 * cambia los demás por el predeterminado de su tipo Java.
	 *
	 * @param model    modelo tal como está en la pantalla
	 * @param engineId motor nuevo; sin él se quitan los tipos SQL
	 * @return modelo ajustado y un aviso por cada cambio
	 */
	@PostMapping("/fit")
	@Operation(summary = "Ajusta los tipos SQL del modelo a un motor")
	public SqlTypeFit fit(@RequestBody final DomainModel model,
						  @RequestParam(required = false) final String engineId) {
		return service.fit(model, engineId);
	}

	/**
	 * Dibuja los diagramas del modelo en Mermaid. Con errores dibuja lo que
	 * se puede: omite entidades sin nombre y relaciones sin destino.
	 *
	 * @param model    modelo tal como está en la pantalla
	 * @param engineId motor de la base de desarrollo; sin él, solo se dibuja
	 *                 el diagrama de clases
	 * @return diagrama entidad‑relación (o {@code null}) y diagrama de clases
	 */
	@PostMapping("/diagrams")
	@Operation(summary = "Dibuja los diagramas entidad‑relación y de clases del modelo en Mermaid")
	public ModelDiagrams diagrams(@RequestBody final DomainModel model,
								  @RequestParam(required = false) final String engineId) {
		return service.diagrams(model, engineId);
	}

	/**
	 * Grupos del catálogo que el modelo agrega solos al proyecto, para que la
	 * pantalla de dependencias los muestre incluidos y bloqueados.
	 *
	 * @return ids de los grupos de persistencia y de validación
	 */
	@GetMapping("/dependency-groups")
	@Operation(summary = "Grupos del catálogo que el modelo agrega solos al proyecto")
	public ModelDependencyGroups dependencyGroups() {
		return service.dependencyGroups();
	}
}