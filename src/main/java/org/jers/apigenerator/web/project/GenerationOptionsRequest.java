package org.jers.apigenerator.web.project;

import jakarta.validation.constraints.NotNull;
import org.jers.apigenerator.core.project.CodeStyle;
import org.jers.apigenerator.core.project.ConfigFormat;
import org.jers.apigenerator.core.project.DiagramKind;
import org.jers.apigenerator.core.project.GenerationOptions;
import org.jers.apigenerator.core.project.PostmanOptions;
import org.jers.apigenerator.core.project.TestStyle;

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
 * @param codeStyle    forma de escribir el código Java; omitida equivale a
 *                     records sin características elegidas
 * @param testStyle    forma de escribir las pruebas; omitida, o sin pruebas,
 *                     equivale a ninguna opción
 */
public record GenerationOptionsRequest(
        boolean javadoc,
        boolean unitTests,
        @NotNull ConfigFormat configFormat,
        Set<DiagramKind> diagrams,
        PostmanOptions postman,
        CodeStyle codeStyle,
        TestStyle testStyle) {

    /**
     * Crea la petición sin estilo de pruebas. Mantiene compatibles los usos
     * anteriores a ese campo.
     *
     * @param javadoc      si lleva Javadoc
     * @param unitTests    si se generan pruebas
     * @param configFormat formato de configuración
     * @param diagrams     diagramas UML, o {@code null}
     * @param postman      colección Postman, o {@code null}
     * @param codeStyle    estilo del código Java, o {@code null}
     */
    public GenerationOptionsRequest(final boolean javadoc, final boolean unitTests, final ConfigFormat configFormat,
                                    final Set<DiagramKind> diagrams, final PostmanOptions postman,
                                    final CodeStyle codeStyle) {
        this(javadoc, unitTests, configFormat, diagrams, postman, codeStyle, null);
    }

    /**
     * Crea la petición sin estilo de código ni de pruebas. Mantiene
     * compatibles los usos anteriores a esos campos.
     *
     * @param javadoc      si lleva Javadoc
     * @param unitTests    si se generan pruebas
     * @param configFormat formato de configuración
     * @param diagrams     diagramas UML, o {@code null}
     * @param postman      colección Postman, o {@code null}
     */
    public GenerationOptionsRequest(final boolean javadoc, final boolean unitTests, final ConfigFormat configFormat,
                                    final Set<DiagramKind> diagrams, final PostmanOptions postman) {
        this(javadoc, unitTests, configFormat, diagrams, postman, null, null);
    }

    /**
     * Crea la petición sin diagramas, colección Postman ni estilos. Mantiene
     * compatibles los usos anteriores a esos campos.
     *
     * @param javadoc      si lleva Javadoc
     * @param unitTests    si se generan pruebas
     * @param configFormat formato de configuración
     */
    public GenerationOptionsRequest(final boolean javadoc, final boolean unitTests, final ConfigFormat configFormat) {
        this(javadoc, unitTests, configFormat, null, null, null, null);
    }

    /**
     * Convierte la petición en opciones del núcleo.
     *
     * @return opciones de generación
     */
    public GenerationOptions toDomain() {
        return new GenerationOptions(javadoc, unitTests, configFormat, diagrams, postman, codeStyle, testStyle);
    }

    /**
     * Convierte las opciones del núcleo para la respuesta.
     *
     * @param options opciones del proyecto
     * @return representación para la API
     */
    public static GenerationOptionsRequest from(final GenerationOptions options) {
        return new GenerationOptionsRequest(options.javadoc(), options.unitTests(), options.configFormat(),
                options.diagrams(), options.postman(), options.codeStyle(), options.testStyle());
    }
}