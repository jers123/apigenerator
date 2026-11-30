package org.jers.apigenerator.core.security;

import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.core.common.DomainValidationException;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

/**
 * Catálogo de seguridad: las dependencias base, que entran con cualquier
 * método, y los métodos con sus dependencias propias. Es inmutable y
 * garantiza una base sin artefactos repetidos, ids y nombres de métodos
 * únicos, choques que apuntan a métodos existentes y como máximo un servidor
 * de autorización.
 *
 * @param base       dependencias comunes a todos los métodos, como Spring
 *                   Security y sus pruebas; puede estar vacía
 * @param mechanisms métodos en el orden en que se muestran; puede estar vacía
 */
public record SecurityCatalog(List<Dependency> base, List<SecurityMechanism> mechanisms) {

    /**
     * Valida el catálogo y protege sus listas.
     *
     * @throws NullPointerException      si la lista de métodos o alguno de los
     *                                   elementos es {@code null}
     * @throws DomainValidationException si la base repite un artefacto, hay
     *                                   ids o nombres repetidos, un choque
     *                                   con un método inexistente o más de
     *                                   un servidor de autorización
     */
    public SecurityCatalog {
        base = base == null ? List.of() : List.copyOf(base);
        Set<String> coordinates = new HashSet<>();
        for (Dependency dependency : base) {
            if (!coordinates.add(dependency.coordinates())) {
                throw new DomainValidationException("Dependencia base de seguridad repetida: "
                        + dependency.coordinates());
            }
        }
        Objects.requireNonNull(mechanisms, "mechanisms es obligatoria");
        mechanisms = List.copyOf(mechanisms);
        Set<String> ids = new HashSet<>();
        Set<String> names = new HashSet<>();
        for (SecurityMechanism mechanism : mechanisms) {
            if (!ids.add(mechanism.id())) {
                throw new DomainValidationException("Id de método de seguridad repetido: " + mechanism.id());
            }
            if (!names.add(mechanism.name())) {
                throw new DomainValidationException("Nombre de método de seguridad repetido: " + mechanism.name());
            }
        }
        for (SecurityMechanism mechanism : mechanisms) {
            for (String other : mechanism.conflictsWith()) {
                if (!ids.contains(other)) {
                    throw new DomainValidationException("El método '" + mechanism.id()
                            + "' declara un choque con '" + other + "', que no existe");
                }
            }
        }
        long servers = mechanisms.stream().filter(m -> m.role() == SecurityRole.AUTHORIZATION_SERVER).count();
        if (servers > 1) {
            throw new DomainValidationException("Solo puede haber un método de tipo "
                    + SecurityRole.AUTHORIZATION_SERVER.getLabel() + ", pero hay " + servers);
        }
    }

    /**
     * Crea un catálogo sin dependencias base.
     *
     * @param mechanisms métodos en el orden en que se muestran
     */
    public SecurityCatalog(final List<SecurityMechanism> mechanisms) {
        this(List.of(), mechanisms);
    }

    /**
     * Busca un método por su id.
     *
     * @param id identificador del método
     * @return el método, o vacío si no existe
     */
    public Optional<SecurityMechanism> findMechanism(final String id) {
        return mechanisms.stream().filter(mechanism -> mechanism.id().equals(id)).findFirst();
    }

    /**
     * Devuelve los métodos de un tipo, en el orden del catálogo.
     *
     * @param role tipo a filtrar
     * @return lista inmutable, posiblemente vacía
     */
    public List<SecurityMechanism> withRole(final SecurityRole role) {
        return mechanisms.stream().filter(mechanism -> mechanism.role() == role).toList();
    }

    /**
     * Coordenadas de todas las librerías de seguridad: las de la base y las
     * de cada método.
     *
     * @return {@code groupId:artifactId} sin repetir, en orden de aparición
     */
    public Set<String> artifacts() {
        Set<String> all = new LinkedHashSet<>();
        base.forEach(dependency -> all.add(dependency.coordinates()));
        mechanisms.forEach(mechanism -> mechanism.dependencies()
                .forEach(dependency -> all.add(dependency.coordinates())));
        return Set.copyOf(all);
    }

    /**
     * Indica si dos métodos no se pueden combinar. El choque cuenta en los
     * dos sentidos, aunque solo uno de ellos lo declare.
     *
     * @param first  id de un método
     * @param second id del otro
     * @return {@code true} si alguno declara un choque con el otro
     */
    public boolean conflict(final String first, final String second) {
        return declares(first, second) || declares(second, first);
    }

    /**
     * Devuelve un catálogo nuevo con otras dependencias base y los mismos métodos.
     *
     * @param newBase dependencias base
     * @return catálogo nuevo, validado
     * @throws DomainValidationException si la base repite un artefacto
     */
    public SecurityCatalog withBase(final List<Dependency> newBase) {
        return new SecurityCatalog(Objects.requireNonNull(newBase, "newBase es obligatoria"), mechanisms);
    }

    /**
     * Devuelve un catálogo nuevo con el método agregado al final.
     *
     * @param mechanism método a agregar
     * @return catálogo nuevo, validado
     * @throws DuplicateSecurityMechanismException si ya existe uno con ese id
     * @throws DomainValidationException           si el nombre ya existe o el
     *                                             catálogo resultante no es válido
     */
    public SecurityCatalog withMechanismAdded(final SecurityMechanism mechanism) {
        Objects.requireNonNull(mechanism, "mechanism es obligatorio");
        if (findMechanism(mechanism.id()).isPresent()) {
            throw new DuplicateSecurityMechanismException(mechanism.id());
        }
        List<SecurityMechanism> next = new ArrayList<>(mechanisms);
        next.add(mechanism);
        return new SecurityCatalog(base, next);
    }

    /**
     * Devuelve un catálogo nuevo en el que el método con el mismo id se
     * reemplaza, conservando su posición.
     *
     * @param mechanism nueva versión del método
     * @return catálogo nuevo, validado
     * @throws SecurityMechanismNotFoundException si no existe uno con ese id
     * @throws DomainValidationException          si el catálogo resultante no es válido
     */
    public SecurityCatalog withMechanismReplaced(final SecurityMechanism mechanism) {
        Objects.requireNonNull(mechanism, "mechanism es obligatorio");
        if (findMechanism(mechanism.id()).isEmpty()) {
            throw new SecurityMechanismNotFoundException(mechanism.id());
        }
        return new SecurityCatalog(base, mechanisms.stream()
                .map(current -> current.id().equals(mechanism.id()) ? mechanism : current)
                .toList());
    }

    /**
     * Indica si un método declara un choque con otro.
     *
     * @param id    método que declara
     * @param other método mencionado
     * @return {@code true} si {@code id} existe y menciona a {@code other}
     */
    private boolean declares(final String id, final String other) {
        return findMechanism(id).map(mechanism -> mechanism.conflictsWith().contains(other)).orElse(false);
    }
}