package org.jers.apigenerator.core.project;

import org.jers.apigenerator.core.common.DomainValidationException;

import java.util.Collections;
import java.util.EnumSet;
import java.util.Set;

/**
 * Forma de escribir las pruebas del proyecto generado: las opciones de
 * estilo que eligió el usuario.
 *
 * <p>Lo que no se elige lo decide el generador según el proyecto: Mockito en
 * los servicios, el slice web o reactivo en los controladores,
 * {@code MockMvcTester} desde Spring Boot 3.4 y AssertJ en las aserciones.</p>
 *
 * @param features opciones elegidas; {@code null} equivale a ninguna
 */
public record TestStyle(Set<TestFeature> features) {

	/** Final de los mensajes de rechazo: dónde se corrige. */
	private static final String HOW_TO_FIX = ": desmárquela en «Estilo de las pruebas»";

	/**
	 * Protege las opciones y las deja en el orden de {@link TestFeature}.
	 *
	 * @throws NullPointerException si alguna opción es {@code null}
	 */
	public TestStyle {
		features = features == null || features.isEmpty()
				? Collections.unmodifiableSet(EnumSet.noneOf(TestFeature.class))
				: Collections.unmodifiableSet(EnumSet.copyOf(features));
	}

	/**
	 * Estilo sin opciones: el de las peticiones que no lo traen y el de los
	 * proyectos sin pruebas.
	 *
	 * @return estilo vacío, válido en cualquier proyecto
	 */
	public static TestStyle none() {
		return new TestStyle(null);
	}

	/**
	 * Indica si se eligió una opción.
	 *
	 * @param feature opción
	 * @return {@code true} si está elegida
	 */
	public boolean uses(final TestFeature feature) {
		return features.contains(feature);
	}

	/**
	 * Verifica que cada opción elegida sirva para el proyecto.
	 *
	 * @param context lo que tiene el proyecto
	 * @throws DomainValidationException con la primera, en el orden de
	 *                                   {@link TestFeature}, que no sirve y el motivo
	 */
	public void requireFits(final TestStyleContext context) {
		for (TestFeature feature : features) {
			if (!context.meets(feature.getRequirement())) {
				throw new DomainValidationException("«" + feature.getLabel() + "» " + reasonOf(feature.getRequirement())
						+ HOW_TO_FIX);
			}
		}
	}

	/**
	 * Motivo de rechazo de una necesidad que no se cumple.
	 *
	 * @param requirement lo que pide la opción
	 * @return texto que explica qué falta
	 */
	private static String reasonOf(final TestFeature.Requirement requirement) {
		return switch (requirement) {
			case NONE -> "no se puede usar en este proyecto";
			case ENTITIES -> "necesita al menos una entidad en el paso Modelo";
			case VALIDATIONS -> "necesita atributos obligatorios o con restricciones, o relaciones obligatorias, "
					+ "en el paso Modelo";
			case INTEGRATION_TESTS -> "se usa en las pruebas de integración, que necesitan una base de datos de "
					+ "desarrollo y al menos una entidad";
			case DATES -> "necesita atributos de fecha u hora, o campos de auditoría, en el paso Modelo";
		};
	}
}