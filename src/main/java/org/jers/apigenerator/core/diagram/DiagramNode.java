package org.jers.apigenerator.core.diagram;

/**
 * Tabla o clase de un diagrama, con el elemento del modelo al que
 * corresponde; sirve para seleccionarlo al pulsarlo en la pantalla.
 *
 * @param name      identificador en el texto Mermaid, por ejemplo {@code cliente}
 * @param elementId id interno de la entidad o superclase
 */
public record DiagramNode(String name, String elementId) {
}