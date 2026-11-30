package org.jers.apigenerator.web.security;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.jers.apigenerator.application.security.SecurityMechanismService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * API REST de las dependencias base de seguridad: Spring Security y lo que
 * entra con cualquier método elegido.
 */
@RestController
@RequestMapping("/api/v1/security/base")
@RequiredArgsConstructor
@Tag(name = "Seguridad", description = "Métodos de seguridad del proyecto generado")
public class SecurityBaseController {

	/** Casos de uso del catálogo de seguridad. */
	private final SecurityMechanismService service;

	/**
	 * Devuelve las dependencias base.
	 *
	 * @return dependencias en orden
	 */
	@GetMapping
	@Operation(summary = "Obtiene las dependencias base de seguridad")
	public SecurityBaseDefinition find() {
		return SecurityBaseDefinition.from(service.base());
	}

	/**
	 * Reemplaza las dependencias base; los métodos no cambian.
	 *
	 * @param request nuevas dependencias base
	 * @return las dependencias guardadas
	 */
	@PutMapping
	@Operation(summary = "Reemplaza las dependencias base de seguridad")
	public SecurityBaseDefinition update(@Valid @RequestBody final SecurityBaseDefinition request) {
		return SecurityBaseDefinition.from(service.updateBase(request.toDomain()));
	}
}