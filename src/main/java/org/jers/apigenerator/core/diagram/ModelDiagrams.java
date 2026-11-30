package org.jers.apigenerator.core.diagram;

import org.jers.apigenerator.core.database.ModelSqlTypes;
import org.jers.apigenerator.core.model.ScalarType;

import java.util.Objects;

/**
 * Los dos diagramas de un modelo.
 *
 * @param er      diagrama entidad‑relación con los tipos del motor, o
 *                {@code null} si no se eligió motor
 * @param classes diagrama de clases con los tipos Java
 */
public record ModelDiagrams(Diagram er, Diagram classes) {

	/** Tipo de los campos de auditoría en los diagramas. */
	public static final ScalarType AUDIT_TYPE = ModelSqlTypes.AUDIT_TYPE;

	/**
	 * Valida que esté el diagrama de clases, que siempre se puede dibujar.
	 *
	 * @throws NullPointerException si falta el diagrama de clases
	 */
	public ModelDiagrams {
		Objects.requireNonNull(classes, "classes es obligatorio");
	}
}