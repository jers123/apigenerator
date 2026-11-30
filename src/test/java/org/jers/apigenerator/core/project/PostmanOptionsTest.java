package org.jers.apigenerator.core.project;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PostmanOptionsTest {

	@Test
	void disabledKeepsTheDefaultChoicesReadyForWhenItIsTurnedOn() {
		assertThat(PostmanOptions.disabled()).isEqualTo(new PostmanOptions(false, true, true));
	}
}