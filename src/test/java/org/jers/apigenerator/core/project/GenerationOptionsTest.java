package org.jers.apigenerator.core.project;

import org.junit.jupiter.api.Test;

import java.util.EnumSet;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatNullPointerException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class GenerationOptionsTest {

	@Test
	void theShortConstructorAsksForNoDiagramsAndNoPostman() {
		GenerationOptions options = new GenerationOptions(true, false, ConfigFormat.YAML);

		assertThat(options.diagrams()).isEmpty();
		assertThat(options.postman()).isEqualTo(PostmanOptions.disabled());
	}

	@Test
	void missingDiagramsOrPostmanMeanNone() {
		GenerationOptions options = new GenerationOptions(true, true, ConfigFormat.YAML, null, null);

		assertThat(options.diagrams()).isEmpty();
		assertThat(options.postman().enabled()).isFalse();
	}

	@Test
	void theDiagramsCannotBeChangedFromOutside() {
		Set<DiagramKind> diagrams = EnumSet.of(DiagramKind.CLASS);
		GenerationOptions options = new GenerationOptions(true, true, ConfigFormat.YAML, diagrams, null);

		diagrams.add(DiagramKind.SEQUENCE);

		assertThat(options.diagrams()).containsExactly(DiagramKind.CLASS);
		assertThatThrownBy(() -> options.diagrams().add(DiagramKind.PACKAGE))
				.isInstanceOf(UnsupportedOperationException.class);
	}

	@Test
	void theConfigFormatIsRequired() {
		assertThatNullPointerException()
				.isThrownBy(() -> new GenerationOptions(true, true, null))
				.withMessageContaining("configFormat");
	}
}