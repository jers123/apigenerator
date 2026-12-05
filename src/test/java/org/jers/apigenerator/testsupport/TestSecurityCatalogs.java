package org.jers.apigenerator.testsupport;

import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.core.catalog.DependencyKind;
import org.jers.apigenerator.core.catalog.GradleScope;
import org.jers.apigenerator.core.catalog.MavenScope;
import org.jers.apigenerator.core.security.SecurityCatalog;
import org.jers.apigenerator.core.security.SecurityMechanism;
import org.jers.apigenerator.core.security.SecurityRole;

import java.util.List;
import java.util.Set;

/** Catálogos de seguridad pequeños y predecibles para tests de cualquier capa. */
public final class TestSecurityCatalogs {

    private TestSecurityCatalogs() {
    }

    /**
     * Base con Spring Security y sus pruebas; HTTP Basic y OAuth2 Resource
     * Server (con emisor) para la API, formulario que choca con HTTP Basic,
     * CORS y servidor de autorización (no reactivo). El formulario y CORS
     * solo sirven a la API REST.
     */
    public static SecurityCatalog small() {
        return new SecurityCatalog(base(), List.of(
                mechanism("http-basic", "HTTP Basic", SecurityRole.API_AUTHENTICATION, false, Set.of()),
                mechanism("oauth2-resource-server", "OAuth2 Resource Server", SecurityRole.API_AUTHENTICATION, true,
                        Set.of()),
                mechanism("form-login", "Formulario", SecurityRole.BROWSER_LOGIN, false, Set.of("http-basic")),
                mechanism("cors", "CORS", SecurityRole.ADD_ON, false, Set.of()),
                mechanism("authorization-server", "Servidor propio", SecurityRole.AUTHORIZATION_SERVER, false,
                        Set.of())));
    }

    /** Dependencias base: Spring Security y Spring Security Test. */
    public static List<Dependency> base() {
        return List.of(starter(), library("Spring Security Test", "spring-boot-starter-security-test",
                MavenScope.TEST, GradleScope.TEST_IMPLEMENTATION));
    }

    /**
     * Método que repite el starter de la base entre sus dependencias, para
     * probar que no se duplica; solo el servidor de autorización no funciona
     * en reactivo, y el inicio de sesión y CORS no sirven para SOAP.
     */
    public static SecurityMechanism mechanism(final String id, final String name, final SecurityRole role,
                                              final boolean requiresIssuer, final Set<String> conflicts) {
        return new SecurityMechanism(id, name, "Descripción de " + name, role, List.of(starter()),
                role != SecurityRole.AUTHORIZATION_SERVER, requiresIssuer, false, conflicts,
                role.soapByDefault() && !"cors".equals(id));
    }

    private static Dependency starter() {
        return library("Spring Security", "spring-boot-starter-security", MavenScope.COMPILE,
                GradleScope.IMPLEMENTATION);
    }

    private static Dependency library(final String name, final String artifactId, final MavenScope mavenScope,
                                      final GradleScope gradleScope) {
        return new Dependency(name, "org.springframework.boot", artifactId, null, DependencyKind.LIBRARY,
                mavenScope, gradleScope, true, false);
    }
}