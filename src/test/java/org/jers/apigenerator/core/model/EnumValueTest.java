package org.jers.apigenerator.core.model;

import org.jers.apigenerator.core.common.DomainValidationException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class EnumValueTest {

	@Test
	void textsAreTrimmedAndAnEmptyLabelMeansNone() {
		EnumValue value = new EnumValue(" v-1 ", " PENDIENTE ", "  ");

		assertThat(value.id()).isEqualTo("v-1");
		assertThat(value.name()).isEqualTo("PENDIENTE");
		assertThat(value.label()).isNull();
	}

	@Test
	void aMissingNameIsLeftEmptyForTheValidator() {
		assertThat(new EnumValue("v-1", null, null).name()).isEmpty();
	}

	@Test
	void theInternalIdIsRequired() {
		assertThatThrownBy(() -> new EnumValue(" ", "PENDIENTE", null))
				.isInstanceOf(DomainValidationException.class)
				.hasMessageContaining("PENDIENTE");
	}

	@Test
	void theWrittenLabelIsUsedAsIs() {
		assertThat(new EnumValue("v-1", "PENDIENTE_PAGO", "Pendiente de pago").effectiveLabel())
				.isEqualTo("Pendiente de pago");
	}

	@Test
	void withoutLabelItIsDerivedFromTheConstant() {
		assertThat(new EnumValue("v-1", "PENDIENTE_PAGO", null).effectiveLabel()).isEqualTo("Pendiente pago");
		assertThat(new EnumValue("v-2", "ACTIVO", null).effectiveLabel()).isEqualTo("Activo");
		assertThat(new EnumValue("v-3", "EN__ESPERA_", null).effectiveLabel()).isEqualTo("En espera");
		assertThat(new EnumValue("v-4", "", null).effectiveLabel()).isEmpty();
	}
}