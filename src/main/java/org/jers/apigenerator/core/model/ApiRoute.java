package org.jers.apigenerator.core.model;

/**
 * Ruta que expondrá la API generada para una entidad.
 *
 * @param httpMethod    método HTTP, por ejemplo {@code GET}
 * @param path          ruta completa, por ejemplo {@code /clientes/{id}}
 * @param successStatus código HTTP si sale bien
 * @param description   qué hace, por ejemplo {@code Buscar por email}
 * @param sourceId      id interno del atributo de una búsqueda o de la
 *                      relación de un sub‑recurso; {@code null} en las operaciones
 */
public record ApiRoute(String httpMethod, String path, int successStatus, String description, String sourceId) {
}