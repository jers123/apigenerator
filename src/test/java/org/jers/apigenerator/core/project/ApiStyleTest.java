package org.jers.apigenerator.core.project;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import static org.assertj.core.api.Assertions.assertThat;

class ApiStyleTest {

	@Test
	void restHasOnlyRest() {
		assertThat(ApiStyle.REST.rest()).isTrue();
		assertThat(ApiStyle.REST.soap()).isFalse();
	}

	@Test
	void soapHasOnlySoap() {
		assertThat(ApiStyle.SOAP.rest()).isFalse();
		assertThat(ApiStyle.SOAP.soap()).isTrue();
	}

	@Test
	void restAndSoapHasBoth() {
		assertThat(ApiStyle.REST_AND_SOAP.rest()).isTrue();
		assertThat(ApiStyle.REST_AND_SOAP.soap()).isTrue();
		assertThat(ApiStyle.REST_AND_SOAP.getLabel()).isEqualTo("REST y SOAP");
	}

	@ParameterizedTest
	@EnumSource(ApiStyle.class)
	void everyStyleHasALabel(final ApiStyle style) {
		assertThat(style.getLabel()).isNotBlank();
	}
}