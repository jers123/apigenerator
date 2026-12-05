package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ErrorFormatTest {

	@Test
	void theCustomDtoWritesEveryFieldAndHasNoStandardMembers() {
		for (ErrorFieldKind kind : ErrorFieldKind.values()) {
			assertThat(ErrorFormat.CUSTOM_DTO.writes(kind)).as("%s", kind).isTrue();
		}
		assertThat(ErrorFormat.CUSTOM_DTO.getStandardMembers()).isEmpty();
	}

	@Test
	void problemDetailCoversStatusTitleDetailAndInstanceWithItsMembers() {
		ErrorFormat format = ErrorFormat.PROBLEM_DETAIL;

		assertThat(format.getStandardMembers()).containsExactly("type", "title", "status", "detail", "instance");
		assertThat(format.writes(ErrorFieldKind.STATUS)).isFalse();
		assertThat(format.writes(ErrorFieldKind.ERROR)).isFalse();
		assertThat(format.writes(ErrorFieldKind.MESSAGE)).isFalse();
		assertThat(format.writes(ErrorFieldKind.PATH)).isFalse();
		assertThat(format.writes(ErrorFieldKind.TIMESTAMP)).isTrue();
		assertThat(format.writes(ErrorFieldKind.DETAILS)).isTrue();
		assertThat(format.writes(ErrorFieldKind.CUSTOM)).isTrue();
	}
}