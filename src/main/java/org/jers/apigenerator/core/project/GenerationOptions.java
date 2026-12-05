package org.jers.apigenerator.core.project;

import java.util.Collections;
import java.util.EnumSet;
import java.util.Objects;
import java.util.Set;

/**
 * Extras que el usuario pide para el código generado.
 *
 * @param javadoc      si cada clase, atributo y método lleva Javadoc en español
 * @param unitTests    si se generan pruebas: unitarias y, si el proyecto tiene
 *                     base de datos, también de integración
 * @param configFormat formato de los archivos de configuración
 * @param diagrams     diagramas UML a generar; {@code null} equivale a ninguno
 * @param postman      colección Postman; {@code null} equivale a {@link PostmanOptions#disabled()}
 * @param codeStyle    forma de escribir el código Java; {@code null} equivale a {@link CodeStyle#basic()}
 * @param testStyle    forma de escribir las pruebas; {@code null}, o sin pruebas,
 *                     equivale a {@link TestStyle#none()}
 */
public record GenerationOptions(
        boolean javadoc,
        boolean unitTests,
        ConfigFormat configFormat,
        Set<DiagramKind> diagrams,
        PostmanOptions postman,
        CodeStyle codeStyle,
        TestStyle testStyle) {

    /**
     * Valida las opciones, protege la lista de diagramas y completa lo que
     * falta. Sin pruebas, el estilo de las pruebas queda vacío.
     *
     * @throws NullPointerException si falta el formato de configuración o
     *                              algún diagrama es {@code null}
     */
    public GenerationOptions {
        Objects.requireNonNull(configFormat, "configFormat es obligatorio");
        diagrams = diagrams == null || diagrams.isEmpty()
                ? Collections.unmodifiableSet(EnumSet.noneOf(DiagramKind.class))
                : Collections.unmodifiableSet(EnumSet.copyOf(diagrams));
        postman = postman == null ? PostmanOptions.disabled() : postman;
        codeStyle = codeStyle == null ? CodeStyle.basic() : codeStyle;
        testStyle = testStyle == null || !unitTests ? TestStyle.none() : testStyle;
    }

    /**
     * Crea las opciones sin estilo de pruebas. Mantiene compatibles los usos
     * anteriores a ese campo.
     *
     * @param javadoc      si lleva Javadoc
     * @param unitTests    si se generan pruebas
     * @param configFormat formato de configuración
     * @param diagrams     diagramas UML, o {@code null}
     * @param postman      colección Postman, o {@code null}
     * @param codeStyle    estilo del código Java, o {@code null}
     */
    public GenerationOptions(final boolean javadoc, final boolean unitTests, final ConfigFormat configFormat,
                             final Set<DiagramKind> diagrams, final PostmanOptions postman,
                             final CodeStyle codeStyle) {
        this(javadoc, unitTests, configFormat, diagrams, postman, codeStyle, null);
    }

    /**
     * Crea las opciones con el estilo de código básico y sin estilo de
     * pruebas. Mantiene compatibles los usos anteriores a esos campos.
     *
     * @param javadoc      si lleva Javadoc
     * @param unitTests    si se generan pruebas
     * @param configFormat formato de configuración
     * @param diagrams     diagramas UML, o {@code null}
     * @param postman      colección Postman, o {@code null}
     */
    public GenerationOptions(final boolean javadoc, final boolean unitTests, final ConfigFormat configFormat,
                             final Set<DiagramKind> diagrams, final PostmanOptions postman) {
        this(javadoc, unitTests, configFormat, diagrams, postman, null, null);
    }

    /**
     * Crea las opciones sin diagramas, sin colección Postman, con el estilo
     * de código básico y sin estilo de pruebas. Mantiene compatibles los usos
     * anteriores a esos campos.
     *
     * @param javadoc      si lleva Javadoc
     * @param unitTests    si se generan pruebas
     * @param configFormat formato de configuración
     */
    public GenerationOptions(final boolean javadoc, final boolean unitTests, final ConfigFormat configFormat) {
        this(javadoc, unitTests, configFormat, null, null, null, null);
    }
}