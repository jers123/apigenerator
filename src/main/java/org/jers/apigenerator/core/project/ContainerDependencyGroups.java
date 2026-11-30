package org.jers.apigenerator.core.project;

import org.jers.apigenerator.core.common.Preconditions;

/**
 * Grupos del catálogo que los contenedores agregan solos al proyecto.
 *
 * @param dockerComposeGroupId  grupo de Docker Compose Support, necesario con
 *                              Docker o Podman y una base de desarrollo con servidor
 * @param testcontainersGroupId grupo de Testcontainers, necesario con Docker o
 *                              Podman y una base de pruebas con servidor y módulo
 */
public record ContainerDependencyGroups(String dockerComposeGroupId, String testcontainersGroupId) {

	/**
	 * Valida que ambos ids tengan formato de slug.
	 *
	 * @throws org.jers.apigenerator.core.common.DomainValidationException si alguno no es válido
	 */
	public ContainerDependencyGroups {
		Preconditions.requireSlug(dockerComposeGroupId, "dockerComposeGroupId");
		Preconditions.requireSlug(testcontainersGroupId, "testcontainersGroupId");
	}

	/**
	 * Grupos del catálogo de fábrica.
	 *
	 * @return {@code docker-compose} y {@code testcontainers}
	 */
	public static ContainerDependencyGroups defaults() {
		return new ContainerDependencyGroups("docker-compose", "testcontainers");
	}
}