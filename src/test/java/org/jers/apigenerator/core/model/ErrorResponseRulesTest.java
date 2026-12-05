package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

class ErrorResponseRulesTest {

	private static final ErrorField MESSAGE = ErrorField.builtIn("ef-message", ErrorFieldKind.MESSAGE);

	private static final ErrorField DETAILS = ErrorField.builtIn("ef-details", ErrorFieldKind.DETAILS);

	private static List<ModelIssue> check(final ErrorResponse response, final Entity... entities) {
		return ErrorResponseRules.check(new DomainModel(null, null, List.of(), List.of(entities), List.of(),
				response));
	}

	private static ErrorResponse withFields(final ErrorField... fields) {
		List<ErrorField> all = new ArrayList<>(List.of(MESSAGE, DETAILS));
		all.addAll(List.of(fields));
		return new ErrorResponse(null, null, null, all, null);
	}

	private static ErrorResponse withHandlers(final ErrorHandler... handlers) {
		return new ErrorResponse(null, null, null, List.of(MESSAGE, DETAILS), List.of(handlers));
	}

	private static ErrorField custom(final String id, final String name, final ScalarType type, final String value) {
		return new ErrorField(id, name, ErrorFieldKind.CUSTOM, type, value);
	}

	private static ErrorHandler exception(final String id, final String name, final Integer status) {
		return new ErrorHandler(id, ErrorHandlerKind.CUSTOM, true, status, "Falló", name);
	}

	@Test
	void theFactoryErrorResponseHasNoIssues() {
		assertThat(check(ErrorResponse.defaults())).isEmpty();
	}

	@Test
	void theClassNameMustBePascalCaseAndDifferentFromTheModelClasses() {
		Entity entity = new Entity("e-1", "ApiError", null, null, null, List.of(), List.of());

		assertThat(check(new ErrorResponse("apiError", null, null, null, null)))
				.extracting(ModelIssue::elementId, ModelIssue::message)
				.containsExactly(tuple("error-response", "«apiError» debe estar en PascalCase sin tildes ni "
						+ "espacios, por ejemplo ApiError"));
		assertThat(check(new ErrorResponse("APIERROR", null, null, null, null), entity))
				.extracting(ModelIssue::message)
				.containsExactly("La clase del DTO de error se llama «APIERROR», igual que la entidad ApiError");
	}

	@Test
	void itNeedsAtLeastOneFieldAndWarnsWithoutMessageOrDetails() {
		assertThat(check(new ErrorResponse(null, null, null, List.of(), null)))
				.extracting(ModelIssue::severity, ModelIssue::message)
				.containsExactly(
						tuple(IssueSeverity.ERROR, "Debe tener al menos un campo"),
						tuple(IssueSeverity.WARNING, "Sin campo de detalles no se sabrá qué atributo falló en una "
								+ "validación"),
						tuple(IssueSeverity.WARNING, "Sin campo de mensaje, los mensajes de los casos no llegan "
								+ "al cliente"));
	}

	@Test
	void fieldNamesMustBeValidCamelCaseAndNotRepeat() {
		List<ModelIssue> issues = check(withFields(
				custom("f-1", "", null, null),
				custom("f-2", "Codigo", null, null),
				custom("f-3", "class", null, null),
				custom("f-4", "message", null, null)));

		assertThat(issues).extracting(ModelIssue::elementId, ModelIssue::message).containsExactly(
				tuple("f-1", "El nombre es obligatorio"),
				tuple("f-2", "«Codigo» debe estar en camelCase sin tildes ni espacios, por ejemplo timestamp"),
				tuple("f-3", "«class» es una palabra reservada de Java"),
				tuple("f-4", "«message» se repite en el DTO de error"));
	}

	@Test
	void aFactoryFieldCannotRepeatNorTakeATypeItDoesNotAccept() {
		List<ModelIssue> issues = check(withFields(
				new ErrorField("f-1", "otroMensaje", ErrorFieldKind.MESSAGE, null, null),
				new ErrorField("f-2", "fecha", ErrorFieldKind.TIMESTAMP, ScalarType.LOCAL_DATE, null)));

		assertThat(issues).extracting(ModelIssue::elementId, ModelIssue::message).containsExactly(
				tuple("f-1", "Solo puede haber un campo de la clase «message»"),
				tuple("f-2", "El tipo LocalDate no aplica a este campo: use LocalDateTime o OffsetDateTime o "
						+ "ZonedDateTime o Instant"));
	}

	@Test
	void aFixedValueMustFitItsType() {
		List<ModelIssue> issues = check(withFields(
				custom("f-1", "numero", ScalarType.INTEGER, "abc"),
				custom("f-2", "activo", ScalarType.BOOLEAN, "si"),
				custom("f-3", "momento", ScalarType.INSTANT, "2026-01-15T10:30:00Z"),
				custom("f-4", "monto", ScalarType.BIG_DECIMAL, "10.50"),
				custom("f-5", "texto", ScalarType.STRING, "cualquier cosa")));

		assertThat(issues).extracting(ModelIssue::elementId, ModelIssue::message).containsExactly(
				tuple("f-1", "El valor fijo «abc» no sirve para Integer"),
				tuple("f-2", "El valor fijo «si» no sirve para Boolean"));
	}

	@Test
	void theDetailNamesMustBeValidAndDifferent() {
		assertThat(check(new ErrorResponse(null, "Campo", null, List.of(MESSAGE, DETAILS), null)))
				.extracting(ModelIssue::location, ModelIssue::message)
				.containsExactly(tuple("Errores › details", "«Campo» debe estar en camelCase sin tildes ni "
						+ "espacios, por ejemplo timestamp"));
		assertThat(check(new ErrorResponse(null, "dato", "dato", List.of(MESSAGE, DETAILS), null)))
				.extracting(ModelIssue::message)
				.containsExactly("Los dos campos de cada detalle se llaman igual («dato»)");
	}

	@Test
	void aFactoryCaseCannotRepeat() {
		assertThat(check(withHandlers(
				ErrorHandler.builtIn("h-1", ErrorHandlerKind.CONFLICT),
				ErrorHandler.builtIn("h-2", ErrorHandlerKind.CONFLICT))))
				.extracting(ModelIssue::elementId, ModelIssue::message)
				.containsExactly(tuple("h-2", "El caso «Valor único repetido» está repetido"));
	}

	@Test
	void aCustomExceptionNeedsAValidUniqueNameAndAnErrorStatus() {
		List<ModelIssue> issues = check(withHandlers(
				exception("h-1", null, 400),
				exception("h-2", "SaldoInsuficiente", 422),
				exception("h-3", "SaldoInsuficienteException", 399),
				exception("h-4", "SaldoInsuficienteException", 600),
				exception("h-5", "LimiteException", null)));

		assertThat(issues).extracting(ModelIssue::elementId, ModelIssue::message).containsExactly(
				tuple("h-1", "Falta el nombre de la excepción"),
				tuple("h-2", "«SaldoInsuficiente» debe estar en PascalCase y terminar en Exception, por ejemplo "
						+ "SaldoInsuficienteException"),
				tuple("h-3", "El código debe estar entre 400 y 599"),
				tuple("h-4", "La excepción «SaldoInsuficienteException» está repetida"),
				tuple("h-4", "El código debe estar entre 400 y 599"),
				tuple("h-5", "El código debe estar entre 400 y 599"));
	}

	@Test
	void aPlaceholderTheCaseDoesNotHaveWarns() {
		List<ModelIssue> issues = check(withHandlers(
				new ErrorHandler("h-1", ErrorHandlerKind.NOT_FOUND, true, null, "Sin {entidad} {id} en {ruta}", null),
				new ErrorHandler("h-2", ErrorHandlerKind.METHOD_NOT_ALLOWED, true, null, "{metodo} en {ruta}",
						null)));

		assertThat(issues).extracting(ModelIssue::severity, ModelIssue::elementId, ModelIssue::message)
				.containsExactly(tuple(IssueSeverity.WARNING, "h-1",
						"«{ruta}» no aplica a este caso: quedará tal cual en el mensaje"));
	}

	@Test
	void internalIdsCannotRepeatBetweenFieldsAndCases() {
		ErrorResponse response = new ErrorResponse(null, null, null,
				List.of(ErrorField.builtIn("x-1", ErrorFieldKind.MESSAGE), DETAILS),
				List.of(ErrorHandler.builtIn("x-1", ErrorHandlerKind.CONFLICT)));

		assertThat(check(response)).extracting(ModelIssue::elementId, ModelIssue::message)
				.containsExactly(tuple("x-1", "El id interno 'x-1' se repite: cada elemento necesita el suyo"));
	}

	@Test
	void problemDetailIgnoresTheClassNameAndNeedsNoFieldNorMessage() {
		assertThat(check(new ErrorResponse("apiError", null, null, List.of(), null, ErrorFormat.PROBLEM_DETAIL)))
				.extracting(ModelIssue::severity, ModelIssue::message)
				.containsExactly(tuple(IssueSeverity.WARNING, "Sin campo de detalles no se sabrá qué atributo "
						+ "falló en una validación"));
	}

	@Test
	void inProblemDetailAWrittenFieldCannotTakeTheNameOfAStandardMember() {
		ErrorResponse response = new ErrorResponse(null, null, null, List.of(MESSAGE, DETAILS,
				custom("f-1", "title", ScalarType.STRING, null),
				new ErrorField("f-2", "instance", ErrorFieldKind.PATH, null, null)), null,
				ErrorFormat.PROBLEM_DETAIL);

		assertThat(check(response)).extracting(ModelIssue::elementId, ModelIssue::message)
				.containsExactly(tuple("f-1", "«title» choca con un miembro estándar de ProblemDetail (RFC 9457) "
						+ "(type, title, status, detail, instance)"));
	}

	@Test
	void inTheCustomDtoTheStandardMemberNamesAreFree() {
		assertThat(check(withFields(custom("f-1", "title", ScalarType.STRING, null)))).isEmpty();
	}
}