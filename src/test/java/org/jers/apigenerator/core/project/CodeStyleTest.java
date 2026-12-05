package org.jers.apigenerator.core.project;

import org.jers.apigenerator.core.selection.BuildTool;
import org.junit.jupiter.api.Test;

import java.util.EnumSet;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatNoException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CodeStyleTest {

	private static BuildSettings java(final int version) {
		return new BuildSettings(BuildTool.MAVEN, version, Packaging.JAR, false, 8080);
	}

	private static BuildSettings build(final boolean reactive, final ContainerRuntime container) {
		return new BuildSettings(BuildTool.MAVEN, 25, Packaging.JAR, reactive, 8080, container);
	}

	private static CodeStyle with(final JavaFeature... features) {
		return new CodeStyle(DataClassStyle.RECORD, Set.of(features));
	}

	@Test
	void missingValuesMeanRecordsAndNoFeatures() {
		CodeStyle style = new CodeStyle(null, null);

		assertThat(style.dataClasses()).isEqualTo(DataClassStyle.RECORD);
		assertThat(style.features()).isEmpty();
		assertThat(CodeStyle.basic()).isEqualTo(style);
	}

	@Test
	void theClassStyleIsKept() {
		assertThat(new CodeStyle(DataClassStyle.CLASS, null).dataClasses()).isEqualTo(DataClassStyle.CLASS);
	}

	@Test
	void theFeaturesCannotBeChangedFromOutside() {
		Set<JavaFeature> features = EnumSet.of(JavaFeature.TEXT_BLOCKS);
		CodeStyle style = new CodeStyle(DataClassStyle.RECORD, features);

		features.add(JavaFeature.LOCAL_VAR);

		assertThat(style.features()).containsExactly(JavaFeature.TEXT_BLOCKS);
		assertThatThrownBy(() -> style.features().add(JavaFeature.LOCAL_VAR))
				.isInstanceOf(UnsupportedOperationException.class);
	}

	@Test
	void theBasicStyleFitsAnyProject() {
		assertThatNoException().isThrownBy(() -> CodeStyle.basic().requireFits(java(17), false));
	}

	@Test
	void aFeatureNeedsItsJavaVersion() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> with(JavaFeature.SWITCH_PATTERNS).requireFits(java(17), true))
				.withMessageContaining("Pattern matching en switch")
				.withMessageContaining("Java 21")
				.withMessageContaining("Java 17")
				.withMessageContaining("Estilo del código Java");

		assertThatNoException().isThrownBy(() -> with(JavaFeature.SWITCH_PATTERNS).requireFits(java(21), true));
	}

	@Test
	void virtualThreadsDoNotApplyToAReactiveProject() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> with(JavaFeature.VIRTUAL_THREADS).requireFits(build(true, ContainerRuntime.NONE),
						true))
				.withMessageContaining("reactivo");

		assertThatNoException().isThrownBy(() -> with(JavaFeature.VIRTUAL_THREADS)
				.requireFits(build(false, ContainerRuntime.NONE), true));
	}

	@Test
	void markdownJavadocNeedsJavadoc() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> with(JavaFeature.MARKDOWN_JAVADOC).requireFits(java(25), false))
				.withMessageContaining("Javadoc activado");

		assertThatNoException().isThrownBy(() -> with(JavaFeature.MARKDOWN_JAVADOC).requireFits(java(25), true));
	}

	@Test
	void theOptimizedJvmNeedsAContainer() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> with(JavaFeature.CONTAINER_JVM).requireFits(build(false, ContainerRuntime.NONE),
						true))
				.withMessageContaining("Docker o Podman");

		assertThatNoException().isThrownBy(() -> with(JavaFeature.CONTAINER_JVM)
				.requireFits(build(false, ContainerRuntime.PODMAN), true));
	}

	@Test
	void theVersionIsCheckedBeforeTheOtherRules() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> with(JavaFeature.CONTAINER_JVM).requireFits(java(21), true))
				.withMessageContaining("Java 25");
	}

	@Test
	void everyFeatureFitsJava25WithJavadocAndContainers() {
		CodeStyle all = new CodeStyle(DataClassStyle.CLASS, EnumSet.allOf(JavaFeature.class));

		assertThatNoException().isThrownBy(() -> all.requireFits(build(false, ContainerRuntime.DOCKER), true));
	}
}