package org.jers.apigenerator.core.project;

import org.junit.jupiter.api.Test;

import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;

class JavaFeatureTest {

	@Test
	void eachFeatureNeedsTheJavaVersionThatFinalizedIt() {
		assertThat(Arrays.stream(JavaFeature.values()).map(JavaFeature::getMinJavaVersion))
				.containsExactly(17, 17, 17, 21, 21, 25, 25);
	}

	@Test
	void theFeaturesAreOrderedByTheJavaVersionTheyNeed() {
		assertThat(Arrays.stream(JavaFeature.values()).map(JavaFeature::getMinJavaVersion).toList()).isSorted();
	}

	@Test
	void noFeatureNeedsLessThanTheMinimumOfSpringBoot() {
		assertThat(JavaFeature.values())
				.allMatch(feature -> feature.getMinJavaVersion() >= BuildSettings.MIN_JAVA_VERSION);
	}

	@Test
	void aFeatureIsAvailableFromItsVersionOn() {
		assertThat(JavaFeature.SWITCH_PATTERNS.isAvailableIn(17)).isFalse();
		assertThat(JavaFeature.SWITCH_PATTERNS.isAvailableIn(21)).isTrue();
		assertThat(JavaFeature.SWITCH_PATTERNS.isAvailableIn(25)).isTrue();
		assertThat(JavaFeature.MARKDOWN_JAVADOC.isAvailableIn(21)).isFalse();
		assertThat(JavaFeature.MARKDOWN_JAVADOC.isAvailableIn(25)).isTrue();
		assertThat(JavaFeature.TEXT_BLOCKS.isAvailableIn(17)).isTrue();
	}

	@Test
	void eachFeatureHasItsOwnName() {
		assertThat(Arrays.stream(JavaFeature.values()).map(JavaFeature::getLabel))
				.doesNotHaveDuplicates()
				.allMatch(label -> !label.isBlank());
	}
}