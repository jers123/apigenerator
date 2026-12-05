package org.jers.apigenerator.web.project;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.jers.apigenerator.application.project.ProjectService;
import org.jers.apigenerator.core.project.ApiDependencyGroups;
import org.jers.apigenerator.core.project.ContainerDependencyGroups;
import org.jers.apigenerator.core.project.TestDependencyGroups;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * API REST del proyecto a generar.
 */
@RestController
@RequestMapping("/api/v1/projects")
@RequiredArgsConstructor
@Tag(name = "Proyecto", description = "Plan del proyecto a generar")
public class ProjectController {

    /** Casos de uso del proyecto. */
    private final ProjectService service;

    /**
     * Valida lo que eligió el usuario y devuelve el plan del proyecto.
     *
     * @param request datos del proyecto
     * @return plan con las dependencias finales, sus versiones y las URL JDBC
     */
    @PostMapping("/plan")
    @Operation(summary = "Calcula el plan del proyecto sin generarlo")
    public ProjectPlanResponse plan(@Valid @RequestBody final ProjectRequest request) {
        return ProjectPlanResponse.from(service.plan(request.toDomain(service::engine)));
    }

    /**
     * Grupos del catálogo que Docker o Podman agregan solos, para que la
     * pantalla de dependencias los muestre incluidos y bloqueados.
     *
     * @return ids de los grupos de Docker Compose y de Testcontainers
     */
    @GetMapping("/container-groups")
    @Operation(summary = "Grupos del catálogo que Docker o Podman agregan solos al proyecto")
    public ContainerDependencyGroups containerGroups() {
        return service.containerGroups();
    }

    /**
     * Grupos del catálogo que el estilo de las pruebas agrega solo, para que
     * la pantalla de dependencias los muestre incluidos y bloqueados.
     *
     * @return ids de los grupos de JUnit Platform Suite y de JaCoCo
     */
    @GetMapping("/test-groups")
    @Operation(summary = "Grupos del catálogo que el estilo de las pruebas agrega solo al proyecto")
    public TestDependencyGroups testGroups() {
        return service.testGroups();
    }

    /**
     * Grupos del catálogo que dependen de la forma de exponer las APIs, para
     * que la pantalla de dependencias incluya Spring Web Services con SOAP y
     * bloquee SpringDoc sin REST.
     *
     * @return ids de los grupos de Spring Web Services y de SpringDoc OpenAPI
     */
    @GetMapping("/api-groups")
    @Operation(summary = "Grupos del catálogo que dependen de la forma de exponer las APIs")
    public ApiDependencyGroups apiGroups() {
        return service.apiGroups();
    }
}