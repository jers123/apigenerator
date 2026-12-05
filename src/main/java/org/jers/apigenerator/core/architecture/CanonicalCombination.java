package org.jers.apigenerator.core.architecture;

import lombok.Getter;

import java.util.Collections;
import java.util.EnumSet;
import java.util.Set;

/**
 * Combinación canónica de estilo y patrones, de la sección 3 de
 * {@code 03-combinaciones-arquitectura-patrones.md}. Sirve de punto de
 * partida en el paso Arquitectura: fija el estilo y marca sus patrones
 * opcionales; los nativos los agrega el estilo.
 *
 * <p>Solo están las que caben en un único proyecto: Microservicios e
 * Integración quedan fuera.</p>
 */
public enum CanonicalCombination {

	/** Capas con Transaction Script y Spring Data: lo que es la mayoría de los proyectos corporativos. */
	CRUD_ENTERPRISE("CRUD empresarial", "Capas + Transaction Script + Spring Data + DTO",
			"mantenimientos, catálogos, backoffices y reportes", ArchitectureStyle.LAYERED),

	/** Lo mismo que el CRUD empresarial, organizado por entidad. */
	CRUD_COHESIVE("CRUD cohesionado", "Package-by-feature + Transaction Script + visibilidad de paquete",
			"como el CRUD empresarial, pero para un proyecto que va a crecer; es la estructura que recomienda "
					+ "Spring Boot", ArchitectureStyle.PACKAGE_BY_FEATURE),

	/** Hexagonal con DDD táctico. */
	PROTECTED_DOMAIN("Dominio protegido", "Hexagonal + DDD táctico + Repository + Command/Use Case",
			"reglas de negocio reales, varios actores externos y vida larga", ArchitectureStyle.HEXAGONAL),

	/** Clean con un command bus que aplica comportamiento transversal. */
	USE_CASES_WITH_BUS("Casos de uso con bus", "Clean + CQRS ligero + Mediator (command bus)",
			"muchos casos de uso pequeños con validación, autorización, logging y transacción aplicados de "
					+ "forma uniforme", ArchitectureStyle.CLEAN,
			DesignPattern.CQRS, DesignPattern.MEDIATOR, DesignPattern.CHAIN_OF_RESPONSIBILITY,
			DesignPattern.STRATEGY),

	/** Una carpeta por caso de uso, con lectura y escritura separadas. */
	AUTONOMOUS_SLICES("Slices autónomos", "Vertical Slice + CQRS + REPR",
			"muchas funcionalidades distintas con poca lógica compartida", ArchitectureStyle.VERTICAL_SLICE),

	/** Módulos de negocio con eventos y outbox. */
	MODULAR_MONOLITH("Monolito modular", "Spring Modulith + hexagonal por módulo + Domain Events + Outbox",
			"varios subdominios claros en un solo despliegue, con la opción de extraer microservicios después",
			ArchitectureStyle.MODULITH);

	/** Nombre legible. */
	@Getter
	private final String label;

	/** Fórmula de la combinación, por ejemplo {@code Capas + Transaction Script + Spring Data + DTO}. */
	@Getter
	private final String formula;

	/** Cuándo conviene. */
	@Getter
	private final String whenToUse;

	/** Estilo que fija. */
	@Getter
	private final ArchitectureStyle style;

	/** Patrones opcionales que marca, en el orden del catálogo. */
	private final Set<DesignPattern> patterns;

	/**
	 * Declara una combinación y comprueba que sus patrones sean opcionales en su estilo.
	 *
	 * @param label     nombre legible
	 * @param formula   fórmula de la combinación
	 * @param whenToUse cuándo conviene
	 * @param style     estilo que fija
	 * @param patterns  patrones opcionales que marca
	 * @throws IllegalArgumentException si algún patrón no es opcional en el estilo
	 */
	CanonicalCombination(final String label, final String formula, final String whenToUse,
						 final ArchitectureStyle style, final DesignPattern... patterns) {
		Set<DesignPattern> chosen = EnumSet.noneOf(DesignPattern.class);
		for (DesignPattern pattern : patterns) {
			if (pattern.compatibilityWith(style) != Compatibility.COMPATIBLE) {
				throw new IllegalArgumentException(pattern.getLabel() + " no es opcional en " + style.getLabel()
						+ ": no puede formar parte de la combinación " + label);
			}
			chosen.add(pattern);
		}
		this.label = label;
		this.formula = formula;
		this.whenToUse = whenToUse;
		this.style = style;
		this.patterns = Collections.unmodifiableSet(chosen);
	}

	/**
	 * Patrones opcionales que marca la combinación.
	 *
	 * @return conjunto inmodificable, en el orden del catálogo
	 */
	public Set<DesignPattern> getPatterns() {
		return patterns;
	}
}