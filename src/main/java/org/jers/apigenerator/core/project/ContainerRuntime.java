package org.jers.apigenerator.core.project;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/**
 * Herramienta de contenedores con la que se construye y ejecuta el proyecto generado.
 */
@Getter
@RequiredArgsConstructor
public enum ContainerRuntime {

	/** Sin contenedores: no se generan archivos de imagen ni de compose. */
	NONE("Ninguno", null),

	/** Docker: la imagen se describe en un {@code Dockerfile}. */
	DOCKER("Docker", "Dockerfile"),

	/** Podman: la imagen se describe en un {@code Containerfile}. */
	PODMAN("Podman", "Containerfile");

	/** Nombre legible. */
	private final String label;

	/** Nombre del archivo de la imagen, o {@code null} sin contenedores. */
	private final String imageFileName;

	/**
	 * Indica si el proyecto usa contenedores.
	 *
	 * @return {@code true} para Docker y Podman
	 */
	public boolean enabled() {
		return this != NONE;
	}
}