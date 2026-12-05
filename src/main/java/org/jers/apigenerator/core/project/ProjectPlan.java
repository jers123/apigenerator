package org.jers.apigenerator.core.project;

import org.jers.apigenerator.core.common.Preconditions;
import org.jers.apigenerator.core.model.ModelIssue;
import org.jers.apigenerator.core.security.ResolvedSecurity;

import java.util.List;
import java.util.Objects;

/**
 * Todo lo necesario para generar un proyecto: lo que pidió el usuario, las
 * dependencias finales con sus versiones, la seguridad validada y los avisos
 * que no impiden generarlo.
 *
 * @param spec                 proyecto pedido por el usuario
 * @param springBootVersion    versión de Spring Boot, tomada del parent
 * @param dependencies         dependencias finales con su versión: las del
 *                             catálogo en su orden y, al final, las de seguridad
 * @param security             seguridad validada contra los catálogos
 * @param testDatabaseChanges  tipos SQL que cambian en la base de pruebas
 *                             porque su motor no tiene los de desarrollo
 * @param architectureWarnings avisos sobre la arquitectura elegida
 */
public record ProjectPlan(
        ProjectSpec spec,
        String springBootVersion,
        List<PlannedDependency> dependencies,
        ResolvedSecurity security,
        List<ModelIssue> testDatabaseChanges,
        List<ModelIssue> architectureWarnings) {

    /** Sufijo del artifactId del servidor de autorización generado. */
    static final String AUTHORIZATION_SERVER_SUFFIX = "-auth-server";

    /**
     * Valida el plan y protege sus listas.
     *
     * @throws NullPointerException si falta el proyecto, una lista o la seguridad
     * @throws org.jers.apigenerator.core.common.DomainValidationException si
     *         falta la versión de Spring Boot
     */
    public ProjectPlan {
        Objects.requireNonNull(spec, "spec es obligatorio");
        Preconditions.requireText(springBootVersion, "springBootVersion");
        dependencies = List.copyOf(Objects.requireNonNull(dependencies, "dependencies es obligatoria"));
        Objects.requireNonNull(security, "security es obligatoria");
        testDatabaseChanges = testDatabaseChanges == null ? List.of() : List.copyOf(testDatabaseChanges);
        architectureWarnings = architectureWarnings == null ? List.of() : List.copyOf(architectureWarnings);
    }

    /**
     * Crea un plan sin avisos de arquitectura.
     *
     * @param spec                proyecto pedido
     * @param springBootVersion   versión de Spring Boot
     * @param dependencies        dependencias finales
     * @param security            seguridad validada
     * @param testDatabaseChanges tipos SQL que cambian en la base de pruebas
     */
    public ProjectPlan(final ProjectSpec spec, final String springBootVersion,
                       final List<PlannedDependency> dependencies, final ResolvedSecurity security,
                       final List<ModelIssue> testDatabaseChanges) {
        this(spec, springBootVersion, dependencies, security, testDatabaseChanges, List.of());
    }

    /**
     * Crea un plan sin cambios de tipos en la base de pruebas ni avisos de arquitectura.
     *
     * @param spec              proyecto pedido
     * @param springBootVersion versión de Spring Boot
     * @param dependencies      dependencias finales
     * @param security          seguridad validada
     */
    public ProjectPlan(final ProjectSpec spec, final String springBootVersion,
                       final List<PlannedDependency> dependencies, final ResolvedSecurity security) {
        this(spec, springBootVersion, dependencies, security, List.of(), List.of());
    }

    /**
     * ArtifactId del segundo proyecto, el servidor de autorización.
     *
     * @return el artifactId del proyecto con {@value #AUTHORIZATION_SERVER_SUFFIX},
     *         o {@code null} si no se genera
     */
    public String authorizationServerArtifactId() {
        return security.generatesAuthorizationServer()
                ? spec.metadata().artifactId() + AUTHORIZATION_SERVER_SUFFIX
                : null;
    }
}