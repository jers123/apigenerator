package org.jers.apigenerator.infrastructure.version;

import org.jers.apigenerator.core.version.ArtifactCoordinates;
import org.jers.apigenerator.core.version.ArtifactVersions;
import org.jers.apigenerator.core.version.VersionProvider;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class RoutingVersionProviderTest {

	private final VersionProvider gradle = coordinates -> new ArtifactVersions(coordinates, List.of("9.2.1"));
	private final VersionProvider maven = coordinates -> new ArtifactVersions(coordinates, List.of("2.4.240"));
	private final RoutingVersionProvider router = new RoutingVersionProvider(gradle, maven);

	@Test
	void theGradleDistributionIsAskedToGradleServices() {
		ArtifactVersions result = router.versions(ArtifactCoordinates.GRADLE_DISTRIBUTION);

		assertThat(result.versions()).containsExactly("9.2.1");
		assertThat(result.coordinates()).isEqualTo(ArtifactCoordinates.GRADLE_DISTRIBUTION);
	}

	@Test
	void mavenArtifactsAreAskedToTheMavenRepository() {
		ArtifactCoordinates h2 = new ArtifactCoordinates("com.h2database", "h2");

		assertThat(router.versions(h2).versions()).containsExactly("2.4.240");
	}

	@Test
	void gradlePluginsAreMavenArtifactsToo() {
		ArtifactCoordinates management = new ArtifactCoordinates("io.spring.gradle", "dependency-management-plugin");
		ArtifactCoordinates apacheMaven = new ArtifactCoordinates("org.apache.maven", "apache-maven");

		assertThat(router.versions(management).versions()).containsExactly("2.4.240");
		assertThat(router.versions(apacheMaven).versions()).containsExactly("2.4.240");
	}
}