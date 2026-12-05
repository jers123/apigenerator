package org.jers.apigenerator.infrastructure.version;

import org.jers.apigenerator.core.version.ArtifactCoordinates;
import org.jers.apigenerator.core.version.ArtifactVersions;
import org.jers.apigenerator.core.version.VersionProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

/**
 * Proveedor de versiones que usa la aplicación: envía cada consulta a la
 * fuente que corresponde.
 *
 * <p>La distribución de Gradle
 * ({@link ArtifactCoordinates#GRADLE_DISTRIBUTION}) se consulta en
 * services.gradle.org; todo lo demás, incluidos los plugins de Gradle, que
 * también están en Maven Central, se consulta en el repositorio Maven.</p>
 */
@Primary
@Component
public class RoutingVersionProvider implements VersionProvider {

	/** Fuente de las versiones de la distribución de Gradle. */
	private final VersionProvider gradleDistribution;

	/** Fuente de las versiones de los artefactos Maven. */
	private final VersionProvider mavenRepository;

	/**
	 * Crea el enrutador.
	 *
	 * @param gradleDistribution proveedor de la distribución de Gradle
	 * @param mavenRepository    proveedor del repositorio Maven
	 */
	public RoutingVersionProvider(
			@Qualifier("gradleDistributionVersionProvider") final VersionProvider gradleDistribution,
			@Qualifier("mavenCentralVersionProvider") final VersionProvider mavenRepository) {
		this.gradleDistribution = gradleDistribution;
		this.mavenRepository = mavenRepository;
	}

	/**
	 * Consulta las versiones en la fuente del artefacto.
	 *
	 * @param coordinates artefacto a consultar
	 * @return lo que responda la fuente
	 */
	@Override
	public ArtifactVersions versions(final ArtifactCoordinates coordinates) {
		VersionProvider source = ArtifactCoordinates.GRADLE_DISTRIBUTION.equals(coordinates)
				? gradleDistribution
				: mavenRepository;
		return source.versions(coordinates);
	}
}