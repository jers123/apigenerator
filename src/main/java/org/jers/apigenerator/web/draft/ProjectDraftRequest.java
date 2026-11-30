package org.jers.apigenerator.web.draft;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.Map;

/**
 * Cuerpo de {@code POST /api/v1/projects} y {@code PUT /api/v1/projects/{id}}.
 *
 * @param name    nombre del borrador
 * @param request contenido del asistente, tal como está; puede estar incompleto
 */
public record ProjectDraftRequest(@NotBlank String name, @NotNull Map<String, Object> request) {
}