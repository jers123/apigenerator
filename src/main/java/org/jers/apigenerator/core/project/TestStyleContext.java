package org.jers.apigenerator.core.project;

import org.jers.apigenerator.core.model.Attribute;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.ScalarType;

import java.util.stream.Stream;

/**
 * Lo que tiene el proyecto que deciden las opciones del estilo de las pruebas.
 *
 * @param entities         si el modelo tiene al menos una entidad
 * @param validations      si hay atributos obligatorios o con restricciones, o
 *                         relaciones obligatorias, en un modelo con entidades
 * @param integrationTests si se generan pruebas de integración: hay base de
 *                         desarrollo y entidades
 * @param dates            si hay atributos de fecha u hora, o campos de
 *                         auditoría, en un modelo con entidades
 */
public record TestStyleContext(boolean entities, boolean validations, boolean integrationTests, boolean dates) {

	/**
	 * Calcula el contexto de un proyecto.
	 *
	 * @param model    modelo de dominio
	 * @param database si el proyecto tiene base de desarrollo
	 * @return lo que tiene el proyecto
	 */
	public static TestStyleContext of(final DomainModel model, final boolean database) {
		boolean entities = !model.entities().isEmpty();
		return new TestStyleContext(entities, entities && hasValidations(model), entities && database,
				entities && hasDates(model));
	}

	/**
	 * Indica si el proyecto cumple lo que pide una opción.
	 *
	 * @param requirement lo que pide la opción
	 * @return {@code true} si lo cumple
	 */
	public boolean meets(final TestFeature.Requirement requirement) {
		return switch (requirement) {
			case NONE -> true;
			case ENTITIES -> entities;
			case VALIDATIONS -> validations;
			case INTEGRATION_TESTS -> integrationTests;
			case DATES -> dates;
		};
	}

	/**
	 * Atributos del modelo: los de las superclases y los de las entidades.
	 *
	 * @param model modelo
	 * @return todos los atributos
	 */
	private static Stream<Attribute> attributes(final DomainModel model) {
		return Stream.concat(
				model.superclasses().stream().flatMap(superclass -> superclass.attributes().stream()),
				model.entities().stream().flatMap(entity -> entity.attributes().stream()));
	}

	/**
	 * Indica si el modelo tiene algo que validar.
	 *
	 * @param model modelo
	 * @return {@code true} si algún atributo es obligatorio o tiene
	 *         restricciones, o alguna relación es obligatoria
	 */
	private static boolean hasValidations(final DomainModel model) {
		boolean attributes = attributes(model)
				.anyMatch(attribute -> attribute.required() || attribute.constraints().hasAny());
		boolean relations = model.entities().stream()
				.flatMap(entity -> entity.relations().stream())
				.anyMatch(relation -> relation.required());
		return attributes || relations;
	}

	/**
	 * Indica si el modelo guarda fechas u horas.
	 *
	 * @param model modelo
	 * @return {@code true} con campos de auditoría o algún atributo de fecha u hora
	 */
	private static boolean hasDates(final DomainModel model) {
		return model.audit().any() || attributes(model).anyMatch(TestStyleContext::isDateOrTime);
	}

	/**
	 * Indica si un atributo es de fecha u hora.
	 *
	 * @param attribute atributo
	 * @return {@code true} si su tipo simple es de la familia temporal o de horas
	 */
	private static boolean isDateOrTime(final Attribute attribute) {
		ScalarType scalar = attribute.type().scalar();
		return scalar != null
				&& (scalar.getFamily() == ScalarType.Family.TEMPORAL || scalar.getFamily() == ScalarType.Family.TIME);
	}
}