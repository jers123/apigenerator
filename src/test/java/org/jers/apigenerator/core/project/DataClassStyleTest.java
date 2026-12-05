package org.jers.apigenerator.core.project;

import org.junit.jupiter.api.Test;

import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;

class DataClassStyleTest {

	@Test
	void recordsComeFirstAndThenClasses() {
		assertThat(DataClassStyle.values()).containsExactly(DataClassStyle.RECORD, DataClassStyle.CLASS);
	}

	@Test
	void eachStyleHasItsName() {
		assertThat(Arrays.stream(DataClassStyle.values()).map(DataClassStyle::getLabel))
				.containsExactly("record", "Clase");
	}
}