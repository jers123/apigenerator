package org.jers.apigenerator.core.architecture;

import lombok.Getter;

import java.util.Arrays;
import java.util.Collections;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/**
 * Combinación de patrones que funciona pero degrada el proyecto, de la
 * sección 4 de {@code 03-combinaciones-arquitectura-patrones.md}. No
 * bloquea: se avisa.
 *
 * <p>Aplica cuando el proyecto tiene todos sus patrones y al menos uno lo
 * eligió el usuario. Si el estilo ya los trae todos (como CQRS en Vertical
 * Slice), la combinación es la del estilo y no se avisa.</p>
 */
public enum ToxicCombination {

	/** Cuatro abstracciones para leer una fila. */
	PERSISTENCE_LASAGNA("Lasaña de persistencia",
			"Repository (DDD), Spring Data directo, Service Layer y Facade juntos son cuatro capas para leer "
					+ "una fila",
			"deja una sola abstracción de persistencia: Repository (DDD) o Spring Data directo, y quita Facade",
			DesignPattern.REPOSITORY, DesignPattern.SPRING_DATA_REPOSITORY, DesignPattern.SERVICE_LAYER,
			DesignPattern.FACADE),

	/** Dos modelos sin asimetría que los justifique. */
	CQRS_ON_CRUD("CQRS sobre un CRUD",
			"si las entidades solo leen y escriben registros, CQRS duplica los modelos sin una asimetría real "
					+ "que lo justifique",
			"un solo modelo, salvo que las lecturas y las escrituras sean muy distintas",
			DesignPattern.CQRS),

	/** Eventos, proyecciones y snapshots sin necesidad de reconstruir la historia. */
	EVENT_SOURCING_ON_CRUD("Event Sourcing sobre un CRUD",
			"versionado de eventos, proyecciones y snapshots sin una necesidad real de reconstruir la historia",
			"estado actual más auditoría (createdAt y updatedAt)",
			DesignPattern.EVENT_SOURCING);

	/** Nombre legible. */
	@Getter
	private final String label;

	/** Por qué falla. */
	@Getter
	private final String problem;

	/** Qué hacer en su lugar. */
	@Getter
	private final String remedy;

	/** Patrones que forman la combinación, en el orden del catálogo. */
	private final Set<DesignPattern> patterns;

	/**
	 * Declara una combinación tóxica.
	 *
	 * @param label    nombre legible
	 * @param problem  por qué falla
	 * @param remedy   qué hacer en su lugar
	 * @param patterns patrones que la forman
	 */
	ToxicCombination(final String label, final String problem, final String remedy,
					 final DesignPattern... patterns) {
		this.label = label;
		this.problem = problem;
		this.remedy = remedy;
		this.patterns = Collections.unmodifiableSet(EnumSet.copyOf(Arrays.asList(patterns)));
	}

	/**
	 * Patrones que forman la combinación.
	 *
	 * @return conjunto inmodificable, en el orden del catálogo
	 */
	public Set<DesignPattern> getPatterns() {
		return patterns;
	}

	/**
	 * Indica si la combinación aparece en un proyecto.
	 *
	 * @param style    estilo del proyecto
	 * @param included patrones del proyecto, nativos incluidos
	 * @return {@code true} si están todos sus patrones y no son todos nativos del estilo
	 */
	public boolean appliesTo(final ArchitectureStyle style, final Set<DesignPattern> included) {
		return included.containsAll(patterns) && !DesignPattern.nativeTo(style).containsAll(patterns);
	}

	/**
	 * Combinaciones tóxicas de una arquitectura.
	 *
	 * @param spec arquitectura elegida
	 * @return las que aparecen, en el orden del catálogo
	 */
	public static List<ToxicCombination> detect(final ArchitectureSpec spec) {
		return Arrays.stream(values()).filter(toxic -> toxic.appliesTo(spec.style(), spec.patterns())).toList();
	}
}