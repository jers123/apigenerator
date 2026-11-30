package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.ModelIssue;

import java.util.List;
import java.util.Objects;

/**
 * Modelo ajustado a los tipos SQL de un motor, con lo que se cambió.
 *
 * @param model   modelo ajustado
 * @param changes un aviso por cada tipo SQL que se cambió, en orden: id,
 *                superclases y entidades
 */
public record SqlTypeFit(DomainModel model, List<ModelIssue> changes) {

	/**
	 * Valida el resultado y protege la lista.
	 *
	 * @throws NullPointerException si falta el modelo, la lista o algún cambio
	 */
	public SqlTypeFit {
		Objects.requireNonNull(model, "model es obligatorio");
		changes = List.copyOf(Objects.requireNonNull(changes, "changes es obligatoria"));
	}
}