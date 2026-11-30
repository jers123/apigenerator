package org.jers.apigenerator.core.diagram;

import java.util.List;
import java.util.Objects;

/**
 * Diagrama en texto Mermaid, con sus tablas o clases.
 *
 * @param source texto Mermaid, listo para dibujar
 * @param nodes  tablas o clases, en el orden en que aparecen
 */
public record Diagram(String source, List<DiagramNode> nodes) {

	/**
	 * Protege la lista.
	 *
	 * @throws NullPointerException si falta el texto
	 */
	public Diagram {
		Objects.requireNonNull(source, "source es obligatorio");
		nodes = nodes == null ? List.of() : List.copyOf(nodes);
	}
}