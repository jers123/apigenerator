package org.jers.apigenerator.core.catalog;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DependencyGroupTest {

    private static Dependency plugin(final String name, final String pluginId) {
        return new Dependency(name, "org.example", "plugin", null, DependencyKind.PLUGIN, null, null, pluginId,
                true, false);
    }

    private static Dependency scoped(final String name, final MavenScope mavenScope, final GradleScope gradleScope) {
        return new Dependency(name, "org.example", name.toLowerCase(), null, DependencyKind.LIBRARY,
                mavenScope, gradleScope, true, false);
    }

    @Test
    void emptyGroupIsRejected() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new DependencyGroup("vacio", "Vacío", DependencyCategory.OTHER, List.of(), false))
                .withMessageContaining("Vacío");
    }

    @ParameterizedTest
    @ValueSource(strings = {"Spring Web", "spring_web", "SpringWeb", "-web", "web-"})
    void invalidIdIsRejected(final String id) {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new DependencyGroup(id, "Spring Web", DependencyCategory.SPRING,
                        List.of(CatalogFixtures.library("Web")), false))
                .withMessageContaining("id");
    }

    @Test
    void groupIsNotAffectedByChangesToTheOriginalList() {
        List<Dependency> source = new ArrayList<>(List.of(CatalogFixtures.library("Web")));
        DependencyGroup group = new DependencyGroup("spring-web", "Spring Web", DependencyCategory.SPRING, source, true);

        source.add(CatalogFixtures.library("Otra"));

        assertThat(group.dependencies()).hasSize(1);
    }

    @Test
    void dependenciesCannotBeModifiedFromOutside() {
        DependencyGroup group = new DependencyGroup("spring-web", "Spring Web", DependencyCategory.SPRING,
                List.of(CatalogFixtures.library("Web")), true);

        assertThatThrownBy(() -> group.dependencies().add(CatalogFixtures.library("Otra")))
                .isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    void defaultDependenciesExcludeConditionalOnes() {
        Dependency jpa = CatalogFixtures.library("Data JPA");
        Dependency r2dbc = CatalogFixtures.reactiveLibrary("Data R2DBC");
        DependencyGroup group = new DependencyGroup("spring-data", "Spring Data", DependencyCategory.SPRING,
                List.of(jpa, r2dbc), false);

        assertThat(group.defaultDependencies()).containsExactly(jpa);
    }

    // ── Plugins de Gradle ────────────────────────────────────────────

    @Test
    void aGradleGroupAcceptsPluginsWithTheirId() {
        DependencyGroup group = new DependencyGroup("gradle", "Gradle", DependencyCategory.GRADLE,
                List.of(plugin("Boot", "org.springframework.boot"), CatalogFixtures.library("Launcher")), false);

        assertThat(group.dependencies()).extracting(Dependency::gradlePluginId)
                .containsExactly("org.springframework.boot", null);
    }

    @Test
    void aGradleGroupRejectsAPluginWithoutId() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new DependencyGroup("gradle", "Gradle", DependencyCategory.GRADLE,
                        List.of(plugin("Boot", "org.springframework.boot"), plugin("Management", null)), false))
                .withMessageContaining("Management")
                .withMessageContaining("gradlePluginId");
    }

    @Test
    void pluginsOutsideAGradleGroupDoNotNeedAnId() {
        DependencyGroup group = new DependencyGroup("maven", "Maven", DependencyCategory.MAVEN,
                List.of(plugin("Compiler", null)), true);

        assertThat(group.dependencies().getFirst().gradlePluginId()).isNull();
    }

    // ── Grupos de pruebas ────────────────────────────────────────────

    @Test
    void aTestGroupAcceptsTestLibrariesAndPlugins() {
        DependencyGroup group = new DependencyGroup("herramientas", "Herramientas", DependencyCategory.TEST, List.of(
                scoped("Mockito", MavenScope.TEST, GradleScope.TEST_IMPLEMENTATION),
                scoped("Launcher", MavenScope.TEST, GradleScope.TEST_RUNTIME_ONLY),
                scoped("Anotaciones", MavenScope.TEST, GradleScope.TEST_COMPILE_ONLY),
                plugin("JaCoCo", "jacoco")), false);

        assertThat(group.dependencies()).hasSize(4);
    }

    @Test
    void aTestGroupRejectsALibraryWithoutTheMavenTestScope() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new DependencyGroup("mockito", "Mockito", DependencyCategory.TEST,
                        List.of(scoped("Mockito", MavenScope.COMPILE, GradleScope.TEST_IMPLEMENTATION)), false))
                .withMessageContaining("Mockito")
                .withMessageContaining("mavenScope TEST");
    }

    @Test
    void aTestGroupRejectsALibraryWithoutAGradleTestScope() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new DependencyGroup("mockito", "Mockito", DependencyCategory.TEST,
                        List.of(scoped("Mockito", MavenScope.TEST, GradleScope.IMPLEMENTATION)), false))
                .withMessageContaining("testImplementation");
    }

    @Test
    void otherCategoriesStillAcceptTestLibrariesNextToRegularOnes() {
        DependencyGroup group = new DependencyGroup("spring-web", "Spring Web", DependencyCategory.SPRING, List.of(
                scoped("WebMVC", MavenScope.COMPILE, GradleScope.IMPLEMENTATION),
                scoped("WebMVC Test", MavenScope.TEST, GradleScope.TEST_IMPLEMENTATION)), true);

        assertThat(group.dependencies()).extracting(Dependency::mavenScope)
                .containsExactly(MavenScope.COMPILE, MavenScope.TEST);
    }
}