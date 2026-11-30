package org.jers.apigenerator.core.security;

import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.testsupport.TestSecurityCatalogs;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SecurityCatalogTest {

    private static SecurityMechanism mechanism(final String id, final String name, final SecurityRole role,
                                               final Set<String> conflicts) {
        return TestSecurityCatalogs.mechanism(id, name, role, false, conflicts);
    }

    @Test
    void anEmptyCatalogIsValid() {
        SecurityCatalog empty = new SecurityCatalog(List.of());

        assertThat(empty.mechanisms()).isEmpty();
        assertThat(empty.base()).isEmpty();
    }

    @Test
    void theBaseCannotRepeatAnArtifact() {
        Dependency starter = TestSecurityCatalogs.base().getFirst();

        assertThatIllegalArgumentException()
                .isThrownBy(() -> new SecurityCatalog(List.of(starter, starter), List.of()))
                .withMessageContaining("spring-boot-starter-security");
    }

    @Test
    void changingTheBaseKeepsTheMechanismsAndChangingAMechanismKeepsTheBase() {
        SecurityCatalog catalog = TestSecurityCatalogs.small();

        SecurityCatalog onlyStarter = catalog.withBase(List.of(TestSecurityCatalogs.base().getFirst()));
        assertThat(onlyStarter.base()).hasSize(1);
        assertThat(onlyStarter.mechanisms()).isEqualTo(catalog.mechanisms());

        SecurityCatalog withApiKey = catalog
                .withMechanismAdded(mechanism("api-key", "API Key", SecurityRole.API_AUTHENTICATION, Set.of()));
        assertThat(withApiKey.base()).isEqualTo(catalog.base());
        assertThat(withApiKey.withMechanismReplaced(mechanism("cors", "CORS abierto", SecurityRole.ADD_ON, Set.of()))
                .base()).isEqualTo(catalog.base());
    }

    @Test
    void artifactsIncludeTheBaseAndEveryMechanism() {
        assertThat(TestSecurityCatalogs.small().artifacts()).containsExactlyInAnyOrder(
                "org.springframework.boot:spring-boot-starter-security",
                "org.springframework.boot:spring-boot-starter-security-test");
    }

    @Test
    void repeatedIdsAndNamesAreRejected() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new SecurityCatalog(List.of(
                        mechanism("cors", "CORS", SecurityRole.ADD_ON, Set.of()),
                        mechanism("cors", "Otro", SecurityRole.ADD_ON, Set.of()))))
                .withMessageContaining("cors");
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new SecurityCatalog(List.of(
                        mechanism("cors", "CORS", SecurityRole.ADD_ON, Set.of()),
                        mechanism("cors-2", "CORS", SecurityRole.ADD_ON, Set.of()))))
                .withMessageContaining("CORS");
    }

    @Test
    void aConflictWithAnUnknownMechanismIsRejectedNamingIt() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new SecurityCatalog(List.of(
                        mechanism("form-login", "Formulario", SecurityRole.BROWSER_LOGIN, Set.of("kerberos")))))
                .withMessageContaining("kerberos");
    }

    @Test
    void atMostOneAuthorizationServerIsAllowed() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new SecurityCatalog(List.of(
                        mechanism("server-a", "A", SecurityRole.AUTHORIZATION_SERVER, Set.of()),
                        mechanism("server-b", "B", SecurityRole.AUTHORIZATION_SERVER, Set.of()))))
                .withMessageContaining("Servidor de autorización");
    }

    @Test
    void conflictsCountInBothDirections() {
        SecurityCatalog catalog = TestSecurityCatalogs.small();

        assertThat(catalog.conflict("form-login", "http-basic")).isTrue();
        assertThat(catalog.conflict("http-basic", "form-login")).isTrue();
        assertThat(catalog.conflict("http-basic", "cors")).isFalse();
    }

    @Test
    void withRoleKeepsCatalogOrder() {
        assertThat(TestSecurityCatalogs.small().withRole(SecurityRole.API_AUTHENTICATION))
                .extracting(SecurityMechanism::id)
                .containsExactly("http-basic", "oauth2-resource-server");
    }

    @Test
    void anAddedMechanismGoesLastAndARepeatedIdFails() {
        SecurityCatalog next = TestSecurityCatalogs.small()
                .withMechanismAdded(mechanism("api-key", "API Key", SecurityRole.API_AUTHENTICATION, Set.of()));

        assertThat(next.mechanisms()).last().extracting(SecurityMechanism::id).isEqualTo("api-key");
        assertThatThrownBy(() -> next.withMechanismAdded(mechanism("api-key", "Otra", SecurityRole.ADD_ON, Set.of())))
                .isInstanceOf(DuplicateSecurityMechanismException.class);
    }

    @Test
    void aReplacedMechanismKeepsItsPositionAndAnUnknownOneFails() {
        SecurityCatalog next = TestSecurityCatalogs.small()
                .withMechanismReplaced(mechanism("cors", "CORS abierto", SecurityRole.ADD_ON, Set.of()));

        assertThat(next.mechanisms().get(3).name()).isEqualTo("CORS abierto");
        assertThatThrownBy(() -> next.withMechanismReplaced(mechanism("kerberos", "Kerberos", SecurityRole.ADD_ON,
                Set.of())))
                .isInstanceOf(SecurityMechanismNotFoundException.class);
    }

    @Test
    void replacingAMechanismCannotBreakAnotherOnesConflict() {
        SecurityCatalog catalog = TestSecurityCatalogs.small();

        assertThatIllegalArgumentException()
                .isThrownBy(() -> catalog.withMechanismReplaced(
                        mechanism("form-login", "Formulario", SecurityRole.BROWSER_LOGIN, Set.of("no-existe"))))
                .withMessageContaining("no-existe");
    }
}