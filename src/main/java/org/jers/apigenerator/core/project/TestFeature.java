package org.jers.apigenerator.core.project;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/**
 * Opción de estilo que el usuario puede elegir para las pruebas generadas.
 *
 * <p>Ninguna cambia lo que se prueba, solo cómo se escribe y organiza. Lo que
 * el proyecto exige no se elige: Mockito en los servicios, el slice web o
 * reactivo en los controladores, {@code @WithMockUser} con seguridad y
 * Testcontainers con contenedores. Cada opción declara lo que necesita del
 * modelo o de la base de datos para tener sentido.</p>
 */
@Getter
@RequiredArgsConstructor
public enum TestFeature {

	/** {@code @DisplayName} con texto en español en clases y métodos. */
	DISPLAY_NAME("@DisplayName en clases y métodos", true, Requirement.NONE),

	/** {@code @Nested} para agrupar las pruebas por escenario, como {@code describe}. */
	NESTED("@Nested para agrupar por escenario", true, Requirement.ENTITIES),

	/** {@code @TestMethodOrder} y {@code @Order} para recorrer el CRUD en orden en las de integración. */
	ORDERED_INTEGRATION("@TestMethodOrder y @Order en las pruebas de integración", false,
			Requirement.INTEGRATION_TESTS),

	/** {@code @ParameterizedTest} para los atributos obligatorios y sus restricciones. */
	PARAMETERIZED("@ParameterizedTest para obligatorios y restricciones", true, Requirement.VALIDATIONS),

	/** {@code @Captor} para verificar lo que el servicio envía a {@code save(...)}. */
	ARGUMENT_CAPTOR("@Captor para verificar lo que se guarda", true, Requirement.ENTITIES),

	/** {@code @Tag} para ejecutar por separado las unitarias y las de integración. */
	TAGS("@Tag para separar unitarias e integración", false, Requirement.NONE),

	/** {@code @DefaultTimeZone} y {@code @DefaultLocale} en las pruebas con fechas. */
	DEFAULT_TIME_ZONE("@DefaultTimeZone y @DefaultLocale en pruebas con fechas", false, Requirement.DATES),

	/** Suite con {@code @Suite} y {@code @SelectPackages}; agrega JUnit Platform Suite. */
	SUITE("Suite con @Suite y @SelectPackages", false, Requirement.NONE),

	/** Informe de cobertura con JaCoCo; agrega su plugin. */
	COVERAGE("Cobertura con JaCoCo", false, Requirement.NONE);

	/** Nombre legible. */
	private final String label;

	/** Si se marca por defecto al activar las pruebas, cuando aplica. */
	private final boolean recommended;

	/** Lo que necesita del proyecto para tener sentido. */
	private final Requirement requirement;

	/**
	 * Lo que una opción necesita del modelo o de la base de datos.
	 */
	public enum Requirement {

		/** Sirve en cualquier proyecto con pruebas. */
		NONE,

		/** Al menos una entidad en el modelo. */
		ENTITIES,

		/** Atributos obligatorios o con restricciones, o relaciones obligatorias. */
		VALIDATIONS,

		/** Pruebas de integración: base de desarrollo y al menos una entidad. */
		INTEGRATION_TESTS,

		/** Atributos de fecha u hora, o campos de auditoría. */
		DATES
	}
}