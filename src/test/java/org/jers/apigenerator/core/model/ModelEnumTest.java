package org.jers.apigenerator.core.model;

import org.jers.apigenerator.core.common.DomainValidationException;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ModelEnumTest {

	@Test
	void textsAreTrimmedAndTheValuesAreProtected() {
		List<EnumValue> values = new ArrayList<>(List.of(new EnumValue("v-1", "PENDIENTE", null)));
		ModelEnum status = new ModelEnum(" n-1 ", " EstadoPedido ", values);
		values.clear();

		assertThat(status.id()).isEqualTo("n-1");
		assertThat(status.name()).isEqualTo("EstadoPedido");
		assertThat(status.values()).hasSize(1);
	}

	@Test
	void withoutValuesTheListIsEmpty() {
		assertThat(new ModelEnum("n-1", "Estado", null).values()).isEmpty();
	}

	@Test
	void theInternalIdIsRequired() {
		assertThatThrownBy(() -> new ModelEnum(null, "Estado", List.of()))
				.isInstanceOf(DomainValidationException.class)
				.hasMessageContaining("Estado");
	}

	@Test
	void theLongestValueGivesTheLengthOfTheColumn() {
		ModelEnum status = new ModelEnum("n-1", "Estado", List.of(
				new EnumValue("v-1", "PAGADO", null),
				new EnumValue("v-2", "PENDIENTE_PAGO", null),
				new EnumValue("v-3", "ANULADO", null)));

		assertThat(status.longestValueLength()).isEqualTo(14);
		assertThat(new ModelEnum("n-2", "Vacio", List.of()).longestValueLength()).isZero();
	}
}