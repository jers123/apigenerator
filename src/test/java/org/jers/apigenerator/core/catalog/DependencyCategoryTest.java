package org.jers.apigenerator.core.catalog;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import static org.assertj.core.api.Assertions.assertThat;

class DependencyCategoryTest {

	@Test
	void theTestCategoryIsShownAsTesting() {
		assertThat(DependencyCategory.TEST.getLabel()).isEqualTo("Testing");
	}

	@ParameterizedTest
	@EnumSource(DependencyCategory.class)
	void everyCategoryHasALabel(final DependencyCategory category) {
		assertThat(category.getLabel()).isNotBlank();
	}
}