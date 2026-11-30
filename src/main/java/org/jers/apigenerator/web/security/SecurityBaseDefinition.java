package org.jers.apigenerator.web.security;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.web.catalog.DependencyDefinition;

import java.util.List;

/**
 * Dependencias base de seguridad, que entran con cualquier método. Es el
 * cuerpo de {@code PUT /api/v1/security/base} y la respuesta de su {@code GET}.
 *
 * @param dependencies artefactos en orden
 */
public record SecurityBaseDefinition(@NotNull List<@NotNull @Valid DependencyDefinition> dependencies) {

	/**
	 * Convierte las dependencias base del núcleo.
	 *
	 * @param base dependencias base del catálogo
	 * @return representación para la API
	 */
	public static SecurityBaseDefinition from(final List<Dependency> base) {
		return new SecurityBaseDefinition(base.stream().map(DependencyDefinition::from).toList());
	}

	/**
	 * Convierte la definición en dependencias del núcleo, que aplican sus propias reglas.
	 *
	 * @return dependencias validadas
	 * @throws org.jers.apigenerator.core.common.DomainValidationException si
	 *         alguna no cumple las reglas de las dependencias
	 */
	public List<Dependency> toDomain() {
		return dependencies.stream().map(DependencyDefinition::toDomain).toList();
	}
}