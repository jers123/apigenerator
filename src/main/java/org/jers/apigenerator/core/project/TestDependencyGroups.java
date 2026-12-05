package org.jers.apigenerator.core.project;

import org.jers.apigenerator.core.common.Preconditions;

import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Grupos del catálogo que el estilo de las pruebas agrega solo al proyecto.
 *
 * @param suiteGroupId    grupo de JUnit Platform Suite, necesario con la opción
 *                        {@link TestFeature#SUITE}
 * @param coverageGroupId grupo de JaCoCo, necesario con la opción
 *                        {@link TestFeature#COVERAGE}
 */
public record TestDependencyGroups(String suiteGroupId, String coverageGroupId) {

	/**
	 * Valida que ambos ids tengan formato de slug.
	 *
	 * @throws org.jers.apigenerator.core.common.DomainValidationException si alguno no es válido
	 */
	public TestDependencyGroups {
		Preconditions.requireSlug(suiteGroupId, "suiteGroupId");
		Preconditions.requireSlug(coverageGroupId, "coverageGroupId");
	}

	/**
	 * Grupos del catálogo de fábrica.
	 *
	 * @return {@code junit-platform-suite} y {@code jacoco}
	 */
	public static TestDependencyGroups defaults() {
		return new TestDependencyGroups("junit-platform-suite", "jacoco");
	}

	/**
	 * Grupos que necesita un estilo de pruebas.
	 *
	 * @param style estilo elegido
	 * @return ids en orden: suite y cobertura, solo los que aplican
	 */
	public Set<String> requiredBy(final TestStyle style) {
		Set<String> ids = new LinkedHashSet<>();
		if (style.uses(TestFeature.SUITE)) {
			ids.add(suiteGroupId);
		}
		if (style.uses(TestFeature.COVERAGE)) {
			ids.add(coverageGroupId);
		}
		return Collections.unmodifiableSet(ids);
	}
}