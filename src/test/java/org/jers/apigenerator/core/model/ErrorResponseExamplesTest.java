package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.entry;

class ErrorResponseExamplesTest {

	private static DomainModel model(final ErrorResponse response, final Entity... entities) {
		return new DomainModel(null, null, List.of(), List.of(entities), List.of(), response);
	}

	@Test
	void withoutEntitiesTheFactoryDtoShowsAClientNotFoundAndItsValidation() {
		List<ErrorExample> examples = ErrorResponseExamples.of(DomainModel.empty());

		assertThat(examples).extracting(ErrorExample::label, ErrorExample::status)
				.containsExactly(org.assertj.core.groups.Tuple.tuple("Recurso no existe", 404),
						org.assertj.core.groups.Tuple.tuple("Validación", 400));
		assertThat(examples.getFirst().body()).containsExactly(
				entry("timestamp", "2026-01-15T15:30:00Z"),
				entry("status", 404),
				entry("error", "Not Found"),
				entry("message", "No existe Cliente con id 7"),
				entry("path", "/clientes/7"),
				entry("details", List.of()));
		assertThat(examples.get(1).body()).contains(
				entry("message", "Los datos no son válidos"),
				entry("path", "/clientes"),
				entry("details", List.of(Map.of("field", "nombre", "message", "no debe ser nulo"))));
	}

	@Test
	void itUsesTheFirstEntityItsPathAndItsFirstRequiredAttribute() {
		Attribute note = new Attribute("a-1", "nota", null, AttributeType.of(ScalarType.STRING), false, false, null);
		Attribute date = new Attribute("a-2", "fecha", null, AttributeType.of(ScalarType.LOCAL_DATE), true, false,
				null);
		Entity order = new Entity("e-1", "Pedido", null, null, null, List.of(note, date), List.of());

		List<ErrorExample> examples = ErrorResponseExamples.of(model(null, order));

		assertThat(examples.getFirst().body()).contains(entry("message", "No existe Pedido con id 7"),
				entry("path", "/pedidos/7"));
		assertThat(examples.get(1).body()).contains(
				entry("details", List.of(Map.of("field", "fecha", "message", "no debe ser nulo"))));
	}

	@Test
	void fieldTypesDetailNamesAndCustomValuesShapeTheBody() {
		ErrorResponse response = new ErrorResponse("ApiError", "campo", "motivo", List.of(
				new ErrorField("f-1", "fecha", ErrorFieldKind.TIMESTAMP, ScalarType.OFFSET_DATE_TIME, null),
				new ErrorField("f-2", "codigoHttp", ErrorFieldKind.STATUS, ScalarType.STRING, null),
				ErrorField.builtIn("f-3", ErrorFieldKind.DETAILS),
				new ErrorField("f-4", "numero", ErrorFieldKind.CUSTOM, ScalarType.INTEGER, "7"),
				new ErrorField("f-5", "reintentar", ErrorFieldKind.CUSTOM, ScalarType.BOOLEAN, "true"),
				new ErrorField("f-6", "monto", ErrorFieldKind.CUSTOM, ScalarType.BIG_DECIMAL, "10.50"),
				new ErrorField("f-7", "traza", ErrorFieldKind.CUSTOM, ScalarType.STRING, null)), null);

		ErrorExample validation = ErrorResponseExamples.of(model(response)).get(1);

		assertThat(validation.body()).containsExactly(
				entry("fecha", "2026-01-15T10:30:00-05:00"),
				entry("codigoHttp", "400"),
				entry("details", List.of(Map.of("campo", "nombre", "motivo", "no debe ser nulo"))),
				entry("numero", 7),
				entry("reintentar", true),
				entry("monto", new BigDecimal("10.50")),
				entry("traza", null));
	}

	@Test
	void problemDetailStartsWithItsStandardMembersAndKeepsOnlyTheExtraProperties() {
		ErrorResponse response = new ErrorResponse(null, null, null, null, null, ErrorFormat.PROBLEM_DETAIL);

		List<ErrorExample> examples = ErrorResponseExamples.of(model(response));

		assertThat(examples.getFirst().body()).containsExactly(
				entry("type", "about:blank"),
				entry("title", "Not Found"),
				entry("status", 404),
				entry("detail", "No existe Cliente con id 7"),
				entry("instance", "/clientes/7"),
				entry("timestamp", "2026-01-15T15:30:00Z"),
				entry("details", List.of()));
		assertThat(examples.get(1).body()).contains(
						entry("title", "Bad Request"),
						entry("detail", "Los datos no son válidos"),
						entry("details", List.of(Map.of("field", "nombre", "message", "no debe ser nulo"))))
				.doesNotContainKeys("message", "path", "error");
	}

	@Test
	void onlyThePlaceholdersOfTheCaseAreReplaced() {
		ErrorHandler notFound = new ErrorHandler("h-1", ErrorHandlerKind.NOT_FOUND, true, null,
				"{entidad} {id} no está en {ruta}", null);

		ErrorExample example = ErrorResponseExamples.of(model(new ErrorResponse(null, null, null, null,
				List.of(notFound)))).getFirst();

		assertThat(example.body()).contains(entry("message", "Cliente 7 no está en {ruta}"));
	}

	@Test
	void aDisabledNotFoundCaseHasNoExample() {
		ErrorHandler off = new ErrorHandler("h-1", ErrorHandlerKind.NOT_FOUND, false, null, null, null);

		assertThat(ErrorResponseExamples.of(model(new ErrorResponse(null, null, null, null, List.of(off)))))
				.extracting(ErrorExample::label)
				.containsExactly("Validación");
	}
}