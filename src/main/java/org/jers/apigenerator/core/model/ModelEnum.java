package org.jers.apigenerator.core.model;

import java.util.List;

/**
 * Enum del modelo. Los atributos lo usan como tipo, y en la base se guarda
 * con el nombre de la constante ({@code @Enumerated(EnumType.STRING)}).
 *
 * @param id     id interno estable; no cambia al renombrar
 * @param name   nombre en PascalCase, por ejemplo {@code EstadoPedido}
 * @param values valores, en el orden en que se declaran
 */
public record ModelEnum(String id, String name, List<EnumValue> values) {

	/**
	 * Normaliza los textos y protege la lista.
	 *
	 * @throws org.jers.apigenerator.core.common.DomainValidationException si falta el id interno
	 * @throws NullPointerException si algún valor es {@code null}
	 */
	public ModelEnum {
		id = ModelText.internalId(id, "El enum '" + name + "'");
		name = ModelText.required(name);
		values = values == null ? List.of() : List.copyOf(values);
	}

	/**
	 * Largo de la constante más larga; es la longitud de la columna que
	 * guarda el enum.
	 *
	 * @return cantidad de caracteres, o 0 si no tiene valores
	 */
	public int longestValueLength() {
		return values.stream().mapToInt(value -> value.name().length()).max().orElse(0);
	}
}