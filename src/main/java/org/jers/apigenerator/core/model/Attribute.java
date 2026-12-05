package org.jers.apigenerator.core.model;

import java.util.Objects;

/**
 * Atributo simple de una entidad o un campo común.
 *
 * @param id          id interno estable; no cambia al renombrar
 * @param name        nombre en camelCase, por ejemplo {@code fechaNacimiento}
 * @param columnName  columna escrita por el usuario, o {@code null} para derivarla
 * @param type        tipo del atributo
 * @param required    si es obligatorio ({@code NOT NULL} y {@code @NotNull})
 * @param unique      si su valor no se puede repetir
 * @param constraints restricciones; nunca {@code null}
 * @param sqlType     plantilla del tipo SQL elegido en el motor de desarrollo,
 *                    por ejemplo {@code text}; {@code null} usa el
 *                    predeterminado de su tipo Java. Sin base de datos se
 *                    ignora y un enum nunca tiene
 * @param access      cómo aparece en la API; {@code null} es lectura y escritura
 * @param filter      cómo filtra el listado; {@code null} es sin filtro
 */
public record Attribute(
        String id,
        String name,
        String columnName,
        AttributeType type,
        boolean required,
        boolean unique,
        AttributeConstraints constraints,
        String sqlType,
        AttributeAccess access,
        FilterMode filter) {

    /**
     * Normaliza los textos y completa los valores por defecto.
     *
     * @throws org.jers.apigenerator.core.common.DomainValidationException si falta el id interno
     * @throws NullPointerException si falta el tipo
     */
    public Attribute {
        id = ModelText.internalId(id, "El atributo '" + name + "'");
        name = ModelText.required(name);
        columnName = ModelText.optional(columnName);
        Objects.requireNonNull(type, "type es obligatorio");
        constraints = constraints == null ? AttributeConstraints.none() : constraints;
        sqlType = type.usesEnum() ? null : ModelText.optional(sqlType);
        access = access == null ? AttributeAccess.READ_WRITE : access;
        filter = filter == null ? FilterMode.NONE : filter;
    }

    /**
     * Crea un atributo de lectura y escritura, sin filtro.
     *
     * @param id          id interno
     * @param name        nombre en camelCase
     * @param columnName  columna escrita, o {@code null}
     * @param type        tipo del atributo
     * @param required    si es obligatorio
     * @param unique      si su valor no se puede repetir
     * @param constraints restricciones, o {@code null}
     * @param sqlType     plantilla del tipo SQL, o {@code null}
     */
    public Attribute(final String id, final String name, final String columnName, final AttributeType type,
                     final boolean required, final boolean unique, final AttributeConstraints constraints,
                     final String sqlType) {
        this(id, name, columnName, type, required, unique, constraints, sqlType, null, null);
    }

    /**
     * Crea un atributo con el tipo SQL predeterminado de su tipo Java, de
     * lectura y escritura y sin filtro.
     *
     * @param id          id interno
     * @param name        nombre en camelCase
     * @param columnName  columna escrita, o {@code null}
     * @param type        tipo del atributo
     * @param required    si es obligatorio
     * @param unique      si su valor no se puede repetir
     * @param constraints restricciones, o {@code null}
     */
    public Attribute(final String id, final String name, final String columnName, final AttributeType type,
                     final boolean required, final boolean unique, final AttributeConstraints constraints) {
        this(id, name, columnName, type, required, unique, constraints, null, null, null);
    }

    /**
     * Columna que tendrá en la base.
     *
     * @return la escrita por el usuario o, si no hay, el nombre en snake_case
     */
    public String effectiveColumnName() {
        return columnName != null ? columnName : ModelNaming.snakeCase(name);
    }

    /**
     * Copia del atributo con otro tipo SQL.
     *
     * @param value plantilla nueva, o {@code null} para el predeterminado
     * @return atributo nuevo con el resto igual
     */
    public Attribute withSqlType(final String value) {
        return new Attribute(id, name, columnName, type, required, unique, constraints, value, access, filter);
    }
}