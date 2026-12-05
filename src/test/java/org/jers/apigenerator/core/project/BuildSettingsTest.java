package org.jers.apigenerator.core.project;

import org.jers.apigenerator.core.selection.BuildTool;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class BuildSettingsTest {

    @Test
    void javaBelowSpringBootMinimumIsRejected() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new BuildSettings(BuildTool.MAVEN, 11, Packaging.JAR, false, 8080))
                .withMessageContaining(String.valueOf(BuildSettings.MIN_JAVA_VERSION));
    }

    @Test
    void minimumJavaVersionIsAccepted() {
        assertThat(new BuildSettings(BuildTool.GRADLE, BuildSettings.MIN_JAVA_VERSION, Packaging.WAR, true, 8080)
                .javaVersion()).isEqualTo(BuildSettings.MIN_JAVA_VERSION);
    }

    @ParameterizedTest
    @ValueSource(ints = {0, -1, 65_536})
    void invalidServerPortIsRejected(final int port) {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new BuildSettings(BuildTool.MAVEN, 25, Packaging.JAR, false, port))
                .withMessageContaining("serverPort");
    }

    @Test
    void theShortConstructorUsesNoContainers() {
        assertThat(new BuildSettings(BuildTool.MAVEN, 25, Packaging.JAR, false, 8080).container())
                .isEqualTo(ContainerRuntime.NONE);
    }

    @Test
    void aMissingContainerMeansNone() {
        assertThat(new BuildSettings(BuildTool.MAVEN, 25, Packaging.JAR, false, 8080, null).container())
                .isEqualTo(ContainerRuntime.NONE);
    }

    @Test
    void theChosenContainerIsKept() {
        assertThat(new BuildSettings(BuildTool.MAVEN, 25, Packaging.JAR, false, 8080, ContainerRuntime.PODMAN)
                .container()).isEqualTo(ContainerRuntime.PODMAN);
    }

    // ── Forma de exponer las APIs ────────────────────────────────────

    @Test
    void theShorterConstructorsUseRest() {
        assertThat(new BuildSettings(BuildTool.MAVEN, 25, Packaging.JAR, false, 8080).apiStyle())
                .isEqualTo(ApiStyle.REST);
        assertThat(new BuildSettings(BuildTool.MAVEN, 25, Packaging.JAR, false, 8080, ContainerRuntime.DOCKER)
                .apiStyle()).isEqualTo(ApiStyle.REST);
    }

    @Test
    void aMissingApiStyleMeansRest() {
        assertThat(new BuildSettings(BuildTool.MAVEN, 25, Packaging.JAR, false, 8080, null, null).apiStyle())
                .isEqualTo(ApiStyle.REST);
    }

    @ParameterizedTest
    @EnumSource(ApiStyle.class)
    void anyApiStyleWorksWithSpringMvc(final ApiStyle style) {
        assertThat(new BuildSettings(BuildTool.MAVEN, 25, Packaging.JAR, false, 8080, null, style).apiStyle())
                .isEqualTo(style);
    }

    @ParameterizedTest
    @EnumSource(value = ApiStyle.class, names = {"SOAP", "REST_AND_SOAP"})
    void soapIsRejectedInAReactiveProject(final ApiStyle style) {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new BuildSettings(BuildTool.MAVEN, 25, Packaging.JAR, true, 8080, null, style))
                .withMessageContaining("Spring Web Services")
                .withMessageContaining("Reactivo");
    }

    @Test
    void restWorksInAReactiveProject() {
        assertThat(new BuildSettings(BuildTool.MAVEN, 25, Packaging.JAR, true, 8080, null, ApiStyle.REST)
                .reactive()).isTrue();
    }
}