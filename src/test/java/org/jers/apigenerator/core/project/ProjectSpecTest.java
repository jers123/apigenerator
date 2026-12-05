package org.jers.apigenerator.core.project;

import org.jers.apigenerator.core.database.DatabaseEngine;
import org.jers.apigenerator.core.database.DatabaseKind;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.security.SecuritySelection;
import org.jers.apigenerator.core.selection.BuildTool;
import org.jers.apigenerator.core.selection.SelectionRequest;
import org.jers.apigenerator.testsupport.TestModels;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class ProjectSpecTest {

    /** PostgreSQL con módulo de Testcontainers, como el de fábrica. */
    private static final DatabaseEngine POSTGRESQL_WITH_MODULE = new DatabaseEngine("postgresql", "PostgreSQL",
            "postgresql-driver", false, 5432, "postgres", "jdbc:postgresql://{host}:{port}/{database}",
            DatabaseKind.RELATIONAL, true, null, "org.testcontainers:testcontainers-postgresql");

    private static ProjectSpec withVersions(final Map<String, String> versions) {
        return new ProjectSpec(ProjectFixtures.metadata(), ProjectFixtures.build(false), Set.of(), null, null,
                versions, ProjectFixtures.architecture(), ProjectFixtures.options());
    }

    private static ProjectSpec withDatabases(final DatabaseConnection database, final DatabaseConnection testDatabase,
                                             final boolean tests) {
        return new ProjectSpec(ProjectFixtures.metadata(), ProjectFixtures.build(false), Set.of(), database,
                testDatabase, Map.of(), ProjectFixtures.architecture(),
                new GenerationOptions(true, tests, ConfigFormat.PROPERTIES));
    }

    private static ProjectSpec withOptions(final GenerationOptions options, final DatabaseConnection database,
                                           final DomainModel model) {
        return new ProjectSpec(ProjectFixtures.metadata(), ProjectFixtures.build(false), Set.of(), database, null,
                Map.of(), ProjectFixtures.architecture(), options, SecuritySelection.none(), model);
    }

    private static ProjectSpec containerized(final ContainerRuntime container, final DatabaseConnection database,
                                             final DatabaseConnection testDatabase) {
        return new ProjectSpec(ProjectFixtures.metadata(),
                new BuildSettings(BuildTool.MAVEN, 25, Packaging.JAR, false, 8080, container), Set.of(), database,
                testDatabase, Map.of(), ProjectFixtures.architecture(), ProjectFixtures.options());
    }

    private static ProjectSpec withStyle(final BuildSettings build, final JavaFeature... features) {
        return new ProjectSpec(ProjectFixtures.metadata(), build, Set.of(), null, null, Map.of(),
                ProjectFixtures.architecture(), new GenerationOptions(true, true, ConfigFormat.YAML, null, null,
                new CodeStyle(DataClassStyle.RECORD, Set.of(features))));
    }

    private static ProjectSpec withTestStyle(final DatabaseConnection database, final DomainModel model,
                                             final TestFeature... features) {
        return withOptions(new GenerationOptions(true, true, ConfigFormat.YAML, null, null, null,
                new TestStyle(Set.of(features))), database, model);
    }

    private static DatabaseConnection postgresWithModule() {
        return new DatabaseConnection(POSTGRESQL_WITH_MODULE, "localhost", 5432, "clientes", "postgres", "secreto");
    }

    private static GenerationOptions diagrams(final DiagramKind... kinds) {
        return new GenerationOptions(true, true, ConfigFormat.YAML, Set.of(kinds), null);
    }

    private static GenerationOptions postman() {
        return new GenerationOptions(true, true, ConfigFormat.YAML, null, new PostmanOptions(true, true, true));
    }

    @Test
    void databaseDriversAreAddedToTheDependencySelection() {
        SelectionRequest request = ProjectFixtures.spec(ProjectFixtures.postgres(), ProjectFixtures.h2())
                .selectionRequest();

        assertThat(request.groupIds()).containsExactlyInAnyOrder("spring-web", "postgresql-driver", "h2-database");
    }

    @Test
    void withoutDatabasesOnlyTheChosenGroupsAreRequested() {
        SelectionRequest request = ProjectFixtures.spec(null, null).selectionRequest();

        assertThat(request.groupIds()).containsExactly("spring-web");
    }

    @Test
    void selectionCarriesBuildToolAndReactiveMode() {
        ProjectSpec spec = new ProjectSpec(ProjectFixtures.metadata(), ProjectFixtures.build(true),
                Set.of(), null, null, Map.of(), ProjectFixtures.architecture(), ProjectFixtures.options());

        assertThat(spec.selectionRequest().buildTool()).isEqualTo(BuildTool.MAVEN);
        assertThat(spec.selectionRequest().reactive()).isTrue();
    }

    @Test
    void databasesListsDevelopmentThenTest() {
        assertThat(ProjectFixtures.spec(ProjectFixtures.postgres(), ProjectFixtures.h2()).databases())
                .extracting(connection -> connection.engine().id())
                .containsExactly("postgresql", "h2");
        assertThat(ProjectFixtures.spec(ProjectFixtures.postgres(), null).databases())
                .extracting(connection -> connection.engine().id())
                .containsExactly("postgresql");
    }

    @Test
    void dependencyGroupsCannotBeChangedFromOutside() {
        Set<String> groupIds = new HashSet<>(Set.of("spring-web"));
        ProjectSpec spec = new ProjectSpec(ProjectFixtures.metadata(), ProjectFixtures.build(false),
                groupIds, null, null, Map.of(), ProjectFixtures.architecture(), ProjectFixtures.options());

        groupIds.add("lombok");

        assertThat(spec.dependencyGroupIds()).containsExactly("spring-web");
    }

    @Test
    void aTestDatabaseNeedsADevelopmentDatabase() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withDatabases(null, ProjectFixtures.h2(), true))
                .withMessageContaining("base de desarrollo");
    }

    @Test
    void aTestDatabaseNeedsTestsThatUseIt() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withDatabases(ProjectFixtures.postgres(), ProjectFixtures.h2(), false))
                .withMessageContaining("pruebas de integración");
    }

    @Test
    void withoutADevelopmentDatabaseTheDataLivesInMemory() {
        ProjectSpec spec = withDatabases(null, null, true);

        assertThat(spec.persistence()).isEqualTo(Persistence.IN_MEMORY);
        assertThat(spec.testPersistence()).isEqualTo(Persistence.IN_MEMORY);
    }

    @Test
    void withADevelopmentDatabaseButNoTestDatabaseTheTestsWorkInMemory() {
        ProjectSpec spec = withDatabases(ProjectFixtures.postgres(), null, true);

        assertThat(spec.persistence()).isEqualTo(Persistence.DATABASE);
        assertThat(spec.testPersistence()).isEqualTo(Persistence.IN_MEMORY);
    }

    @Test
    void withATestDatabaseTheTestsUseIt() {
        assertThat(withDatabases(ProjectFixtures.postgres(), ProjectFixtures.h2(), true).testPersistence())
                .isEqualTo(Persistence.DATABASE);
    }

    @Test
    void withoutTestsThereIsNoTestPersistence() {
        assertThat(withDatabases(ProjectFixtures.postgres(), null, false).testPersistence())
                .isEqualTo(Persistence.NONE);
    }

    @Test
    void versionKeysMustBeGroupIdColonArtifactId() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withVersions(Map.of("lombok", "1.18.42")))
                .withMessageContaining("groupId:artifactId");
    }

    @Test
    void blankVersionsAreRejectedNamingTheArtifact() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withVersions(Map.of("org.projectlombok:lombok", " ")))
                .withMessageContaining("org.projectlombok:lombok");
    }

    @Test
    void versionsCannotBeChangedFromOutside() {
        Map<String, String> versions = new HashMap<>(Map.of("org.projectlombok:lombok", "1.18.42"));
        ProjectSpec spec = withVersions(versions);

        versions.put("com.google.code.gson:gson", "2.13.0");

        assertThat(spec.versionOverrides()).containsOnlyKeys("org.projectlombok:lombok");
    }

    @Test
    void withoutAModelTheProjectHasAnEmptyOne() {
        assertThat(withVersions(Map.of()).model()).isEqualTo(DomainModel.empty());
        assertThat(new ProjectSpec(ProjectFixtures.metadata(), ProjectFixtures.build(false), Set.of(), null, null,
                Map.of(), ProjectFixtures.architecture(), ProjectFixtures.options(), SecuritySelection.none(), null)
                .model()).isEqualTo(DomainModel.empty());
    }

    @Test
    void theModelIsKept() {
        DomainModel model = TestModels.clientsAndOrders();
        ProjectSpec spec = new ProjectSpec(ProjectFixtures.metadata(), ProjectFixtures.build(false), Set.of(), null,
                null, Map.of(), ProjectFixtures.architecture(), ProjectFixtures.options(), SecuritySelection.none(),
                model);

        assertThat(spec.model()).isSameAs(model);
    }

    // ── Diagramas y Postman ──────────────────────────────────────────

    @Test
    void theEntityRelationshipDiagramNeedsADevelopmentDatabase() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withOptions(diagrams(DiagramKind.ENTITY_RELATIONSHIP), null, null))
                .withMessageContaining("Entidad‑relación")
                .withMessageContaining("base de datos");

        assertThat(withOptions(diagrams(DiagramKind.ENTITY_RELATIONSHIP), ProjectFixtures.postgres(), null)
                .options().diagrams()).containsExactly(DiagramKind.ENTITY_RELATIONSHIP);
    }

    @Test
    void theOtherDiagramsDoNotNeedADatabase() {
        assertThat(withOptions(diagrams(DiagramKind.CLASS, DiagramKind.SEQUENCE, DiagramKind.PACKAGE), null, null)
                .options().diagrams()).hasSize(3);
    }

    @Test
    void thePostmanCollectionNeedsEntities() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withOptions(postman(), null, null))
                .withMessageContaining("Postman")
                .withMessageContaining("entidad");

        assertThat(withOptions(postman(), null, TestModels.clientsAndOrders()).options().postman().enabled())
                .isTrue();
    }

    // ── Contenedores ─────────────────────────────────────────────────

    @Test
    void dockerComposeNeedsAContainerAndADevelopmentDatabaseWithAServer() {
        assertThat(containerized(ContainerRuntime.DOCKER, ProjectFixtures.postgres(), null).usesDockerCompose())
                .isTrue();
        assertThat(containerized(ContainerRuntime.NONE, ProjectFixtures.postgres(), null).usesDockerCompose())
                .isFalse();
        assertThat(containerized(ContainerRuntime.PODMAN, ProjectFixtures.h2(), null).usesDockerCompose())
                .isFalse();
        assertThat(containerized(ContainerRuntime.PODMAN, null, null).usesDockerCompose()).isFalse();
    }

    @Test
    void testcontainersNeedsAContainerAndATestDatabaseWithAServerAndAModule() {
        assertThat(containerized(ContainerRuntime.DOCKER, postgresWithModule(), postgresWithModule())
                .usesTestcontainers()).isTrue();
        assertThat(containerized(ContainerRuntime.NONE, postgresWithModule(), postgresWithModule())
                .usesTestcontainers()).isFalse();
        assertThat(containerized(ContainerRuntime.DOCKER, postgresWithModule(), ProjectFixtures.h2())
                .usesTestcontainers()).isFalse();
        assertThat(containerized(ContainerRuntime.DOCKER, postgresWithModule(), ProjectFixtures.postgres())
                .usesTestcontainers()).as("motor de pruebas sin módulo").isFalse();
    }

    // ── Estilo del código Java ───────────────────────────────────────

    @Test
    void theCodeStyleMustFitTheBuild() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withStyle(new BuildSettings(BuildTool.MAVEN, 17, Packaging.JAR, false, 8080),
                        JavaFeature.SWITCH_PATTERNS))
                .withMessageContaining("Java 21");
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withStyle(ProjectFixtures.build(true), JavaFeature.VIRTUAL_THREADS))
                .withMessageContaining("reactivo");
    }

    @Test
    void aCodeStyleThatFitsIsKept() {
        assertThat(withStyle(ProjectFixtures.build(false), JavaFeature.SWITCH_PATTERNS, JavaFeature.VIRTUAL_THREADS)
                .options().codeStyle().features())
                .containsExactly(JavaFeature.SWITCH_PATTERNS, JavaFeature.VIRTUAL_THREADS);
    }

    // ── Estilo de las pruebas ────────────────────────────────────────

    @Test
    void theTestStyleMustFitTheModelAndTheDatabase() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withTestStyle(null, TestModels.clientsAndOrders(), TestFeature.ORDERED_INTEGRATION))
                .withMessageContaining("integración");
        assertThatIllegalArgumentException()
                .isThrownBy(() -> withTestStyle(ProjectFixtures.postgres(), null, TestFeature.ARGUMENT_CAPTOR))
                .withMessageContaining("entidad");
    }

    @Test
    void aTestStyleThatFitsIsKept() {
        assertThat(withTestStyle(ProjectFixtures.postgres(), TestModels.clientsAndOrders(),
                TestFeature.ORDERED_INTEGRATION, TestFeature.PARAMETERIZED, TestFeature.DEFAULT_TIME_ZONE)
                .options().testStyle().features())
                .containsExactly(TestFeature.ORDERED_INTEGRATION, TestFeature.PARAMETERIZED,
                        TestFeature.DEFAULT_TIME_ZONE);
    }

    @Test
    void optionsWithoutRequirementsWorkWithoutAModel() {
        assertThat(withTestStyle(null, null, TestFeature.DISPLAY_NAME, TestFeature.TAGS, TestFeature.SUITE,
                TestFeature.COVERAGE).options().testStyle().features()).hasSize(4);
    }
}