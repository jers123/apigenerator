package org.jers.apigenerator.core.project;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/**
 * Cómo se escriben las clases de datos del proyecto generado: DTO de entrada
 * y salida, DTO de error, resultados paginados, comandos y consultas, y
 * value objects. Las entidades JPA nunca son records, porque JPA necesita un
 * constructor vacío y campos que se puedan modificar.
 */
@Getter
@RequiredArgsConstructor
public enum DataClassStyle {

	/** {@code record}: el compilador genera constructor, accesores, equals, hashCode y toString. */
	RECORD("record"),

	/**
	 * Clase: con Lombok si el proyecto generado tiene esa dependencia; si no,
	 * con constructor, getters, equals, hashCode y toString escritos.
	 */
	CLASS("Clase");

	/** Nombre legible. */
	private final String label;
}