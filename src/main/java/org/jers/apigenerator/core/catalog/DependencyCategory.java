package org.jers.apigenerator.core.catalog;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/**
 * Categoría de un grupo de dependencias; decide en qué sección se muestra y
 * qué reglas se le aplican.
 *
 * <p>Los grupos de {@link #MAVEN} y {@link #GRADLE} los activa la
 * herramienta de build elegida, y los de {@link #DATABASE} la base de datos
 * elegida: el usuario no los marca directamente. Las librerías de un grupo
 * de {@link #TEST} deben tener ámbito de prueba.</p>
 */
@Getter
@RequiredArgsConstructor
public enum DependencyCategory {

    /** Herramientas y plugins exclusivos de proyectos Maven. */
    MAVEN("Maven"),

    /** Herramienta, plugins y dependencias exclusivas de proyectos Gradle. */
    GRADLE("Gradle"),

    /** Starters y módulos del ecosistema Spring. */
    SPRING("Spring"),

    /** Drivers JDBC y R2DBC y bases de datos embebidas. */
    DATABASE("Database"),

    /** Librerías de propósito general (Lombok, Gson, SpringDoc...). */
    OTHER("Other"),

    /** Herramientas de pruebas: Mockito, Testcontainers, JUnit Platform Suite, JaCoCo... */
    TEST("Testing");

    /** Nombre legible que se muestra en la interfaz. */
    private final String label;
}