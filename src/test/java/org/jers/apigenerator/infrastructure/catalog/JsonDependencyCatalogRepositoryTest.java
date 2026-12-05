package org.jers.apigenerator.infrastructure.catalog;

import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.core.catalog.DependencyCatalog;
import org.jers.apigenerator.core.catalog.DependencyCategory;
import org.jers.apigenerator.core.catalog.DependencyGroup;
import org.jers.apigenerator.core.catalog.DependencyKind;
import org.jers.apigenerator.core.catalog.GradleScope;
import org.jers.apigenerator.core.catalog.MavenScope;
import org.jers.apigenerator.core.common.DomainValidationException;
import org.jers.apigenerator.core.project.ApiDependencyGroups;
import org.jers.apigenerator.core.project.TestDependencyGroups;
import org.jers.apigenerator.infrastructure.storage.JsonFileStoreFactory;
import org.jers.apigenerator.testsupport.TestCatalogs;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatIllegalStateException;
import static org.assertj.core.api.Assertions.tuple;

class JsonDependencyCatalogRepositoryTest {

    private static final JsonMapper MAPPER = JsonMapper.builder().build();
    private static final Resource DEFAULTS = new ClassPathResource("catalog/dependency-catalog.json");

    @TempDir
    private Path dataDir;

    private JsonDependencyCatalogRepository repository(final Resource defaults) {
        return new JsonDependencyCatalogRepository(new JsonFileStoreFactory(MAPPER, dataDir), defaults);
    }

    private JsonDependencyCatalogRepository repository() {
        return repository(DEFAULTS);
    }

    private Path file() {
        return dataDir.resolve(JsonDependencyCatalogRepository.FILE_NAME);
    }

    /** Escribe un catálogo en el formato de la versión 1, sin schemaVersion. */
    private void writeVersionOne(final DependencyCatalog catalog) throws IOException {
        Files.createDirectories(dataDir);
        MAPPER.writeValue(file().toFile(), catalog);
    }

    /** Escribe un catálogo con la versión indicada. */
    private void writeVersion(final int version, final DependencyCatalog catalog) throws IOException {
        Files.createDirectories(dataDir);
        MAPPER.writeValue(file().toFile(), Map.of("schemaVersion", version, "groups", catalog.groups()));
    }

    /** Grupo de una herramienta de pruebas con una librería en los ámbitos indicados. */
    private static DependencyGroup testTool(final String id, final String name, final DependencyCategory category,
                                            final MavenScope mavenScope) {
        Dependency library = new Dependency(name, "org.example", id, null, DependencyKind.LIBRARY, mavenScope,
                mavenScope == MavenScope.TEST ? GradleScope.TEST_IMPLEMENTATION : GradleScope.IMPLEMENTATION,
                true, false);
        return new DependencyGroup(id, name, category, List.of(library), false);
    }

    private List<String> ids(final DependencyCatalog catalog) {
        return catalog.groups().stream().map(DependencyGroup::id).toList();
    }

    @SuppressWarnings("unchecked")
    private Object writtenSchemaVersion() throws IOException {
        try (InputStream input = Files.newInputStream(file())) {
            return MAPPER.readValue(input, Map.class).get("schemaVersion");
        }
    }

    @Test
    void firstRunCopiesTheFactoryCatalogToTheDataDir() {
        DependencyCatalog catalog = repository().catalog();

        assertThat(file()).exists();
        assertThat(catalog.findGroup("spring-web")).isPresent();
        assertThat(catalog.groupsIn(DependencyCategory.DATABASE))
                .extracting(DependencyGroup::id)
                .contains("h2-database", "postgresql-driver");
    }

    @Test
    void theFactoryCatalogHasTheContainerGroupsAndTheCurrentVersion() throws IOException {
        DependencyCatalog catalog = repository().catalog();

        assertThat(catalog.findGroup("docker-compose").orElseThrow().dependencies())
                .extracting(Dependency::artifactId).containsExactly("spring-boot-docker-compose");
        assertThat(catalog.findGroup("testcontainers").orElseThrow().dependencies())
                .extracting(Dependency::artifactId)
                .containsExactly("spring-boot-testcontainers", "testcontainers-junit-jupiter");
        assertThat(writtenSchemaVersion()).isEqualTo(JsonDependencyCatalogRepository.SCHEMA_VERSION);
    }

    @Test
    void theFactoryGradleGroupBringsTheDistributionAndBothPlugins() {
        DependencyGroup gradle = repository().catalog().findGroup("gradle").orElseThrow();

        assertThat(gradle.category()).isEqualTo(DependencyCategory.GRADLE);
        assertThat(gradle.dependencies())
                .extracting(Dependency::coordinates, Dependency::kind, Dependency::gradlePluginId)
                .containsExactly(
                        tuple("org.gradle:gradle", DependencyKind.BUILD_TOOL, null),
                        tuple("org.springframework.boot:spring-boot-gradle-plugin", DependencyKind.PLUGIN,
                                "org.springframework.boot"),
                        tuple("io.spring.gradle:dependency-management-plugin", DependencyKind.PLUGIN,
                                "io.spring.dependency-management"),
                        tuple("org.junit.platform:junit-platform-launcher", DependencyKind.LIBRARY, null));
        assertThat(gradle.dependencies()).filteredOn(Dependency::followsSpringBootVersion)
                .extracting(Dependency::artifactId).containsExactly("spring-boot-gradle-plugin");
    }

    @Test
    void theFactoryCatalogHasTheTestToolGroups() {
        DependencyCatalog catalog = repository().catalog();
        TestDependencyGroups groups = TestDependencyGroups.defaults();

        assertThat(catalog.findGroup(groups.suiteGroupId()).orElseThrow().dependencies())
                .extracting(Dependency::coordinates, Dependency::kind, Dependency::mavenScope, Dependency::version)
                .containsExactly(tuple("org.junit.platform:junit-platform-suite", DependencyKind.LIBRARY,
                        MavenScope.TEST, null));
        assertThat(catalog.findGroup(groups.coverageGroupId()).orElseThrow().dependencies())
                .extracting(Dependency::coordinates, Dependency::kind, Dependency::gradlePluginId)
                .containsExactly(tuple("org.jacoco:jacoco-maven-plugin", DependencyKind.PLUGIN, "jacoco"));
    }

    @Test
    void theFactoryTestGroupsAreTogetherBetweenOtherAndTheDrivers() {
        DependencyCatalog catalog = repository().catalog();
        List<String> ids = ids(catalog);

        assertThat(catalog.groupsIn(DependencyCategory.TEST)).extracting(DependencyGroup::id)
                .containsExactlyElementsOf(JsonDependencyCatalogRepository.TEST_GROUPS_IN_3);
        assertThat(ids.indexOf("mockito")).isEqualTo(ids.indexOf("springdoc-openapi") + 1);
        assertThat(ids.indexOf("h2-database")).isEqualTo(ids.indexOf("jacoco") + 1);
    }

    @Test
    void theFactorySpringWebServicesGroupFollowsSpringWebAndHasEverythingSoapNeeds() {
        DependencyCatalog catalog = repository().catalog();
        ApiDependencyGroups api = ApiDependencyGroups.defaults();
        List<String> ids = ids(catalog);

        DependencyGroup soap = catalog.findGroup(api.soapGroupId()).orElseThrow();
        assertThat(soap.category()).isEqualTo(DependencyCategory.SPRING);
        assertThat(ids.indexOf(api.soapGroupId())).isEqualTo(ids.indexOf("spring-web") + 1);
        assertThat(soap.dependencies())
                .extracting(Dependency::coordinates, Dependency::mavenScope, Dependency::version)
                .containsExactly(
                        tuple("org.springframework.boot:spring-boot-starter-webservices", MavenScope.COMPILE, null),
                        tuple("wsdl4j:wsdl4j", MavenScope.COMPILE, null),
                        tuple("org.glassfish.jaxb:jaxb-runtime", MavenScope.COMPILE, null),
                        tuple("org.springframework.boot:spring-boot-starter-webservices-test", MavenScope.TEST, null));
        assertThat(soap.dependencies()).noneMatch(Dependency::reactive);
        assertThat(catalog.findGroup(api.openApiGroupId())).isPresent();
    }

    @Test
    void springBootArtifactsLeaveTheirVersionToTheParent() {
        assertThat(repository().catalog().groups())
                .flatExtracting(DependencyGroup::dependencies)
                .filteredOn(d -> d.groupId().equals("org.springframework.boot"))
                .filteredOn(d -> d.kind() != DependencyKind.PARENT)
                .allSatisfy(d -> assertThat(d.hasExplicitVersion())
                        .as("%s no debe fijar versión: la gestiona el parent", d.coordinates())
                        .isFalse());
    }

    @Test
    void savedCatalogIsServedAtOnceAndSurvivesARestart() {
        JsonDependencyCatalogRepository repository = repository();

        repository.save(TestCatalogs.small());

        assertThat(repository.catalog()).isEqualTo(TestCatalogs.small());
        assertThat(repository().catalog()).isEqualTo(TestCatalogs.small());
    }

    @Test
    void theRealCatalogSurvivesAWriteAndReadRoundTrip() {
        DependencyCatalog original = repository().catalog();

        repository().save(original);

        assertThat(repository().catalog()).isEqualTo(original);
    }

    @Test
    void anInvalidSavedFileStopsStartupNamingTheFileAndTheCause() throws IOException {
        Files.writeString(file(), """
                {"groups": [{"id": "roto", "name": "Roto", "category": "OTHER", "dependencies": [
                  {"name": "Sin scopes", "groupId": "g", "artifactId": "a",
                   "kind": "LIBRARY", "includedByDefault": true}]}]}
                """);

        assertThatIllegalStateException()
                .isThrownBy(this::repository)
                .withMessageContaining(JsonDependencyCatalogRepository.FILE_NAME)
                .withMessageContaining("mavenScope");
    }

    @Test
    void aGradlePluginWithoutIdStopsStartupNamingTheFile() throws IOException {
        Files.writeString(file(), """
                {"schemaVersion": 2, "groups": [{"id": "gradle", "name": "Gradle", "category": "GRADLE",
                  "dependencies": [{"name": "Boot Plugin", "groupId": "org.springframework.boot",
                    "artifactId": "spring-boot-gradle-plugin", "kind": "PLUGIN", "includedByDefault": true}]}]}
                """);

        assertThatIllegalStateException()
                .isThrownBy(this::repository)
                .withMessageContaining(JsonDependencyCatalogRepository.FILE_NAME)
                .withMessageContaining("gradlePluginId");
    }

    @Test
    void aFileWithRepeatedGroupsStopsStartupNamingTheFile() throws IOException {
        Files.writeString(file(), """
                {"schemaVersion": 2, "groups": [
                  {"id": "gson", "name": "Gson", "category": "OTHER", "dependencies": [
                    {"name": "Gson", "groupId": "g", "artifactId": "a", "kind": "PLUGIN"}]},
                  {"id": "gson", "name": "Otro", "category": "OTHER", "dependencies": [
                    {"name": "Gson", "groupId": "g", "artifactId": "a", "kind": "PLUGIN"}]}]}
                """);

        assertThatIllegalStateException()
                .isThrownBy(this::repository)
                .withMessageContaining(JsonDependencyCatalogRepository.FILE_NAME)
                .withMessageContaining("gson");
    }

    @Test
    void missingFactoryCatalogStopsStartupWithClearMessage() {
        assertThatIllegalStateException()
                .isThrownBy(() -> repository(new ClassPathResource("catalog/no-existe.json")))
                .withMessageContaining("no-existe.json");
    }

    @Test
    void modifyAppliesTheChangeAndPersistsIt() {
        JsonDependencyCatalogRepository repository = repository();
        repository.save(TestCatalogs.small());

        DependencyCatalog result = repository.modify(
                catalog -> new DependencyCatalog(catalog.groups().subList(0, 2)));

        assertThat(result.groups()).extracting(DependencyGroup::id).containsExactly("maven", "gradle");
        assertThat(repository().catalog()).isEqualTo(result);
    }

    @Test
    void aFailingChangeLeavesTheCatalogAndTheFileUntouched() throws IOException {
        JsonDependencyCatalogRepository repository = repository();
        String before = Files.readString(file());
        DependencyCatalog current = repository.catalog();

        assertThatIllegalArgumentException().isThrownBy(() -> repository.modify(catalog -> {
            throw new DomainValidationException("rechazado");
        }));

        assertThat(repository.catalog()).isSameAs(current);
        assertThat(Files.readString(file())).isEqualTo(before);
    }

    // ── Migración ────────────────────────────────────────────────────

    @Test
    void aVersionOneFileGetsEveryNewFactoryGroupInItsPlace() throws IOException {
        writeVersionOne(TestCatalogs.small());

        DependencyCatalog catalog = repository().catalog();

        assertThat(ids(catalog)).containsExactly(
                "maven", "gradle", "spring-web", "spring-web-services", "lombok", "testcontainers",
                "junit-platform-suite", "jacoco", "postgresql", "docker-compose");
        assertThat(catalog.groupsIn(DependencyCategory.TEST)).extracting(DependencyGroup::id)
                .containsExactly("testcontainers", "junit-platform-suite", "jacoco");
        assertThat(writtenSchemaVersion()).isEqualTo(JsonDependencyCatalogRepository.SCHEMA_VERSION);
    }

    @Test
    void aGroupWithTheSameNameIsNotAddedAgain() throws IOException {
        Dependency compose = new Dependency("Compose", "org.springframework.boot", "spring-boot-docker-compose",
                null, DependencyKind.LIBRARY, MavenScope.RUNTIME, GradleScope.DEVELOPMENT_ONLY, true, false);
        writeVersionOne(TestCatalogs.small().withGroupAdded(new DependencyGroup("mi-compose",
                "Docker Compose Support", DependencyCategory.OTHER, List.of(compose), false)));

        DependencyCatalog catalog = repository().catalog();

        assertThat(catalog.findGroup("docker-compose")).isEmpty();
        assertThat(catalog.findGroup("mi-compose")).isPresent();
        assertThat(catalog.findGroup("testcontainers")).isPresent();
    }

    @Test
    void theMigratedFileIsNotMigratedTwice() throws IOException {
        writeVersionOne(TestCatalogs.small());
        repository();
        String afterFirstStart = Files.readString(file());

        repository();

        assertThat(Files.readString(file())).isEqualTo(afterFirstStart);
    }

    @Test
    void aVersionTwoFileMovesItsTestGroupsToTestingAndAddsSuiteAndJacoco() throws IOException {
        writeVersion(2, TestCatalogs.small()
                .withGroupAdded(testTool("mockito", "Mockito", DependencyCategory.OTHER, MavenScope.TEST))
                .withGroupAdded(testTool("testcontainers", "Testcontainers", DependencyCategory.OTHER,
                        MavenScope.TEST)));

        DependencyCatalog catalog = repository().catalog();

        assertThat(ids(catalog)).containsExactly(
                "maven", "gradle", "spring-web", "spring-web-services", "lombok", "mockito", "testcontainers",
                "junit-platform-suite", "jacoco", "postgresql");
        assertThat(catalog.groupsIn(DependencyCategory.TEST)).hasSize(4);
        assertThat(catalog.findGroup("lombok").orElseThrow().category()).isEqualTo(DependencyCategory.OTHER);
        assertThat(writtenSchemaVersion()).isEqualTo(JsonDependencyCatalogRepository.SCHEMA_VERSION);
    }

    @Test
    void aTestGroupMovedByHandToAnotherCategoryStaysWhereItIs() throws IOException {
        writeVersion(2, TestCatalogs.small()
                .withGroupAdded(testTool("mockito", "Mockito", DependencyCategory.SPRING, MavenScope.TEST)));

        DependencyCatalog catalog = repository().catalog();

        assertThat(catalog.findGroup("mockito").orElseThrow().category()).isEqualTo(DependencyCategory.SPRING);
        assertThat(ids(catalog)).containsExactly(
                "maven", "gradle", "spring-web", "spring-web-services", "lombok", "junit-platform-suite", "jacoco",
                "postgresql", "mockito");
    }

    @Test
    void aTestGroupThatBreaksTheRuleStaysInOtherWithoutStoppingStartup() throws IOException {
        writeVersion(2, TestCatalogs.small()
                .withGroupAdded(testTool("mockito", "Mockito", DependencyCategory.OTHER, MavenScope.COMPILE)));

        DependencyCatalog catalog = repository().catalog();

        assertThat(catalog.findGroup("mockito").orElseThrow().category()).isEqualTo(DependencyCategory.OTHER);
        assertThat(catalog.groupsIn(DependencyCategory.TEST)).extracting(DependencyGroup::id)
                .containsExactly("junit-platform-suite", "jacoco");
    }

    @Test
    void aVersionTwoFileWithASuiteOfItsOwnNameDoesNotGetTheFactoryOne() throws IOException {
        writeVersion(2, TestCatalogs.small()
                .withGroupAdded(testTool("mi-suite", "JUnit Platform Suite", DependencyCategory.OTHER,
                        MavenScope.TEST)));

        DependencyCatalog catalog = repository().catalog();

        assertThat(catalog.findGroup("junit-platform-suite")).isEmpty();
        assertThat(catalog.findGroup("mi-suite").orElseThrow().category()).isEqualTo(DependencyCategory.OTHER);
        assertThat(catalog.findGroup("jacoco")).isPresent();
    }

    @Test
    void aVersionThreeFileGetsOnlySpringWebServicesRightAfterSpringWeb() throws IOException {
        writeVersion(3, TestCatalogs.small());

        DependencyCatalog catalog = repository().catalog();

        assertThat(ids(catalog)).containsExactly(
                "maven", "gradle", "spring-web", "spring-web-services", "lombok", "postgresql");
        assertThat(writtenSchemaVersion()).isEqualTo(JsonDependencyCatalogRepository.SCHEMA_VERSION);
    }

    @Test
    void withoutSpringWebTheSoapGroupGoesAtTheEnd() throws IOException {
        DependencyCatalog withoutWeb = new DependencyCatalog(TestCatalogs.small().groups().stream()
                .filter(group -> !group.id().equals("spring-web"))
                .toList());
        writeVersion(3, withoutWeb);

        DependencyCatalog catalog = repository().catalog();

        assertThat(ids(catalog)).containsExactly("maven", "gradle", "lombok", "postgresql", "spring-web-services");
    }

    @Test
    void aVersionThreeFileWithAGroupOfTheSameNameDoesNotGetTheFactoryOne() throws IOException {
        Dependency starter = new Dependency("WS", "org.springframework.boot", "spring-boot-starter-webservices",
                null, DependencyKind.LIBRARY, MavenScope.COMPILE, GradleScope.IMPLEMENTATION, true, false);
        writeVersion(3, TestCatalogs.small().withGroupAdded(new DependencyGroup("mi-ws", "Spring Web Services",
                DependencyCategory.SPRING, List.of(starter), false)));

        DependencyCatalog catalog = repository().catalog();

        assertThat(catalog.findGroup("spring-web-services")).isEmpty();
        assertThat(catalog.findGroup("mi-ws")).isPresent();
    }
}