package org.jers.apigenerator.core.security;

import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.core.common.DomainValidationException;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Seguridad del proyecto ya validada contra los catálogos: los métodos
 * elegidos, el emisor de tokens, las dependencias base y lo que hay que generar.
 *
 * @param apiAuthentication   autenticación de la API, o {@code null}
 * @param browserLogin        inicio de sesión en navegador, o {@code null}
 * @param addOns              complementos, en el orden del catálogo
 * @param authorizationServer servidor de autorización propio que se genera
 *                            como segundo proyecto, o {@code null}
 * @param provider            proveedor externo que emite los tokens, o {@code null}
 * @param issuerUri           URL del emisor; {@code null} si no hay emisor o
 *                            si Spring Boot ya conoce al proveedor
 * @param base                dependencias comunes a todos los métodos, del catálogo
 */
public record ResolvedSecurity(
        SecurityMechanism apiAuthentication,
        SecurityMechanism browserLogin,
        List<SecurityMechanism> addOns,
        SecurityMechanism authorizationServer,
        IdentityProvider provider,
        String issuerUri,
        List<Dependency> base) {

    /**
     * Protege las listas y verifica que haya un solo emisor.
     *
     * @throws NullPointerException      si la lista de complementos es {@code null}
     * @throws DomainValidationException si hay servidor propio y proveedor a la vez
     */
    public ResolvedSecurity {
        addOns = List.copyOf(Objects.requireNonNull(addOns, "addOns es obligatoria"));
        base = base == null ? List.of() : List.copyOf(base);
        if (authorizationServer != null && provider != null) {
            throw new DomainValidationException("El emisor es el servidor propio o un proveedor, no ambos");
        }
    }

    /**
     * Crea la seguridad resuelta sin dependencias base.
     *
     * @param apiAuthentication   autenticación de la API, o {@code null}
     * @param browserLogin        inicio de sesión, o {@code null}
     * @param addOns              complementos
     * @param authorizationServer servidor propio, o {@code null}
     * @param provider            proveedor externo, o {@code null}
     * @param issuerUri           URL del emisor, o {@code null}
     */
    public ResolvedSecurity(final SecurityMechanism apiAuthentication, final SecurityMechanism browserLogin,
                            final List<SecurityMechanism> addOns, final SecurityMechanism authorizationServer,
                            final IdentityProvider provider, final String issuerUri) {
        this(apiAuthentication, browserLogin, addOns, authorizationServer, provider, issuerUri, List.of());
    }

    /**
     * Proyecto sin seguridad.
     *
     * @return seguridad vacía
     */
    public static ResolvedSecurity none() {
        return new ResolvedSecurity(null, null, List.of(), null, null, null);
    }

    /**
     * Métodos que van en el proyecto principal: API, login y complementos, en ese orden.
     *
     * @return lista inmutable, posiblemente vacía
     */
    public List<SecurityMechanism> mechanisms() {
        List<SecurityMechanism> all = new ArrayList<>();
        if (apiAuthentication != null) {
            all.add(apiAuthentication);
        }
        if (browserLogin != null) {
            all.add(browserLogin);
        }
        all.addAll(addOns);
        return List.copyOf(all);
    }

    /**
     * Indica si el proyecto tiene alguna autenticación.
     *
     * @return {@code true} si hay autenticación de la API o inicio de sesión
     */
    public boolean enabled() {
        return apiAuthentication != null || browserLogin != null;
    }

    /**
     * Indica si el proyecto principal debe guardar usuarios.
     *
     * @return {@code true} si algún método elegido los gestiona
     */
    public boolean managesUsers() {
        return mechanisms().stream().anyMatch(SecurityMechanism::managesUsers);
    }

    /**
     * Indica si se genera el servidor de autorización como segundo proyecto.
     *
     * @return {@code true} si el emisor es el servidor propio
     */
    public boolean generatesAuthorizationServer() {
        return authorizationServer != null;
    }

    /**
     * Artefactos que la seguridad agrega al proyecto principal: la base y las
     * dependencias propias de cada método elegido, sin repetir coordenadas. Sin
     * métodos no agrega nada. El servidor propio no aporta aquí: sus artefactos
     * van en el segundo proyecto.
     *
     * @return lista inmutable: primero la base y después cada método en el orden de {@link #mechanisms()}
     */
    public List<Dependency> dependencies() {
        List<SecurityMechanism> chosen = mechanisms();
        return chosen.isEmpty() ? List.of() : withBase(chosen);
    }

    /**
     * Artefactos del segundo proyecto, el servidor de autorización: la base y
     * sus dependencias propias, sin repetir coordenadas.
     *
     * @return lista inmutable, vacía si no se genera el servidor propio
     */
    public List<Dependency> authorizationServerDependencies() {
        return authorizationServer == null ? List.of() : withBase(List.of(authorizationServer));
    }

    /**
     * La base seguida de las dependencias propias de unos métodos, sin repetir.
     *
     * @param chosen métodos
     * @return lista inmutable en orden de aparición
     */
    private List<Dependency> withBase(final List<SecurityMechanism> chosen) {
        Map<String, Dependency> unique = new LinkedHashMap<>();
        base.forEach(dependency -> unique.putIfAbsent(dependency.coordinates(), dependency));
        chosen.forEach(mechanism -> mechanism.dependencies()
                .forEach(dependency -> unique.putIfAbsent(dependency.coordinates(), dependency)));
        return List.copyOf(unique.values());
    }
}