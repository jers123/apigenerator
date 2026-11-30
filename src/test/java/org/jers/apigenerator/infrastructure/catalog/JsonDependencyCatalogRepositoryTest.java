package org.jers.apigenerator.infrastructure.catalog;

import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.core.catalog.DependencyCatalog;
import org.jers.apigenerator.core.catalog.DependencyCategory;
import org.jers.apigenerator.core.catalog.DependencyGroup;
import org.jers.apigenerator.core.catalog.DependencyKind;
import org.jers.apigenerator.core.catalog.GradleScope;
import org.jers.apigenerator.core.catalog.MavenScope;
import org.jers.apigenerator.core.common.DomainValidationException;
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
    void aVersionOneFileGetsTheNewFactoryGroupsAtTheEndAndKeepsItsOwn() throws IOException {
        writeVersionOne(TestCatalogs.small());

        DependencyCatalog catalog = repository().catalog();

        assertThat(catalog.groups()).extracting(DependencyGroup::id).containsExactly(
                "maven", "gradle", "spring-web", "lombok", "postgresql", "docker-compose", "testcontainers");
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
}