package org.jers.apigenerator.core.project;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;

class TestFeatureTest {

	@Test
	void theRecommendedOptionsAreDisplayNameNestedParameterizedAndCaptor() {
		assertThat(Arrays.stream(TestFeature.values()).filter(TestFeature::isRecommended))
				.containsExactly(TestFeature.DISPLAY_NAME, TestFeature.NESTED, TestFeature.PARAMETERIZED,
						TestFeature.ARGUMENT_CAPTOR);
	}

	@ParameterizedTest
	@EnumSource(TestFeature.class)
	void everyOptionHasALabelAndARequirement(final TestFeature feature) {
		assertThat(feature.getLabel()).isNotBlank();
		assertThat(feature.getRequirement()).isNotNull();
	}

	@Test
	void eachOptionAsksForWhatItNeeds() {
		assertThat(TestFeature.ORDERED_INTEGRATION.getRequirement())
				.isEqualTo(TestFeature.Requirement.INTEGRATION_TESTS);
		assertThat(TestFeature.PARAMETERIZED.getRequirement()).isEqualTo(TestFeature.Requirement.VALIDATIONS);
		assertThat(TestFeature.DEFAULT_TIME_ZONE.getRequirement()).isEqualTo(TestFeature.Requirement.DATES);
		assertThat(TestFeature.ARGUMENT_CAPTOR.getRequirement()).isEqualTo(TestFeature.Requirement.ENTITIES);
		assertThat(TestFeature.COVERAGE.getRequirement()).isEqualTo(TestFeature.Requirement.NONE);
	}
}