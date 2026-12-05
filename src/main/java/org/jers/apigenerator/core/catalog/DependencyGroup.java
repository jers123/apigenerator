package org.jers.apigenerator.core.catalog;

import org.jers.apigenerator.core.common.DomainValidationException;
import org.jers.apigenerator.core.common.Preconditions;

import java.util.EnumSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Conjunto de artefactos que el usuario selecciona como una unidad; por
 * ejemplo, "Spring Data" agrupa JPA, R2DBC y sus starters de pruebas.
 *
 * <p>Es inmutable: la lista de artefactos se copia al construirse y no puede
 * modificarse. Lo que el usuario marca en pantalla no se guarda aquí, sino en
 * la selección del proyecto.</p>
 *
 * <p>En un grupo de categoría {@link DependencyCategory#GRADLE}, cada plugin
 * debe declarar su {@code gradlePluginId}, porque es lo que se escribe en el
 * bloque {@code plugins} de {@code build.gradle}.</p>
 *
 * <p>En un grupo de categoría {@link DependencyCategory#TEST}, cada librería
 * debe tener ámbito de prueba: {@code test} en Maven y
 * {@code testImplementation}, {@code testRuntimeOnly} o
 * {@code testCompileOnly} en Gradle. Los plugins y los BOM no tienen ámbito
 * y se aceptan. Los grupos de otras categorías pueden traer librerías de
 * prueba, como los starters de test de Spring.</p>
 *
 * @param id                identificador estable; no cambia aunque cambie el nombre
 * @param name              nombre visible en la interfaz; se puede renombrar
 * @param category          categoría que decide la sección y las reglas del grupo
 * @param dependencies      artefactos del grupo; nunca vacía ni modificable
 * @param selectedByDefault {@code true} si el grupo aparece marcado al abrir
 *                          la pantalla
 * @param requiresDatabase  {@code true} si sus artefactos necesitan una base
 *                          de datos para arrancar, como Spring Data JPA
 */
public record DependencyGroup(
        String id,
        String name,
        DependencyCategory category,
        List<Dependency> dependencies,
        boolean selectedByDefault,
        boolean requiresDatabase) {

    /** Configuraciones de Gradle que solo existen para las pruebas. */
    private static final Set<GradleScope> TEST_GRADLE_SCOPES = EnumSet.of(
            GradleScope.TEST_COMPILE_ONLY, GradleScope.TEST_IMPLEMENTATION, GradleScope.TEST_RUNTIME_ONLY);

    /**
     * Valida el grupo y protege su lista de artefactos.
     *
     * @throws DomainValidationException si el id o el nombre no son válidos,
     *                                   el grupo no tiene artefactos, es de
     *                                   Gradle y tiene un plugin sin id, o es
     *                                   de pruebas y tiene una librería sin
     *                                   ámbito de prueba
     * @throws NullPointerException      si la categoría, la lista o alguno de
     *                                   sus elementos es {@code null}
     */
    public DependencyGroup {
        Preconditions.requireSlug(id, "id");
        Preconditions.requireText(name, "name");
        Objects.requireNonNull(category, "category es obligatoria");
        Objects.requireNonNull(dependencies, "dependencies es obligatoria");
        if (dependencies.isEmpty()) {
            throw new DomainValidationException("El grupo '" + name + "' no tiene dependencias");
        }
        dependencies = List.copyOf(dependencies);
        if (category == DependencyCategory.GRADLE) {
            requireGradlePluginIds(name, dependencies);
        }
        if (category == DependencyCategory.TEST) {
            requireTestScopes(name, dependencies);
        }
    }

    /**
     * Crea un grupo que no necesita base de datos.
     *
     * @param id                identificador estable
     * @param name              nombre visible
     * @param category          categoría del grupo
     * @param dependencies      artefactos del grupo
     * @param selectedByDefault si aparece marcado al abrir la pantalla
     */
    public DependencyGroup(final String id, final String name, final DependencyCategory category,
                           final List<Dependency> dependencies, final boolean selectedByDefault) {
        this(id, name, category, dependencies, selectedByDefault, false);
    }

    /**
     * Verifica que todos los plugins de un grupo de Gradle tengan su id.
     *
     * @param name         nombre del grupo, para el mensaje
     * @param dependencies artefactos del grupo
     * @throws DomainValidationException nombrando el primer plugin sin id
     */
    private static void requireGradlePluginIds(final String name, final List<Dependency> dependencies) {
        for (Dependency dependency : dependencies) {
            if (dependency.kind() == DependencyKind.PLUGIN && dependency.gradlePluginId() == null) {
                throw new DomainValidationException("El plugin '" + dependency.name() + "' del grupo '" + name
                        + "' debe declarar gradlePluginId: es el id que se escribe en plugins { id '…' } "
                        + "de build.gradle");
            }
        }
    }

    /**
     * Verifica que todas las librerías de un grupo de pruebas tengan ámbito
     * de prueba en Maven y en Gradle.
     *
     * @param name         nombre del grupo, para el mensaje
     * @param dependencies artefactos del grupo
     * @throws DomainValidationException nombrando la primera librería que no lo cumple
     */
    private static void requireTestScopes(final String name, final List<Dependency> dependencies) {
        for (Dependency dependency : dependencies) {
            if (dependency.kind() == DependencyKind.LIBRARY
                    && (dependency.mavenScope() != MavenScope.TEST
                    || !TEST_GRADLE_SCOPES.contains(dependency.gradleScope()))) {
                throw new DomainValidationException("La librería '" + dependency.name() + "' del grupo '" + name
                        + "' es de pruebas: use mavenScope TEST y gradleScope testImplementation, "
                        + "testRuntimeOnly o testCompileOnly");
            }
        }
    }

    /**
     * Devuelve los artefactos que se incluyen siempre que el grupo está
     * seleccionado, sin aplicar reglas condicionales como la reactiva.
     *
     * @return lista inmutable, posiblemente vacía
     */
    public List<Dependency> defaultDependencies() {
        return dependencies.stream()
                .filter(Dependency::includedByDefault)
                .toList();
    }
}