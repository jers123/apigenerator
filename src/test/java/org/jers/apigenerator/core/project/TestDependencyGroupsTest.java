package org.jers.apigenerator.core.project;

import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class TestDependencyGroupsTest {

	private static final TestDependencyGroups GROUPS = TestDependencyGroups.defaults();

	@Test
	void theDefaultsAreTheFactoryGroups() {
		assertThat(GROUPS).isEqualTo(new TestDependencyGroups("junit-platform-suite", "jacoco"));
	}

	@Test
	void groupIdsMustBeSlugs() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new TestDependencyGroups("JUnit Suite", "jacoco"))
				.withMessageContaining("suiteGroupId");
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new TestDependencyGroups("junit-platform-suite", " "))
				.withMessageContaining("coverageGroupId");
	}

	@Test
	void onlyTheSuiteAndCoverageOptionsAddGroups() {
		assertThat(GROUPS.requiredBy(TestStyle.none())).isEmpty();
		assertThat(GROUPS.requiredBy(new TestStyle(Set.of(TestFeature.DISPLAY_NAME, TestFeature.TAGS)))).isEmpty();
	}

	@Test
	void theGroupsComeInOrderSuiteThenCoverage() {
		assertThat(GROUPS.requiredBy(new TestStyle(Set.of(TestFeature.COVERAGE, TestFeature.SUITE))))
				.containsExactly("junit-platform-suite", "jacoco");
		assertThat(GROUPS.requiredBy(new TestStyle(Set.of(TestFeature.COVERAGE)))).containsExactly("jacoco");
	}
}