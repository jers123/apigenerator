package org.jers.apigenerator.core.project;

import org.jers.apigenerator.core.common.DomainValidationException;

import java.util.Collections;
import java.util.EnumSet;
import java.util.Optional;
import java.util.Set;

/**
 * Forma de escribir el código Java del proyecto generado.
 *
 * <p>Lo que no se elige lo decide el generador según la versión de Java y
 * las dependencias del proyecto generado: {@code Stream.toList()} siempre,
 * {@code getFirst()} desde Java 21, {@code _} en los {@code catch} desde
 * Java 25, y Lombok en las clases y entidades solo si el usuario eligió esa
 * dependencia.</p>
 *
 * @param dataClasses cómo se escriben las clases de datos; {@code null}
 *                    equivale a {@link DataClassStyle#RECORD}
 * @param features    características elegidas; {@code null} equivale a ninguna
 */
public record CodeStyle(DataClassStyle dataClasses, Set<JavaFeature> features) {

	/** Final de los mensajes de rechazo: dónde se corrige. */
	private static final String HOW_TO_FIX = ": desmárquela en «Estilo del código Java»";

	/**
	 * Completa los valores que faltan y protege las características.
	 *
	 * @throws NullPointerException si alguna característica es {@code null}
	 */
	public CodeStyle {
		dataClasses = dataClasses == null ? DataClassStyle.RECORD : dataClasses;
		features = features == null || features.isEmpty()
				? Collections.unmodifiableSet(EnumSet.noneOf(JavaFeature.class))
				: Collections.unmodifiableSet(EnumSet.copyOf(features));
	}

	/**
	 * Estilo de las peticiones que no lo traen: records y ninguna característica.
	 *
	 * @return estilo básico, válido con cualquier versión de Java
	 */
	public static CodeStyle basic() {
		return new CodeStyle(DataClassStyle.RECORD, null);
	}

	/**
	 * Verifica que cada característica elegida sirva para el proyecto.
	 *
	 * @param build   opciones de construcción: versión de Java, pila reactiva y contenedores
	 * @param javadoc si el proyecto lleva Javadoc
	 * @throws DomainValidationException con la primera, en el orden de
	 *                                   {@link JavaFeature}, que no sirve y el motivo
	 */
	public void requireFits(final BuildSettings build, final boolean javadoc) {
		for (JavaFeature feature : features) {
			problemOf(feature, build, javadoc).ifPresent(problem -> {
				throw new DomainValidationException(problem + HOW_TO_FIX);
			});
		}
	}

	/**
	 * Motivo por el que una característica no sirve para el proyecto.
	 *
	 * @param feature característica
	 * @param build   opciones de construcción
	 * @param javadoc si el proyecto lleva Javadoc
	 * @return el motivo, o vacío si sirve
	 */
	private static Optional<String> problemOf(final JavaFeature feature, final BuildSettings build,
											  final boolean javadoc) {
		String name = "«" + feature.getLabel() + "»";
		if (!feature.isAvailableIn(build.javaVersion())) {
			return Optional.of(name + " necesita Java " + feature.getMinJavaVersion() + " o superior, y el "
					+ "proyecto usa Java " + build.javaVersion());
		}
		return switch (feature) {
			case VIRTUAL_THREADS -> build.reactive()
					? Optional.of(name + " no aplica a un proyecto reactivo: WebFlux ya atiende muchas peticiones "
					+ "con pocos hilos")
					: Optional.empty();
			case MARKDOWN_JAVADOC -> javadoc
					? Optional.empty()
					: Optional.of(name + " necesita el Javadoc activado en Opciones");
			case CONTAINER_JVM -> build.container().enabled()
					? Optional.empty()
					: Optional.of(name + " se configura en la imagen del contenedor: elija Docker o Podman");
			default -> Optional.empty();
		};
	}
}