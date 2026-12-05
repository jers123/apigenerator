package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ErrorHandlerKindTest {

	@Test
	void eachCaseHasItsStatusAndMessage() {
		assertThat(ErrorHandlerKind.NOT_FOUND.getDefaultStatus()).isEqualTo(404);
		assertThat(ErrorHandlerKind.NOT_FOUND.getDefaultMessage()).isEqualTo("No existe {entidad} con id {id}");
		assertThat(ErrorHandlerKind.ROUTE_NOT_FOUND.getDefaultStatus()).isEqualTo(404);
		assertThat(ErrorHandlerKind.VALIDATION.getDefaultStatus()).isEqualTo(400);
		assertThat(ErrorHandlerKind.MALFORMED_JSON.getDefaultStatus()).isEqualTo(400);
		assertThat(ErrorHandlerKind.METHOD_NOT_ALLOWED.getDefaultStatus()).isEqualTo(405);
		assertThat(ErrorHandlerKind.UNSUPPORTED_MEDIA_TYPE.getDefaultStatus()).isEqualTo(415);
		assertThat(ErrorHandlerKind.CONFLICT.getDefaultStatus()).isEqualTo(409);
		assertThat(ErrorHandlerKind.UNEXPECTED.getDefaultStatus()).isEqualTo(500);
	}

	@Test
	void onlyValidationAndUnexpectedCannotBeTurnedOff() {
		for (ErrorHandlerKind kind : ErrorHandlerKind.values()) {
			boolean fixed = kind == ErrorHandlerKind.VALIDATION || kind == ErrorHandlerKind.UNEXPECTED;
			assertThat(kind.isOptional()).as(kind.name()).isEqualTo(!fixed);
		}
	}

	@Test
	void eachCaseAcceptsItsPlaceholders() {
		assertThat(ErrorHandlerKind.NOT_FOUND.getPlaceholders()).containsExactly("entidad", "id");
		assertThat(ErrorHandlerKind.ROUTE_NOT_FOUND.getPlaceholders()).containsExactly("ruta");
		assertThat(ErrorHandlerKind.METHOD_NOT_ALLOWED.getPlaceholders()).containsExactly("metodo", "ruta");
		assertThat(ErrorHandlerKind.CONFLICT.getPlaceholders()).isEmpty();
		assertThat(ErrorHandlerKind.CUSTOM.getPlaceholders()).isEmpty();
	}

	@Test
	void onlyTheCustomCaseIsNotBuiltIn() {
		assertThat(ErrorHandlerKind.CUSTOM.builtIn()).isFalse();
		assertThat(ErrorHandlerKind.CONFLICT.builtIn()).isTrue();
		assertThat(ErrorHandlerKind.CUSTOM.getLabel()).isEqualTo("Excepción propia");
	}
}