package org.jers.apigenerator.application.project;

import org.jers.apigenerator.core.catalog.DependencyCatalogProvider;
import org.jers.apigenerator.core.common.DomainValidationException;
import org.jers.apigenerator.core.database.DatabaseEngine;
import org.jers.apigenerator.core.database.DatabaseEngineRepository;
import org.jers.apigenerator.core.project.ApiDependencyGroups;
import org.jers.apigenerator.core.project.ContainerDependencyGroups;
import org.jers.apigenerator.core.project.ModelDependencyGroups;
import org.jers.apigenerator.core.project.ProjectPlan;
import org.jers.apigenerator.core.project.ProjectPlanner;
import org.jers.apigenerator.core.project.ProjectSpec;
import org.jers.apigenerator.core.project.TestDependencyGroups;
import org.jers.apigenerator.core.security.IdentityProviderRepository;
import org.jers.apigenerator.core.security.SecurityCatalogRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Casos de uso del proyecto a generar: resolver sus motores, calcular su
 * plan e informar los grupos que agregan los contenedores, el estilo de las
 * pruebas y la forma de exponer las APIs.
 */
@Service
public class ProjectService {

    /** Fuente del catálogo vigente. */
    private final DependencyCatalogProvider catalogProvider;

    /** Motores de base de datos disponibles. */
    private final DatabaseEngineRepository engines;

    /** Métodos de seguridad disponibles. */
    private final SecurityCatalogRepository securityCatalog;

    /** Proveedores de identidad disponibles. */
    private final IdentityProviderRepository identityProviders;

    /** Grupos que el modelo agrega solo. */
    private final ModelDependencyGroups modelGroups;

    /** Grupos que los contenedores agregan solos. */
    private final ContainerDependencyGroups containerGroups;

    /** Grupos que el estilo de las pruebas agrega solo. */
    private final TestDependencyGroups testGroups;

    /** Grupos que dependen de la forma de exponer las APIs. */
    private final ApiDependencyGroups apiGroups;

    /**
     * Crea el servicio.
     *
     * @param catalogProvider     fuente del catálogo vigente
     * @param engines             motores de base de datos
     * @param securityCatalog     métodos de seguridad
     * @param identityProviders   proveedores de identidad
     * @param persistenceGroup    grupo de persistencia, de {@code app.model.persistence-group}
     * @param validationGroup     grupo de validación, de {@code app.model.validation-group}
     * @param dockerComposeGroup  grupo de Docker Compose, de {@code app.containers.docker-compose-group}
     * @param testcontainersGroup grupo de Testcontainers, de {@code app.containers.testcontainers-group}
     * @param suiteGroup          grupo de JUnit Platform Suite, de {@code app.tests.suite-group}
     * @param coverageGroup       grupo de JaCoCo, de {@code app.tests.coverage-group}
     * @param soapGroup           grupo de Spring Web Services, de {@code app.api.soap-group}
     * @param openApiGroup        grupo de SpringDoc OpenAPI, de {@code app.api.openapi-group}
     */
    public ProjectService(final DependencyCatalogProvider catalogProvider,
                          final DatabaseEngineRepository engines,
                          final SecurityCatalogRepository securityCatalog,
                          final IdentityProviderRepository identityProviders,
                          @Value("${app.model.persistence-group:spring-data}") final String persistenceGroup,
                          @Value("${app.model.validation-group:validation}") final String validationGroup,
                          @Value("${app.containers.docker-compose-group:docker-compose}")
                          final String dockerComposeGroup,
                          @Value("${app.containers.testcontainers-group:testcontainers}")
                          final String testcontainersGroup,
                          @Value("${app.tests.suite-group:junit-platform-suite}") final String suiteGroup,
                          @Value("${app.tests.coverage-group:jacoco}") final String coverageGroup,
                          @Value("${app.api.soap-group:spring-web-services}") final String soapGroup,
                          @Value("${app.api.openapi-group:springdoc-openapi}") final String openApiGroup) {
        this.catalogProvider = catalogProvider;
        this.engines = engines;
        this.securityCatalog = securityCatalog;
        this.identityProviders = identityProviders;
        this.modelGroups = new ModelDependencyGroups(persistenceGroup, validationGroup);
        this.containerGroups = new ContainerDependencyGroups(dockerComposeGroup, testcontainersGroup);
        this.testGroups = new TestDependencyGroups(suiteGroup, coverageGroup);
        this.apiGroups = new ApiDependencyGroups(soapGroup, openApiGroup);
    }

    /**
     * Busca el motor que el usuario eligió para una conexión.
     *
     * @param id id del motor
     * @return el motor
     * @throws DomainValidationException si no existe; es un dato inválido de
     *                                   la petición, no un recurso inexistente
     */
    public DatabaseEngine engine(final String id) {
        return engines.findById(id)
                .orElseThrow(() -> new DomainValidationException("No existe el motor de base de datos '" + id + "'"));
    }

    /**
     * Calcula el plan del proyecto con los catálogos vigentes.
     *
     * @param spec proyecto pedido por el usuario
     * @return plan con las dependencias finales, sus versiones y la seguridad
     */
    public ProjectPlan plan(final ProjectSpec spec) {
        return new ProjectPlanner(catalogProvider.catalog(), securityCatalog.catalog(), identityProviders.catalog(),
                modelGroups, containerGroups, testGroups, apiGroups).plan(spec);
    }

    /**
     * Grupos del catálogo que los contenedores agregan solos al proyecto.
     *
     * @return ids de los grupos de Docker Compose y de Testcontainers
     */
    public ContainerDependencyGroups containerGroups() {
        return containerGroups;
    }

    /**
     * Grupos del catálogo que el estilo de las pruebas agrega solo al proyecto.
     *
     * @return ids de los grupos de JUnit Platform Suite y de JaCoCo
     */
    public TestDependencyGroups testGroups() {
        return testGroups;
    }

    /**
     * Grupos del catálogo que dependen de la forma de exponer las APIs.
     *
     * @return ids de los grupos de Spring Web Services y de SpringDoc OpenAPI
     */
    public ApiDependencyGroups apiGroups() {
        return apiGroups;
    }
}