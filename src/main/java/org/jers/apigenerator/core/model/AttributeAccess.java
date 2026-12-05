package org.jers.apigenerator.core.model;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/**
 * Cómo aparece un atributo en la API: si se recibe en las peticiones y si
 * sale en las respuestas.
 */
@Getter
@RequiredArgsConstructor
public enum AttributeAccess {

	/** Se recibe y sale. */
	READ_WRITE(true, true),

	/** Solo sale en las respuestas; por ejemplo un código que calcula el sistema. */
	READ_ONLY(false, true),

	/** Solo se recibe; por ejemplo una contraseña. */
	WRITE_ONLY(true, false);

	/** Si va en el DTO de las peticiones. */
	private final boolean inRequest;

	/** Si va en el DTO de las respuestas. */
	private final boolean inResponse;
}