package org.jers.apigenerator.core.project;

import org.junit.jupiter.api.Test;

import java.util.EnumSet;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatNullPointerException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class GenerationOptionsTest {

	private static final TestStyle NAMED = new TestStyle(Set.of(TestFeature.DISPLAY_NAME));

	@Test
	void theShortConstructorAsksForNoDiagramsNoPostmanAndTheBasicStyles() {
		GenerationOptions options = new GenerationOptions(true, false, ConfigFormat.YAML);

		assertThat(options.diagrams()).isEmpty();
		assertThat(options.postman()).isEqualTo(PostmanOptions.disabled());
		assertThat(options.codeStyle()).isEqualTo(CodeStyle.basic());
		assertThat(options.testStyle()).isEqualTo(TestStyle.none());
	}

	@Test
	void missingDiagramsPostmanOrStylesMeanNoneAndTheBasicStyles() {
		GenerationOptions options = new GenerationOptions(true, true, ConfigFormat.YAML, null, null, null, null);

		assertThat(options.diagrams()).isEmpty();
		assertThat(options.postman().enabled()).isFalse();
		assertThat(options.codeStyle()).isEqualTo(CodeStyle.basic());
		assertThat(options.testStyle()).isEqualTo(TestStyle.none());
	}

	@Test
	void theFiveAndSixArgumentConstructorsUseTheBasicStyles() {
		assertThat(new GenerationOptions(true, true, ConfigFormat.YAML, null, null).codeStyle())
				.isEqualTo(CodeStyle.basic());
		assertThat(new GenerationOptions(true, true, ConfigFormat.YAML, null, null, null).testStyle())
				.isEqualTo(TestStyle.none());
	}

	@Test
	void theCodeStyleIsKept() {
		CodeStyle style = new CodeStyle(DataClassStyle.CLASS, Set.of(JavaFeature.TEXT_BLOCKS));

		assertThat(new GenerationOptions(true, true, ConfigFormat.YAML, null, null, style).codeStyle())
				.isEqualTo(style);
	}

	@Test
	void theTestStyleIsKeptWhenTestsAreGenerated() {
		assertThat(new GenerationOptions(true, true, ConfigFormat.YAML, null, null, null, NAMED).testStyle())
				.isEqualTo(NAMED);
	}

	@Test
	void withoutTestsTheTestStyleIsEmpty() {
		assertThat(new GenerationOptions(true, false, ConfigFormat.YAML, null, null, null, NAMED).testStyle())
				.isEqualTo(TestStyle.none());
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