package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.core.catalog.DependencyCategory;
import org.jers.apigenerator.core.catalog.DependencyGroup;
import org.jers.apigenerator.core.catalog.DependencyKind;
import org.jers.apigenerator.core.catalog.GradleScope;
import org.jers.apigenerator.core.catalog.MavenScope;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class DriverSupportTest {

	private static Dependency driver(final String artifactId, final boolean reactive) {
		return new Dependency(artifactId, "org.example", artifactId, null, DependencyKind.LIBRARY,
				MavenScope.RUNTIME, GradleScope.RUNTIME_ONLY, !reactive, reactive);
	}

	private static DependencyGroup group(final Dependency... dependencies) {
		return new DependencyGroup("driver", "Driver", DependencyCategory.DATABASE, List.of(dependencies), false);
	}

	@Test
	void nonReactiveDependenciesAreJdbcAndReactiveOnesAreR2dbc() {
		assertThat(DriverSupport.of(group(driver("jdbc", false), driver("r2dbc", true))))
				.isEqualTo(new DriverSupport(true, true));
		assertThat(DriverSupport.of(group(driver("jdbc", false)))).isEqualTo(new DriverSupport(true, false));
		assertThat(DriverSupport.of(group(driver("r2dbc", true)))).isEqualTo(new DriverSupport(false, true));
	}

	@Test
	void aNonReactiveProjectOnlyNeedsJdbc() {
		assertThat(new DriverSupport(true, false).missingFor(false)).isEmpty();
		assertThat(new DriverSupport(false, true).missingFor(false)).containsExactly(DriverSupport.JDBC);
	}

	@Test
	void aReactiveProjectNeedsJdbcAndR2dbc() {
		assertThat(new DriverSupport(true, true).missingFor(true)).isEmpty();
		assertThat(new DriverSupport(true, false).missingFor(true)).containsExactly(DriverSupport.R2DBC);
		assertThat(DriverSupport.NONE.missingFor(true)).containsExactly(DriverSupport.JDBC, DriverSupport.R2DBC);
	}
}