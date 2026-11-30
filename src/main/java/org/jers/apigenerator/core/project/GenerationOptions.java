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
 */
public record GenerationOptions(
        boolean javadoc,
        boolean unitTests,
        ConfigFormat configFormat,
        Set<DiagramKind> diagrams,
        PostmanOptions postman) {

    /**
     * Valida las opciones y protege la lista de diagramas.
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
    }

    /**
     * Crea las opciones sin diagramas ni colección Postman. Mantiene
     * compatibles los usos anteriores a esos campos.
     *
     * @param javadoc      si lleva Javadoc
     * @param unitTests    si se generan pruebas
     * @param configFormat formato de configuración
     */
    public GenerationOptions(final boolean javadoc, final boolean unitTests, final ConfigFormat configFormat) {
        this(javadoc, unitTests, configFormat, null, null);
    }
}