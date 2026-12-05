package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ErrorResponseTest {

	@Test
	void theFactoryDtoHasItsNameSixFieldsAndEightCasesOn() {
		ErrorResponse response = ErrorResponse.defaults();

		assertThat(response.className()).isEqualTo("ErrorResponse");
		assertThat(response.detailFieldName()).isEqualTo("field");
		assertThat(response.detailMessageName()).isEqualTo("message");
		assertThat(response.fields()).extracting(ErrorField::name)
				.containsExactly("timestamp", "status", "error", "message", "path", "details");
		assertThat(response.fields()).extracting(ErrorField::id).first().isEqualTo("ef-timestamp");
		assertThat(response.handlers()).extracting(ErrorHandler::kind).containsExactly(
				ErrorHandlerKind.NOT_FOUND, ErrorHandlerKind.ROUTE_NOT_FOUND, ErrorHandlerKind.VALIDATION,
				ErrorHandlerKind.MALFORMED_JSON, ErrorHandlerKind.METHOD_NOT_ALLOWED,
				ErrorHandlerKind.UNSUPPORTED_MEDIA_TYPE, ErrorHandlerKind.CONFLICT, ErrorHandlerKind.UNEXPECTED);
		assertThat(response.handlers()).extracting(ErrorHandler::id).first().isEqualTo("eh-not-found");
		assertThat(response.handlers()).allMatch(ErrorHandler::enabled);
		assertThat(response.format()).isEqualTo(ErrorFormat.CUSTOM_DTO);
		assertThat(response).isEqualTo(ErrorResponse.defaults());
	}

	@Test
	void blankNamesMeanTheDefaultsButAnEmptyFieldListIsKept() {
		ErrorResponse response = new ErrorResponse(" ", "", null, List.of(), null);

		assertThat(response.className()).isEqualTo("ErrorResponse");
		assertThat(response.detailFieldName()).isEqualTo("field");
		assertThat(response.fields()).isEmpty();
	}

	@Test
	void writtenNamesAreStripped() {
		ErrorResponse response = new ErrorResponse(" ApiError ", " campo ", " mensaje ", null, null);

		assertThat(response.className()).isEqualTo("ApiError");
		assertThat(response.detailFieldName()).isEqualTo("campo");
		assertThat(response.detailMessageName()).isEqualTo("mensaje");
	}

	@Test
	void withoutAFormatItIsACustomDtoAndAChosenFormatIsKept() {
		assertThat(new ErrorResponse(null, null, null, null, null, null).format())
				.isEqualTo(ErrorFormat.CUSTOM_DTO);
		assertThat(new ErrorResponse(null, null, null, null, null, ErrorFormat.PROBLEM_DETAIL).format())
				.isEqualTo(ErrorFormat.PROBLEM_DETAIL);
	}

	@Test
	void missingFactoryCasesAreAddedAfterTheGivenOnes() {
		ErrorHandler custom = new ErrorHandler("h-1", ErrorHandlerKind.CUSTOM, true, 422, "Saldo insuficiente",
				"SaldoInsuficienteException");
		ErrorHandler conflict = new ErrorHandler("h-2", ErrorHandlerKind.CONFLICT, false, null, "Repetido", null);

		ErrorResponse response = new ErrorResponse(null, null, null, null, List.of(custom, conflict));

		assertThat(response.handlers()).extracting(ErrorHandler::kind).containsExactly(
				ErrorHandlerKind.CUSTOM, ErrorHandlerKind.CONFLICT, ErrorHandlerKind.NOT_FOUND,
				ErrorHandlerKind.ROUTE_NOT_FOUND, ErrorHandlerKind.VALIDATION, ErrorHandlerKind.MALFORMED_JSON,
				ErrorHandlerKind.METHOD_NOT_ALLOWED, ErrorHandlerKind.UNSUPPORTED_MEDIA_TYPE,
				ErrorHandlerKind.UNEXPECTED);
		assertThat(response.handlers().get(1).enabled()).isFalse();
	}

	@Test
	void fieldsAreFoundByKind() {
		ErrorResponse response = ErrorResponse.defaults();

		assertThat(response.findField(ErrorFieldKind.MESSAGE)).map(ErrorField::name).contains("message");
		assertThat(response.findField(ErrorFieldKind.CUSTOM)).isEmpty();
	}

	@Test
	void theFactoryIdsComeFromTheKind() {
		assertThat(ErrorResponse.builtInFieldId(ErrorFieldKind.DETAILS)).isEqualTo("ef-details");
		assertThat(ErrorResponse.builtInHandlerId(ErrorHandlerKind.METHOD_NOT_ALLOWED))
				.isEqualTo("eh-method-not-allowed");
	}

	@Test
	void listsCannotBeChangedFromOutside() {
		ErrorResponse response = ErrorResponse.defaults();

		assertThatThrownBy(() -> response.fields().clear()).isInstanceOf(UnsupportedOperationException.class);
		assertThatThrownBy(() -> response.handlers().clear()).isInstanceOf(UnsupportedOperationException.class);
	}
}