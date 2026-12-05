package org.jers.apigenerator.core.architecture;

import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.IssueSeverity;
import org.jers.apigenerator.core.model.ModelIssue;

import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/**
 * Avisos sobre la arquitectura elegida, según la sección 4 de
 * {@code 03-combinaciones-arquitectura-patrones.md}: las combinaciones
 * tóxicas de patrones y un estilo centrado en el dominio para muy pocas
 * entidades. No bloquean la generación. No tiene estado.
 */
public final class ArchitectureAdvisor {

	/** Ubicación legible de los avisos. */
	static final String LOCATION = "Arquitectura";

	/** Hasta cuántas entidades un estilo centrado en el dominio se considera excesivo. */
	private static final int FEW_ENTITIES = 3;

	/** Estilos que separan dominio, aplicación y adaptadores. */
	private static final Set<ArchitectureStyle> DOMAIN_CENTERED = EnumSet.of(
			ArchitectureStyle.HEXAGONAL, ArchitectureStyle.ONION, ArchitectureStyle.CLEAN);

	/** Constructor privado: clase de utilidades sin estado. */
	private ArchitectureAdvisor() {
	}

	/**
	 * Avisos de una arquitectura para un modelo.
	 *
	 * @param architecture arquitectura elegida, con sus patrones nativos
	 * @param model        modelo de dominio
	 * @return avisos, en orden: primero las combinaciones tóxicas, en el
	 *         orden del catálogo, y luego el del tamaño del modelo
	 */
	public static List<ModelIssue> check(final ArchitectureSpec architecture, final DomainModel model) {
		List<ModelIssue> warnings = new ArrayList<>();
		for (ToxicCombination toxic : ToxicCombination.detect(architecture)) {
			warnings.add(warning(toxic.getLabel() + ": " + toxic.getProblem() + ". Mejor: " + toxic.getRemedy()));
		}
		int entities = model.entities().size();
		if (DOMAIN_CENTERED.contains(architecture.style()) && entities > 0 && entities <= FEW_ENTITIES) {
			warnings.add(warning(architecture.style().getLabel() + " con " + entities
					+ (entities == 1 ? " entidad" : " entidades") + ": si solo hacen CRUD, son tres modelos y dos "
					+ "mapeos para leer una fila. Mejor: Package-by-feature (CRUD cohesionado)"));
		}
		return List.copyOf(warnings);
	}

	/**
	 * Aviso de arquitectura.
	 *
	 * @param message explicación
	 * @return aviso sin elemento del modelo
	 */
	private static ModelIssue warning(final String message) {
		return new ModelIssue(IssueSeverity.WARNING, null, LOCATION, message);
	}
}