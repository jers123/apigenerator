package org.jers.apigenerator.core.project;

import org.junit.jupiter.api.Test;

import java.util.EnumSet;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class TestStyleTest {

	private static final TestStyleContext EVERYTHING = new TestStyleContext(true, true, true, true);

	@Test
	void noneHasNoOptionsAndNullMeansNone() {
		assertThat(TestStyle.none().features()).isEmpty();
		assertThat(new TestStyle(null)).isEqualTo(TestStyle.none());
		assertThat(new TestStyle(Set.of())).isEqualTo(TestStyle.none());
	}

	@Test
	void theOptionsKeepTheEnumOrderAndCannotBeChangedFromOutside() {
		Set<TestFeature> chosen = EnumSet.of(TestFeature.COVERAGE, TestFeature.DISPLAY_NAME);
		TestStyle style = new TestStyle(chosen);

		chosen.add(TestFeature.TAGS);

		assertThat(style.features()).containsExactly(TestFeature.DISPLAY_NAME, TestFeature.COVERAGE);
		assertThatThrownBy(() -> style.features().add(TestFeature.SUITE))
				.isInstanceOf(UnsupportedOperationException.class);
	}

	@Test
	void usesTellsWhetherAnOptionWasChosen() {
		TestStyle style = new TestStyle(Set.of(TestFeature.NESTED));

		assertThat(style.uses(TestFeature.NESTED)).isTrue();
		assertThat(style.uses(TestFeature.TAGS)).isFalse();
	}

	@Test
	void everyOptionFitsAProjectThatHasEverything() {
		new TestStyle(EnumSet.allOf(TestFeature.class)).requireFits(EVERYTHING);
	}

	@Test
	void optionsWithoutRequirementsFitAnyProject() {
		new TestStyle(Set.of(TestFeature.DISPLAY_NAME, TestFeature.TAGS, TestFeature.SUITE, TestFeature.COVERAGE))
				.requireFits(new TestStyleContext(false, false, false, false));
	}

	@Test
	void orderedTestsNeedIntegrationTests() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new TestStyle(Set.of(TestFeature.ORDERED_INTEGRATION))
						.requireFits(new TestStyleContext(true, true, false, true)))
				.withMessageContaining("@Order")
				.withMessageContaining("integración")
				.withMessageContaining("«Estilo de las pruebas»");
	}

	@Test
	void parameterizedTestsNeedSomethingToValidate() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new TestStyle(Set.of(TestFeature.PARAMETERIZED))
						.requireFits(new TestStyleContext(true, false, true, true)))
				.withMessageContaining("obligatorios");
	}

	@Test
	void theTimeZoneNeedsDates() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new TestStyle(Set.of(TestFeature.DEFAULT_TIME_ZONE))
						.requireFits(new TestStyleContext(true, true, true, false)))
				.withMessageContaining("fecha");
	}

	@Test
	void theFirstOptionThatDoesNotFitIsReported() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new TestStyle(Set.of(TestFeature.ARGUMENT_CAPTOR, TestFeature.NESTED))
						.requireFits(new TestStyleContext(false, false, false, false)))
				.withMessageContaining("@Nested");
	}
}