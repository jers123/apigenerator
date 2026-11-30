package org.jers.apigenerator.infrastructure.security;

import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.core.security.SecurityCatalog;
import org.jers.apigenerator.core.security.SecurityMechanism;
import org.jers.apigenerator.core.security.SecurityRole;
import org.jers.apigenerator.infrastructure.storage.JsonFileStoreFactory;
import org.jers.apigenerator.testsupport.TestSecurityCatalogs;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.ClassPathResource;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

class JsonSecurityCatalogRepositoryTest {

    /** Archivo de la versión 1: HTTP Basic con el starter de la base y un extra propio del usuario. */
    private static final String VERSION_1 = """
            {"mechanisms": [
              {"id": "http-basic", "name": "HTTP Basic", "description": "", "role": "API_AUTHENTICATION",
               "reactiveSupported": true, "requiresIssuer": false, "managesUsers": true, "conflictsWith": [],
               "dependencies": [
                 {"name": "Spring Security", "groupId": "org.springframework.boot",
                  "artifactId": "spring-boot-starter-security", "kind": "LIBRARY",
                  "mavenScope": "COMPILE", "gradleScope": "IMPLEMENTATION", "includedByDefault": true},
                 {"name": "Mi extra", "groupId": "org.example", "artifactId": "mi-extra", "version": "1.0.0",
                  "kind": "LIBRARY", "mavenScope": "COMPILE", "gradleScope": "IMPLEMENTATION",
                  "includedByDefault": true}]}]}
            """;

    @TempDir
    private Path dataDir;

    private JsonSecurityCatalogRepository repository() {
        return new JsonSecurityCatalogRepository(new JsonFileStoreFactory(JsonMapper.builder().build(), dataDir),
                new ClassPathResource("defaults/security.json"));
    }

    /** Dependencias de la base y de todos los métodos. */
    private static List<Dependency> allDependencies(final SecurityCatalog catalog) {
        return Stream.concat(catalog.base().stream(),
                catalog.mechanisms().stream().flatMap(mechanism -> mechanism.dependencies().stream())).toList();
    }

    @Test
    void firstRunCopiesTheFactoryBaseAndMechanisms() {
        SecurityCatalog catalog = repository().catalog();

        assertThat(dataDir.resolve(JsonSecurityCatalogRepository.FILE_NAME)).exists();
        assertThat(catalog.base()).extracting(Dependency::artifactId)
                .containsExactly("spring-boot-starter-security", "spring-boot-starter-security-test");
        assertThat(catalog.mechanisms()).extracting(SecurityMechanism::id).containsExactly(
                "http-basic", "api-key", "jwt", "oauth2-resource-server", "form-login", "oidc-login",
                "method-security", "cors", "authorization-server");
    }

    @Test
    void factoryMechanismsOnlyHaveTheirOwnExtras() {
        SecurityCatalog catalog = repository().catalog();
        Set<String> base = catalog.base().stream().map(Dependency::coordinates).collect(Collectors.toSet());

        assertThat(catalog.mechanisms())
                .flatExtracting(SecurityMechanism::dependencies)
                .extracting(Dependency::coordinates)
                .noneMatch(base::contains);
        assertThat(catalog.findMechanism("http-basic").orElseThrow().dependencies()).isEmpty();
        assertThat(catalog.findMechanism("jwt").orElseThrow().dependencies()).extracting(Dependency::artifactId)
                .containsExactly("spring-boot-starter-security-oauth2-resource-server");
    }

    @Test
    void factoryDependenciesUseTheSpringBoot4StarterNames() {
        assertThat(allDependencies(repository().catalog()))
                .extracting(Dependency::artifactId)
                .noneMatch(artifactId -> artifactId.startsWith("spring-boot-starter-oauth2-"));
    }

    @Test
    void factoryDependenciesLeaveTheirVersionToTheParent() {
        assertThat(allDependencies(repository().catalog()))
                .allSatisfy(dependency -> assertThat(dependency.followsSpringBootVersion())
                        .as("%s", dependency.coordinates()).isTrue());
    }

    @Test
    void theAuthorizationServerIsTheOnlyOneThatIsNotReactive() {
        assertThat(repository().catalog().mechanisms())
                .filteredOn(mechanism -> !mechanism.reactiveSupported())
                .extracting(SecurityMechanism::role)
                .containsExactly(SecurityRole.AUTHORIZATION_SERVER);
    }

    @Test
    void aVersion1FileGetsTheBaseAndLosesItFromEveryMechanism() throws IOException {
        Path file = dataDir.resolve(JsonSecurityCatalogRepository.FILE_NAME);
        Files.writeString(file, VERSION_1);

        SecurityCatalog migrated = repository().catalog();

        assertThat(migrated.base()).extracting(Dependency::artifactId)
                .containsExactly("spring-boot-starter-security", "spring-boot-starter-security-test");
        assertThat(migrated.findMechanism("http-basic").orElseThrow().dependencies())
                .extracting(Dependency::artifactId).containsExactly("mi-extra");
        assertThat(Files.readString(file)).contains("schemaVersion");
        assertThat(repository().catalog()).isEqualTo(migrated);
    }

    @Test
    void theFactoryCatalogSurvivesAWriteAndReadRoundTrip() {
        SecurityCatalog original = repository().catalog();

        repository().modify(catalog -> catalog);

        assertThat(repository().catalog()).isEqualTo(original);
    }

    @Test
    void aSavedChangeSurvivesARestart() {
        repository().modify(catalog -> TestSecurityCatalogs.small());

        assertThat(repository().catalog()).isEqualTo(TestSecurityCatalogs.small());
    }
}