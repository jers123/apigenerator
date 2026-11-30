package org.jers.apigenerator.core.security;

import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.core.common.DomainValidationException;
import org.jers.apigenerator.core.common.Preconditions;

import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Método de seguridad que el usuario puede elegir para su proyecto.
 *
 * <p>Sus dependencias son solo las propias del método. Las comunes a todos,
 * como Spring Security y sus pruebas, están en la base del
 * {@link SecurityCatalog} y entran siempre que se elige algún método.</p>
 *
 * @param id                identificador estable, con formato slug
 * @param name              nombre visible
 * @param description       explicación breve; vacía si no se indica, nunca {@code null}
 * @param role              para qué sirve
 * @param dependencies      artefactos propios que agrega además de la base;
 *                          puede estar vacía, nunca {@code null}
 * @param reactiveSupported si funciona en proyectos reactivos (WebFlux)
 * @param requiresIssuer    si necesita un emisor de tokens: servidor propio o
 *                          proveedor externo
 * @param managesUsers      si el proyecto debe guardar usuarios: en memoria o
 *                          en base de datos
 * @param conflictsWith     ids de los métodos con los que no se puede combinar
 */
public record SecurityMechanism(
        String id,
        String name,
        String description,
        SecurityRole role,
        List<Dependency> dependencies,
        boolean reactiveSupported,
        boolean requiresIssuer,
        boolean managesUsers,
        Set<String> conflictsWith) {

    /**
     * Valida el método y protege sus colecciones.
     *
     * @throws NullPointerException      si falta el tipo o alguna dependencia es {@code null}
     * @throws DomainValidationException si el id o el nombre no son válidos,
     *                                   pide emisor sin poder hacerlo o
     *                                   declara un choque consigo mismo
     */
    public SecurityMechanism {
        Preconditions.requireSlug(id, "id");
        Preconditions.requireText(name, "name");
        description = description == null ? "" : description.strip();
        Objects.requireNonNull(role, "role es obligatorio");
        dependencies = dependencies == null ? List.of() : List.copyOf(dependencies);
        if (requiresIssuer && !role.mayRequireIssuer()) {
            throw new DomainValidationException("El método '" + name + "' es de tipo " + role.getLabel()
                    + ": solo la autenticación de la API y el inicio de sesión pueden necesitar emisor de tokens");
        }
        conflictsWith = conflictsWith == null ? Set.of() : Set.copyOf(conflictsWith);
        if (conflictsWith.contains(id)) {
            throw new DomainValidationException("El método '" + id + "' no puede chocar consigo mismo");
        }
    }

    /**
     * Copia del método con otras dependencias propias.
     *
     * @param newDependencies nuevas dependencias propias
     * @return método igual en todo lo demás
     */
    public SecurityMechanism withDependencies(final List<Dependency> newDependencies) {
        return new SecurityMechanism(id, name, description, role, newDependencies, reactiveSupported,
                requiresIssuer, managesUsers, conflictsWith);
    }
}