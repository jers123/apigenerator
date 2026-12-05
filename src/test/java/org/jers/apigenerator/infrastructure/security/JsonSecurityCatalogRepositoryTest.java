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
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

class JsonSecurityCatalogRepositoryTest {

    private static final JsonMapper MAPPER = JsonMapper.builder().build();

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

    /**
     * Archivo de la versión 2, sin {@code soapSupported}: dos métodos de
     * fábrica y dos creados por el usuario, uno de inicio de sesión y un complemento.
     */
    private static final String VERSION_2 = """
            {"schemaVersion": 2,
             "base": [{"name": "Spring Security", "groupId": "org.springframework.boot",
                       "artifactId": "spring-boot-starter-security", "kind": "LIBRARY",
                       "mavenScope": "COMPILE", "gradleScope": "IMPLEMENTATION", "includedByDefault": true}],
             "mechanisms": [
              {"id": "api-key", "name": "API Key", "description": "", "role": "API_AUTHENTICATION",
               "reactiveSupported": true, "requiresIssuer": false, "managesUsers": false, "conflictsWith": [],
               "dependencies": []},
              {"id": "form-login", "name": "Formulario con sesión", "description": "", "role": "BROWSER_LOGIN",
               "reactiveSupported": true, "requiresIssuer": false, "managesUsers": true, "conflictsWith": [],
               "dependencies": []},
              {"id": "mi-login", "name": "Mi login", "description": "", "role": "BROWSER_LOGIN",
               "reactiveSupported": true, "requiresIssuer": false, "managesUsers": true, "conflictsWith": [],
               "dependencies": []},
              {"id": "mi-filtro", "name": "Mi filtro", "description": "", "role": "ADD_ON",
               "reactiveSupported": true, "requiresIssuer": false, "managesUsers": false, "conflictsWith": [],
               "dependencies": []}]}
            """;

    @TempDir
    private Path dataDir;

    private JsonSecurityCatalogRepository repository() {
        return new JsonSecurityCatalogRepository(new JsonFileStoreFactory(MAPPER, dataDir),
                new ClassPathResource("defaults/security.json"));
    }

    private Path file() {
        return dataDir.resolve(JsonSecurityCatalogRepository.FILE_NAME);
    }

    @SuppressWarnings("unchecked")
    private Object writtenSchemaVersion() throws IOException {
        try (InputStream input = Files.newInputStream(file())) {
            return MAPPER.readValue(input, Map.class).get("schemaVersion");
        }
    }

    private static boolean soapOf(final SecurityCatalog catalog, final String id) {
        return catalog.findMechanism(id).orElseThrow().soapSupported();
    }

    /** Dependencias de la base y de todos los métodos. */
    private static List<Dependency> allDependencies(final SecurityCatalog catalog) {
        return Stream.concat(catalog.base().stream(),
                catalog.mechanisms().stream().flatMap(mechanism -> mechanism.dependencies().stream())).toList();
    }

    @Test
    void firstRunCopiesTheFactoryBaseAndMechanisms() throws IOException {
        SecurityCatalog catalog = repository().catalog();

        assertThat(file()).exists();
        assertThat(catalog.base()).extracting(Dependency::artifactId)
                .containsExactly("spring-boot-starter-security", "spring-boot-starter-security-test");
        assertThat(catalog.mechanisms()).extracting(SecurityMechanism::id).containsExactly(
                "http-basic", "api-key", "jwt", "oauth2-resource-server", "form-login", "oidc-login",
                "method-security", "cors", "authorization-server");
        assertThat(writtenSchemaVersion()).isEqualTo(JsonSecurityCatalogRepository.SCHEMA_VERSION);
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
    void onlyTheBrowserLoginsAndCorsAreForRestOnly() {
        assertThat(repository().catalog().mechanisms())
                .filteredOn(mechanism -> !mechanism.soapSupported())
                .extracting(SecurityMechanism::id)
                .containsExactly("form-login", "oidc-login", "cors");
    }

    @Test
    void aVersion1FileGetsTheBaseAndLosesItFromEveryMechanism() throws IOException {
        Files.writeString(file(), VERSION_1);

        SecurityCatalog migrated = repository().catalog();

        assertThat(migrated.base()).extracting(Dependency::artifactId)
                .containsExactly("spring-boot-starter-security", "spring-boot-starter-security-test");
        assertThat(migrated.findMechanism("http-basic").orElseThrow().dependencies())
                .extracting(Dependency::artifactId).containsExactly("mi-extra");
        assertThat(soapOf(migrated, "http-basic")).isTrue();
        assertThat(writtenSchemaVersion()).isEqualTo(JsonSecurityCatalogRepository.SCHEMA_VERSION);
        assertThat(repository().catalog()).isEqualTo(migrated);
    }

    @Test
    void aVersion2FileTakesTheFactorySoapValueOrTheOneOfItsRole() throws IOException {
        Files.writeString(file(), VERSION_2);

        SecurityCatalog migrated = repository().catalog();

        assertThat(soapOf(migrated, "api-key")).isTrue();
        assertThat(soapOf(migrated, "form-login")).isFalse();
        assertThat(soapOf(migrated, "mi-login")).isFalse();
        assertThat(soapOf(migrated, "mi-filtro")).isTrue();
        assertThat(migrated.base()).extracting(Dependency::artifactId).containsExactly("spring-boot-starter-security");
        assertThat(writtenSchemaVersion()).isEqualTo(JsonSecurityCatalogRepository.SCHEMA_VERSION);
    }

    @Test
    void theMigratedFileIsNotMigratedTwice() throws IOException {
        Files.writeString(file(), VERSION_2);
        repository().modify(catalog -> new SecurityCatalog(catalog.base(), catalog.mechanisms().stream()
                .map(mechanism -> mechanism.id().equals("mi-filtro") ? mechanism.withSoapSupported(false) : mechanism)
                .toList()));

        assertThat(soapOf(repository().catalog(), "mi-filtro")).isFalse();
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