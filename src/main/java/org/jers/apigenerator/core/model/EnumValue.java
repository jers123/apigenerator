package org.jers.apigenerator.core.model;

import java.util.Locale;

/**
 * Valor de un enum del modelo.
 *
 * @param id    id interno estable; no cambia al renombrar ni al reordenar
 * @param name  constante en mayúsculas con guion bajo, por ejemplo
 *              {@code PENDIENTE_PAGO}
 * @param label texto legible, por ejemplo {@code Pendiente de pago}, o
 *              {@code null} para derivarlo de la constante
 */
public record EnumValue(String id, String name, String label) {

	/**
	 * Normaliza los textos.
	 *
	 * @throws org.jers.apigenerator.core.common.DomainValidationException si falta el id interno
	 */
	public EnumValue {
		id = ModelText.internalId(id, "El valor '" + name + "'");
		name = ModelText.required(name);
		label = ModelText.optional(label);
	}

	/**
	 * Texto legible que tendrá el valor.
	 *
	 * @return el escrito o, si no hay, la constante en minúsculas con la
	 *         primera letra en mayúscula y espacios en lugar de guiones
	 *         bajos; por ejemplo {@code PENDIENTE_PAGO} da
	 *         {@code Pendiente pago}
	 */
	public String effectiveLabel() {
		if (label != null) {
			return label;
		}
		String words = name.toLowerCase(Locale.ROOT).replace('_', ' ').strip().replaceAll(" +", " ");
		return words.isEmpty() ? "" : Character.toUpperCase(words.charAt(0)) + words.substring(1);
	}
}