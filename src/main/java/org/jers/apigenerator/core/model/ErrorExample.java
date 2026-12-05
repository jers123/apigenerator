package org.jers.apigenerator.core.model;

import java.util.Map;

/**
 * Ejemplo de la respuesta de error que devolverá la API generada.
 *
 * @param label  caso, por ejemplo {@code Recurso no existe}
 * @param status código HTTP
 * @param body   cuerpo JSON, con los campos en el orden del DTO; los
 *               valores son textos, números, booleanos, listas, mapas o {@code null}
 */
public record ErrorExample(String label, int status, Map<String, Object> body) {
}