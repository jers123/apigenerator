package org.jers.apigenerator.web.project;

import jakarta.validation.constraints.NotNull;
import org.jers.apigenerator.core.project.ConfigFormat;
import org.jers.apigenerator.core.project.DiagramKind;
import org.jers.apigenerator.core.project.GenerationOptions;
import org.jers.apigenerator.core.project.PostmanOptions;

import java.util.Set;

/**
 * Opciones de generación en la petición y en la respuesta.
 *
 * @param javadoc      si cada clase, atributo y método lleva Javadoc en español
 * @param unitTests    si se generan pruebas: unitarias y, con base de datos,
 *                     de integración
 * @param configFormat formato de los archivos de configuración
 * @param diagrams     diagramas UML a generar; omitida equivale a ninguno
 * @param postman      colección Postman; omitida equivale a desactivada
 */
public record GenerationOptionsRequest(
        boolean javadoc,
        boolean unitTests,
        @NotNull ConfigFormat configFormat,
        Set<DiagramKind> diagrams,
        PostmanOptions postman) {

    /**
     * Crea la petición sin diagramas ni colección Postman. Mantiene
     * compatibles los usos anteriores a esos campos.
     *
     * @param javadoc      si lleva Javadoc
     * @param unitTests    si se generan pruebas
     * @param configFormat formato de configuración
     */
    public GenerationOptionsRequest(final boolean javadoc, final boolean unitTests, final ConfigFormat configFormat) {
        this(javadoc, unitTests, configFormat, null, null);
    }

    /**
     * Convierte la petición en opciones del núcleo.
     *
     * @return opciones de generación
     */
    public GenerationOptions toDomain() {
        return new GenerationOptions(javadoc, unitTests, configFormat, diagrams, postman);
    }

    /**
     * Convierte las opciones del núcleo para la respuesta.
     *
     * @param options opciones del proyecto
     * @return representación para la API
     */
    public static GenerationOptionsRequest from(final GenerationOptions options) {
        return new GenerationOptionsRequest(options.javadoc(), options.unitTests(), options.configFormat(),
                options.diagrams(), options.postman());
    }
}