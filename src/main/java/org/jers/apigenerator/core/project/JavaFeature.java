package org.jers.apigenerator.core.project;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;

/**
 * Característica de Java que el usuario puede elegir para el código generado.
 * Cada una necesita una versión mínima; las que solo dependen de la versión
 * ({@code Stream.toList()}, {@code getFirst()}, {@code _} sin nombre) no se
 * eligen: el generador las usa siempre que la versión lo permite. Lo que está
 * en preview nunca se ofrece.
 */
@Getter
@RequiredArgsConstructor
public enum JavaFeature {

	/** Excepciones de dominio en una jerarquía {@code sealed}. */
	SEALED_EXCEPTIONS("Excepciones de dominio selladas (sealed)", Versions.JAVA_17),

	/** Text blocks en las {@code @Query} y en el SQL de las pruebas. */
	TEXT_BLOCKS("Text blocks en consultas y SQL", Versions.JAVA_17),

	/** {@code var} en las variables locales. */
	LOCAL_VAR("var en variables locales", Versions.JAVA_17),

	/** {@code switch} con patrones en los mappers y en el manejador de errores. */
	SWITCH_PATTERNS("Pattern matching en switch", Versions.JAVA_21),

	/** Virtual threads para atender las peticiones; no aplica a WebFlux. */
	VIRTUAL_THREADS("Virtual threads", Versions.JAVA_21),

	/** Javadoc con {@code ///} en Markdown; necesita el Javadoc activado. */
	MARKDOWN_JAVADOC("Javadoc en Markdown (///)", Versions.JAVA_25),

	/** Caché AOT y Compact Object Headers en la imagen; necesita contenedores. */
	CONTAINER_JVM("JVM optimizada en la imagen (caché AOT y Compact Object Headers)", Versions.JAVA_25);

	/** Nombre legible. */
	private final String label;

	/** Versión de Java desde la que es definitiva. */
	private final int minJavaVersion;

	/**
	 * Indica si se puede usar con una versión de Java.
	 *
	 * @param javaVersion versión del proyecto
	 * @return {@code true} si la versión es igual o mayor que la mínima
	 */
	public boolean isAvailableIn(final int javaVersion) {
		return javaVersion >= minJavaVersion;
	}

	/** Versiones LTS de Java que usan las características. */
	@NoArgsConstructor(access = AccessLevel.PRIVATE)
	private static final class Versions {

		/** Java 17, el mínimo de Spring Boot 4. */
		private static final int JAVA_17 = BuildSettings.MIN_JAVA_VERSION;

		/** Java 21. */
		private static final int JAVA_21 = 21;

		/** Java 25. */
		private static final int JAVA_25 = 25;
	}
}