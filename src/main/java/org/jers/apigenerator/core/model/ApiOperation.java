package org.jers.apigenerator.core.model;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.util.Collections;
import java.util.EnumSet;
import java.util.Set;

/**
 * Operación REST que puede exponer una entidad, con su método HTTP, el final
 * de su ruta y el código de respuesta si sale bien.
 */
@Getter
@RequiredArgsConstructor
public enum ApiOperation {

	/** Lista los registros: {@code GET /recurso}. */
	LIST("GET", "", Codes.OK, "Listar"),

	/** Obtiene un registro por su id: {@code GET /recurso/{id}}. */
	GET("GET", "/{id}", Codes.OK, "Obtener por id"),

	/** Crea un registro: {@code POST /recurso}. */
	CREATE("POST", "", Codes.CREATED, "Crear"),

	/** Reemplaza un registro completo: {@code PUT /recurso/{id}}. */
	REPLACE("PUT", "/{id}", Codes.OK, "Reemplazar"),

	/** Cambia solo los campos enviados: {@code PATCH /recurso/{id}}. */
	UPDATE("PATCH", "/{id}", Codes.OK, "Actualizar en parte"),

	/** Borra un registro: {@code DELETE /recurso/{id}}. */
	DELETE("DELETE", "/{id}", Codes.NO_CONTENT, "Borrar");

	/** Método HTTP. */
	private final String httpMethod;

	/** Lo que se agrega a la ruta del recurso: vacío o {@code /{id}}. */
	private final String pathSuffix;

	/** Código HTTP de la respuesta si sale bien. */
	private final int successStatus;

	/** Nombre legible. */
	private final String label;

	/**
	 * Operaciones de una entidad nueva.
	 *
	 * @return todas menos {@link #UPDATE}; el conjunto no se puede cambiar
	 */
	public static Set<ApiOperation> defaults() {
		return Collections.unmodifiableSet(EnumSet.complementOf(EnumSet.of(UPDATE)));
	}

	/**
	 * Indica si la operación actúa sobre un registro.
	 *
	 * @return {@code true} si su ruta lleva el id
	 */
	public boolean targetsOne() {
		return !pathSuffix.isEmpty();
	}

	/**
	 * Códigos HTTP; en una clase aparte para poder usarlos en las constantes del enum.
	 */
	private static final class Codes {

		/** Correcto. */
		static final int OK = 200;

		/** Creado. */
		static final int CREATED = 201;

		/** Correcto, sin cuerpo. */
		static final int NO_CONTENT = 204;

		/** Constructor privado: solo constantes. */
		private Codes() {
		}
	}
}