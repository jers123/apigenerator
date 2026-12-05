package org.jers.apigenerator.infrastructure.version;

import org.jers.apigenerator.core.version.ArtifactCoordinates;
import org.jers.apigenerator.core.version.ArtifactVersions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.ExpectedCount.twice;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class GradleDistributionVersionProviderTest {

	private static final String VERSIONS_URL = "https://gradle.test/" + GradleDistributionVersionProvider.VERSIONS_PATH;
	private static final ArtifactCoordinates GRADLE = ArtifactCoordinates.GRADLE_DISTRIBUTION;

	/** Muestra del documento real, desordenada a propósito y con un campo que no se usa. */
	private static final String RELEASES = """
            [
              {"version": "9.3.0-20251201010203+0000", "snapshot": true, "nightly": true, "releaseNightly": false,
               "broken": false, "rcFor": "", "milestoneFor": "", "activeRc": false},
              {"version": "9.3.0-rc-1", "snapshot": false, "nightly": false, "releaseNightly": false,
               "broken": false, "rcFor": "9.3.0", "milestoneFor": "", "activeRc": true},
              {"version": "9.2.0", "snapshot": false, "nightly": false, "releaseNightly": false,
               "broken": false, "rcFor": "", "milestoneFor": "", "activeRc": false},
              {"version": "9.2.1-20251120001122+0000", "snapshot": true, "nightly": false, "releaseNightly": true,
               "broken": false, "rcFor": "", "milestoneFor": "", "activeRc": false},
              {"version": "8.14.3", "snapshot": false, "nightly": false, "releaseNightly": false,
               "broken": false, "rcFor": "", "milestoneFor": "", "activeRc": false},
              {"version": "9.0-milestone-1", "snapshot": false, "nightly": false, "releaseNightly": false,
               "broken": false, "rcFor": "", "milestoneFor": "9.0", "activeRc": false},
              {"version": "9.2.1", "snapshot": false, "nightly": false, "releaseNightly": false,
               "broken": false, "rcFor": "", "milestoneFor": "", "activeRc": false,
               "downloadUrl": "https://services.gradle.org/distributions/gradle-9.2.1-bin.zip"},
              {"version": "7.0.1", "snapshot": false, "nightly": false, "releaseNightly": false,
               "broken": true, "rcFor": "", "milestoneFor": "", "activeRc": false}
            ]
            """;

	private MockRestServiceServer server;
	private GradleDistributionVersionProvider provider;

	@BeforeEach
	void setUp() {
		RestClient.Builder builder = RestClient.builder().baseUrl("https://gradle.test/");
		server = MockRestServiceServer.bindTo(builder).build();
		Clock clock = Clock.fixed(Instant.parse("2026-12-03T12:00:00Z"), ZoneOffset.UTC);
		provider = new GradleDistributionVersionProvider(builder.build(), clock, Duration.ofHours(6));
	}

	@Test
	void returnsOnlyFinalReleasesNewestFirst() {
		server.expect(once(), requestTo(VERSIONS_URL)).andRespond(withSuccess(RELEASES, MediaType.APPLICATION_JSON));

		ArtifactVersions result = provider.versions(GRADLE);

		assertThat(result.coordinates()).hasToString("org.gradle:gradle");
		assertThat(result.versions()).containsExactly("9.2.1", "9.2.0", "8.14.3");
		assertThat(result.latest()).contains("9.2.1");
		server.verify();
	}

	@Test
	void theDocumentIsDownloadedOnceWhileTheCacheIsValid() {
		server.expect(once(), requestTo(VERSIONS_URL)).andRespond(withSuccess(RELEASES, MediaType.APPLICATION_JSON));

		provider.versions(GRADLE);
		ArtifactVersions second = provider.versions(GRADLE);

		assertThat(second.versions()).containsExactly("9.2.1", "9.2.0", "8.14.3");
		server.verify();
	}

	@Test
	void failureIsNotInventedNorCached() {
		server.expect(twice(), requestTo(VERSIONS_URL)).andRespond(withServerError());

		ArtifactVersions first = provider.versions(GRADLE);
		provider.versions(GRADLE);

		assertThat(first.available()).isFalse();
		assertThat(first.latest()).isEmpty();
		server.verify();
	}

	@Test
	void anUnexpectedDocumentGivesNoVersions() {
		server.expect(once(), requestTo(VERSIONS_URL))
				.andRespond(withSuccess("{\"versions\": \"no es una lista\"}", MediaType.APPLICATION_JSON));

		assertThat(provider.versions(GRADLE).available()).isFalse();
		server.verify();
	}
}