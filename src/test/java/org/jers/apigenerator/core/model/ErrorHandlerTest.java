package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatNullPointerException;

class ErrorHandlerTest {

	@Test
	void aFactoryCaseAlwaysUsesItsStatusAndABlankMessageUsesTheFactoryOne() {
		ErrorHandler handler = new ErrorHandler("h-1", ErrorHandlerKind.NOT_FOUND, null, 418, "  ", "OtraException");

		assertThat(handler.status()).isEqualTo(404);
		assertThat(handler.message()).isEqualTo("No existe {entidad} con id {id}");
		assertThat(handler.enabled()).isTrue();
		assertThat(handler.exceptionClass()).isNull();
	}

	@Test
	void validationAndUnexpectedStayOnButTheOthersCanBeTurnedOff() {
		assertThat(new ErrorHandler("h-1", ErrorHandlerKind.VALIDATION, false, null, null, null).enabled()).isTrue();
		assertThat(new ErrorHandler("h-2", ErrorHandlerKind.UNEXPECTED, false, null, null, null).enabled()).isTrue();
		assertThat(new ErrorHandler("h-3", ErrorHandlerKind.CONFLICT, false, null, null, null).enabled()).isFalse();
	}

	@Test
	void aCustomCaseKeepsItsStatusMessageAndException() {
		ErrorHandler handler = new ErrorHandler("h-1", ErrorHandlerKind.CUSTOM, true, 422, " Saldo insuficiente ",
				" SaldoInsuficienteException ");

		assertThat(handler.status()).isEqualTo(422);
		assertThat(handler.message()).isEqualTo("Saldo insuficiente");
		assertThat(handler.exceptionClass()).isEqualTo("SaldoInsuficienteException");
	}

	@Test
	void aCustomCaseWithoutStatusKeepsItEmptyForTheValidator() {
		assertThat(new ErrorHandler("h-1", ErrorHandlerKind.CUSTOM, null, null, null, null).status()).isNull();
	}

	@Test
	void aFactoryCaseIsOnWithItsMessage() {
		assertThat(ErrorHandler.builtIn("eh-conflict", ErrorHandlerKind.CONFLICT)).isEqualTo(new ErrorHandler(
				"eh-conflict", ErrorHandlerKind.CONFLICT, true, 409, "Ya existe un registro con ese valor", null));
	}

	@Test
	void itNeedsAnInternalIdAndAKind() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new ErrorHandler("", ErrorHandlerKind.CONFLICT, null, null, null, null))
				.withMessageContaining("Valor único repetido");
		assertThatNullPointerException()
				.isThrownBy(() -> new ErrorHandler("h-1", null, null, null, null, null))
				.withMessageContaining("kind");
	}
}