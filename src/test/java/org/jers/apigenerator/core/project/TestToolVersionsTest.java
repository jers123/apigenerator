package org.jers.apigenerator.core.project;

import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.core.catalog.DependencyKind;
import org.jers.apigenerator.core.catalog.GradleScope;
import org.jers.apigenerator.core.catalog.MavenScope;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class TestToolVersionsTest {

	private static final TestStyle TIME_ZONE = new TestStyle(Set.of(TestFeature.DEFAULT_TIME_ZONE));

	private static PlannedDependency jacoco(final String version) {
		return new PlannedDependency(new Dependency("JaCoCo", "org.jacoco", "jacoco-maven-plugin", null,
				DependencyKind.PLUGIN, null, null, "jacoco", true, false), version);
	}

	private static PlannedDependency library(final String version) {
		return new PlannedDependency(new Dependency("Gson", "com.google.code.gson", "gson", null,
				DependencyKind.LIBRARY, MavenScope.COMPILE, GradleScope.IMPLEMENTATION, true, false), version);
	}

	@ParameterizedTest
	@CsvSource({
			"4.2, 4.2.0, 0",
			"4.1.2, 4.2, -1",
			"4.10.0, 4.2, 1",
			"0.8.14, 0.8.9, 1",
			"4.2.0-RC1, 4.2.0, 0",
			"3.5, 3.5.16, -1"})
	void versionsAreComparedByTheirNumbers(final String a, final String b, final int sign) {
		assertThat(Integer.signum(TestToolVersions.compare(a, b))).isEqualTo(sign);
	}

	@Test
	void theTimeZoneNeedsSpringBoot42() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> TestToolVersions.requireFits(TIME_ZONE, "4.1.2", 25, List.of()))
				.withMessageContaining("JUnit 6.1")
				.withMessageContaining("Spring Boot 4.1.2")
				.withMessageContaining("«Estilo de las pruebas»");
	}

	@Test
	void theTimeZoneWorksFromSpringBoot42() {
		TestToolVersions.requireFits(TIME_ZONE, "4.2.0", 25, List.of());
		TestToolVersions.requireFits(TIME_ZONE, "4.10.1", 25, List.of());
	}

	@Test
	void withoutTheTimeZoneAnySpringBootWorks() {
		TestToolVersions.requireFits(TestStyle.none(), "3.5.16", 21, List.of());
	}

	@Test
	void theMinimumJacocoFollowsTheJavaVersion() {
		assertThat(TestToolVersions.minimumJacocoVersion(17)).isEqualTo("0.8.8");
		assertThat(TestToolVersions.minimumJacocoVersion(21)).isEqualTo("0.8.11");
		assertThat(TestToolVersions.minimumJacocoVersion(23)).isEqualTo("0.8.11");
		assertThat(TestToolVersions.minimumJacocoVersion(25)).isEqualTo("0.8.14");
		assertThat(TestToolVersions.minimumJacocoVersion(27)).isEqualTo("0.8.15");
		assertThat(TestToolVersions.minimumJacocoVersion(11)).isEqualTo("0.8.8");
	}

	@Test
	void aJacocoThatDoesNotSupportTheJavaVersionIsRejected() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> TestToolVersions.requireFits(TestStyle.none(), "4.1.2", 25,
						List.of(library("2.13.0"), jacoco("0.8.13"))))
				.withMessageContaining("JaCoCo 0.8.13")
				.withMessageContaining("Java 25")
				.withMessageContaining("0.8.14");
	}

	@Test
	void aJacocoThatSupportsTheJavaVersionOrHasNoVersionIsAccepted() {
		TestToolVersions.requireFits(TestStyle.none(), "4.1.2", 25, List.of(jacoco("0.8.14")));
		TestToolVersions.requireFits(TestStyle.none(), "4.1.2", 21, List.of(jacoco("0.8.11")));
		TestToolVersions.requireFits(TestStyle.none(), "4.1.2", 25, List.of(jacoco(null)));
	}
}