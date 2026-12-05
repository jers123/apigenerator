package org.jers.apigenerator.core.project;

import org.jers.apigenerator.core.common.DomainValidationException;

import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.TreeMap;

/**
 * Reglas de versión de las herramientas de pruebas, que solo se pueden
 * aplicar cuando ya se conocen la versión final de Spring Boot y las de las
 * dependencias.
 *
 * <ul>
 *   <li>{@link TestFeature#DEFAULT_TIME_ZONE} usa {@code @DefaultTimeZone} y
 *       {@code @DefaultLocale}, que llegaron en JUnit 6.1; Spring Boot lo trae
 *       desde la 4.2.</li>
 *   <li>Una versión elegida de JaCoCo debe soportar la versión de Java del
 *       proyecto. Sin versión elegida se usa la última, que siempre sirve.</li>
 * </ul>
 */
public final class TestToolVersions {

	/** Primera versión de Spring Boot que trae JUnit 6.1. */
	public static final String TIME_ZONE_MIN_SPRING_BOOT = "4.2";

	/** groupId de los artefactos de JaCoCo. */
	public static final String JACOCO_GROUP_ID = "org.jacoco";

	/** Java 17. */
	private static final int JAVA_17 = BuildSettings.MIN_JAVA_VERSION;

	/** Java 21. */
	private static final int JAVA_21 = 21;

	/** Java 25. */
	private static final int JAVA_25 = 25;

	/** Java 26. */
	private static final int JAVA_26 = 26;

	/** Primera versión de JaCoCo que soporta cada versión de Java. */
	private static final NavigableMap<Integer, String> JACOCO_BY_JAVA = new TreeMap<>(Map.of(
			JAVA_17, "0.8.8",
			JAVA_21, "0.8.11",
			JAVA_25, "0.8.14",
			JAVA_26, "0.8.15"));

	/** Constructor privado: clase de utilidades sin estado. */
	private TestToolVersions() {
	}

	/**
	 * Verifica las reglas de versión de las herramientas de pruebas.
	 *
	 * @param style             estilo de las pruebas elegido
	 * @param springBootVersion versión final de Spring Boot
	 * @param javaVersion       versión de Java del proyecto
	 * @param dependencies      dependencias finales con su versión
	 * @throws DomainValidationException si la zona horaria se pide con un
	 *                                   Spring Boot anterior a la 4.2 o la
	 *                                   versión elegida de JaCoCo no soporta
	 *                                   la versión de Java
	 */
	public static void requireFits(final TestStyle style, final String springBootVersion, final int javaVersion,
								   final List<PlannedDependency> dependencies) {
		if (style.uses(TestFeature.DEFAULT_TIME_ZONE)
				&& compare(springBootVersion, TIME_ZONE_MIN_SPRING_BOOT) < 0) {
			throw new DomainValidationException("«" + TestFeature.DEFAULT_TIME_ZONE.getLabel() + "» necesita "
					+ "JUnit 6.1, que llega con Spring Boot " + TIME_ZONE_MIN_SPRING_BOOT + ", y el proyecto usa "
					+ "Spring Boot " + springBootVersion + ": elija una versión más reciente en el paso "
					+ "Dependencias o desmárquela en «Estilo de las pruebas»");
		}
		String minimum = minimumJacocoVersion(javaVersion);
		dependencies.stream()
				.filter(planned -> JACOCO_GROUP_ID.equals(planned.dependency().groupId()))
				.filter(planned -> planned.version() != null && compare(planned.version(), minimum) < 0)
				.findFirst()
				.ifPresent(planned -> {
					throw new DomainValidationException("JaCoCo " + planned.version() + " no soporta Java "
							+ javaVersion + ": necesita " + minimum + " o superior; elija otra versión de "
							+ planned.dependency().name() + " en el paso Dependencias");
				});
	}

	/**
	 * Primera versión de JaCoCo que soporta una versión de Java.
	 *
	 * @param javaVersion versión de Java
	 * @return la de la versión de Java igual o anterior más cercana; para
	 *         versiones anteriores a 17, la de Java 17
	 */
	public static String minimumJacocoVersion(final int javaVersion) {
		Map.Entry<Integer, String> entry = JACOCO_BY_JAVA.floorEntry(javaVersion);
		return entry == null ? JACOCO_BY_JAVA.firstEntry().getValue() : entry.getValue();
	}

	/**
	 * Compara dos versiones por sus partes numéricas, separadas por puntos;
	 * lo que no es número al final de una parte se ignora y una parte que
	 * falta vale 0.
	 *
	 * @param a primera versión
	 * @param b segunda versión
	 * @return negativo si {@code a} es anterior, 0 si son iguales, positivo si es posterior
	 */
	static int compare(final String a, final String b) {
		String[] left = a.split("\\.");
		String[] right = b.split("\\.");
		for (int i = 0; i < Math.max(left.length, right.length); i++) {
			int difference = Long.compare(number(left, i), number(right, i));
			if (difference != 0) {
				return difference;
			}
		}
		return 0;
	}

	/**
	 * Número al inicio de una parte de la versión.
	 *
	 * @param parts partes de la versión
	 * @param index posición
	 * @return el número, o 0 si la parte falta o no empieza con dígitos
	 */
	private static long number(final String[] parts, final int index) {
		if (index >= parts.length) {
			return 0;
		}
		String part = parts[index];
		int end = 0;
		while (end < part.length() && Character.isDigit(part.charAt(end))) {
			end++;
		}
		return end == 0 ? 0 : Long.parseLong(part.substring(0, end));
	}
}