package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.model.ModelIssue;

import java.util.List;
import java.util.Objects;

/**
 * Revisión de los tipos SQL del modelo en las bases del proyecto.
 *
 * @param errors      errores en la base de desarrollo y en la de pruebas;
 *                    los de pruebas dicen que son de ella
 * @param testChanges tipos SQL que cambian en la base de pruebas porque su
 *                    motor no tiene los de la de desarrollo
 */
public record DatabaseTypesCheck(List<ModelIssue> errors, List<ModelIssue> testChanges) {

	/**
	 * Protege las listas.
	 *
	 * @throws NullPointerException si falta alguna lista o alguno de sus elementos
	 */
	public DatabaseTypesCheck {
		errors = List.copyOf(Objects.requireNonNull(errors, "errors es obligatoria"));
		testChanges = List.copyOf(Objects.requireNonNull(testChanges, "testChanges es obligatoria"));
	}

	/**
	 * Sin errores ni cambios, como un proyecto sin base de datos.
	 *
	 * @return revisión vacía
	 */
	public static DatabaseTypesCheck none() {
		return new DatabaseTypesCheck(List.of(), List.of());
	}
}