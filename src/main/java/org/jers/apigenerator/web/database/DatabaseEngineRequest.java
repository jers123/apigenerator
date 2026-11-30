package org.jers.apigenerator.web.database;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.jers.apigenerator.core.catalog.DependencyGroup;
import org.jers.apigenerator.core.database.DatabaseEngine;
import org.jers.apigenerator.core.database.DatabaseEngineDefinition;
import org.jers.apigenerator.core.database.DatabaseKind;
import org.jers.apigenerator.core.database.SqlType;
import org.jers.apigenerator.core.model.ScalarType;
import org.jers.apigenerator.web.catalog.GroupDefinition;

import java.util.List;
import java.util.Map;

/**
 * Cuerpo de {@code POST /api/v1/databases} y {@code PUT /api/v1/databases/{id}}:
 * el motor y el grupo del catálogo que aporta su driver.
 *
 * <p>Los tipos SQL llegan como lista ({@code sqlTypes}) o, como antes, con
 * un tipo por tipo Java ({@code columnTypes}). Con la lista, esa es la que
 * queda. Con un tipo por tipo Java, al crear se usan como predeterminados
 * (los que falten toman el ANSI) y al editar cambian los predeterminados del
 * motor, conservando sus alternativas. Sin ninguno, al crear se usan los
 * ANSI y al editar se conservan los del motor.</p>
 *
 * @param id                   identificador; al editar debe coincidir con el de la URL
 * @param label                nombre legible
 * @param embedded             si corre dentro de la aplicación, sin servidor
 * @param defaultPort          puerto por defecto; se ignora si es embebida
 * @param defaultUsername      usuario por defecto
 * @param jdbcUrlTemplate      plantilla con {@code {host}}, {@code {port}} y {@code {database}}
 * @param driverGroup          grupo de base de datos con el driver; su id pasa a
 *                             ser el {@code driverGroupId} del motor
 * @param kind                 tipo de base; omitido equivale a relacional
 * @param supportsSequences    si el motor tiene secuencias
 * @param columnTypes          tipo SQL predeterminado por tipo Java, o {@code null}
 * @param testcontainersModule módulo de Testcontainers como {@code groupId:artifactId};
 *                             vacío lo quita. Omitido al crear, el motor no tiene;
 *                             omitido al editar, se conserva el del motor
 * @param sqlTypes             lista completa de tipos SQL, o {@code null}
 */
public record DatabaseEngineRequest(
        @NotBlank String id,
        @NotBlank String label,
        boolean embedded,
        Integer defaultPort,
        @NotBlank String defaultUsername,
        @NotBlank String jdbcUrlTemplate,
        @NotNull @Valid GroupDefinition driverGroup,
        DatabaseKind kind,
        boolean supportsSequences,
        Map<ScalarType, String> columnTypes,
        String testcontainersModule,
        List<SqlType> sqlTypes) {

    /**
     * Crea la petición sin lista de tipos SQL.
     *
     * @param id                   identificador
     * @param label                nombre legible
     * @param embedded             si corre dentro de la aplicación
     * @param defaultPort          puerto por defecto
     * @param defaultUsername      usuario por defecto
     * @param jdbcUrlTemplate      plantilla de URL
     * @param driverGroup          grupo con el driver
     * @param kind                 tipo de base
     * @param supportsSequences    si tiene secuencias
     * @param columnTypes          tipos SQL predeterminados
     * @param testcontainersModule módulo de Testcontainers
     */
    public DatabaseEngineRequest(final String id, final String label, final boolean embedded,
                                 final Integer defaultPort, final String defaultUsername,
                                 final String jdbcUrlTemplate, final GroupDefinition driverGroup,
                                 final DatabaseKind kind, final boolean supportsSequences,
                                 final Map<ScalarType, String> columnTypes, final String testcontainersModule) {
        this(id, label, embedded, defaultPort, defaultUsername, jdbcUrlTemplate, driverGroup, kind,
                supportsSequences, columnTypes, testcontainersModule, null);
    }

    /**
     * Crea la petición sin módulo de Testcontainers ni lista de tipos SQL.
     *
     * @param id                identificador
     * @param label             nombre legible
     * @param embedded          si corre dentro de la aplicación
     * @param defaultPort       puerto por defecto
     * @param defaultUsername   usuario por defecto
     * @param jdbcUrlTemplate   plantilla de URL
     * @param driverGroup       grupo con el driver
     * @param kind              tipo de base
     * @param supportsSequences si tiene secuencias
     * @param columnTypes       tipos SQL predeterminados
     */
    public DatabaseEngineRequest(final String id, final String label, final boolean embedded,
                                 final Integer defaultPort, final String defaultUsername,
                                 final String jdbcUrlTemplate, final GroupDefinition driverGroup,
                                 final DatabaseKind kind, final boolean supportsSequences,
                                 final Map<ScalarType, String> columnTypes) {
        this(id, label, embedded, defaultPort, defaultUsername, jdbcUrlTemplate, driverGroup, kind,
                supportsSequences, columnTypes, null, null);
    }

    /**
     * Convierte la petición de un motor nuevo.
     *
     * @return motor y grupo validados
     * @throws org.jers.apigenerator.core.common.DomainValidationException si
     *         los datos no cumplen las reglas del motor o del grupo
     */
    public DatabaseEngineDefinition toDomain() {
        return toDomain(null);
    }

    /**
     * Convierte la petición en un motor con su grupo; lo que no trae se toma
     * del motor actual, si lo hay.
     *
     * @param current motor tal como está guardado, o {@code null} al crear
     * @return motor y grupo validados
     * @throws org.jers.apigenerator.core.common.DomainValidationException si
     *         los datos no cumplen las reglas del motor o del grupo
     */
    public DatabaseEngineDefinition toDomain(final DatabaseEngine current) {
        DependencyGroup group = driverGroup.toDomain();
        String module = testcontainersModule != null
                ? testcontainersModule
                : current == null ? null : current.testcontainersModule();
        return new DatabaseEngineDefinition(
                new DatabaseEngine(id, label, group.id(), embedded, defaultPort, defaultUsername, jdbcUrlTemplate,
                        kind, supportsSequences, module, sqlTypesFor(current)),
                group);
    }

    /**
     * Tipos SQL que quedan en el motor.
     *
     * @param current motor guardado, o {@code null} al crear
     * @return la lista recibida, la del motor con los predeterminados
     *         cambiados, la del motor sin cambios o una nueva a partir de un
     *         tipo por tipo Java
     */
    private List<SqlType> sqlTypesFor(final DatabaseEngine current) {
        if (sqlTypes != null) {
            return sqlTypes;
        }
        if (current != null) {
            return columnTypes == null ? current.sqlTypes() : current.withColumnTypes(columnTypes).sqlTypes();
        }
        return DatabaseEngine.sqlTypesFrom(columnTypes);
    }
}