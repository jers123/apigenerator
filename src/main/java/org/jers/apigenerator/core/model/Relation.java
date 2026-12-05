package org.jers.apigenerator.core.model;

import java.util.Objects;

/**
 * Relación de una entidad con otra (o consigo misma). Se declara una sola
 * vez; si tiene nombre inverso, el lado opuesto aparece solo en el destino.
 *
 * @param id             id interno estable
 * @param name           nombre en camelCase, por ejemplo {@code cliente}
 * @param targetEntityId id interno de la entidad destino
 * @param cardinality    cardinalidad vista desde la entidad que la declara
 * @param required       si es obligatoria; solo vale en 1‑1 y N‑1
 * @param inverseName    nombre del lado inverso en el destino, o {@code null}
 *                       si es unidireccional
 * @param joinColumn     columna de la clave foránea escrita por el usuario, o
 *                       {@code null} para derivarla
 * @param joinTable      tabla intermedia escrita por el usuario (solo N‑N), o
 *                       {@code null} para derivarla
 * @param subresource    si el lado «uno» expone una ruta con los registros
 *                       del lado «muchos», por ejemplo
 *                       {@code GET /clientes/{id}/pedidos}; solo vale en 1‑N
 *                       y N‑1. Es un objeto para que un modelo guardado sin
 *                       este campo se lea como {@code false}; nunca queda en
 *                       {@code null}
 */
public record Relation(
        String id,
        String name,
        String targetEntityId,
        Cardinality cardinality,
        boolean required,
        String inverseName,
        String joinColumn,
        String joinTable,
        Boolean subresource) {

    /**
     * Normaliza los textos y deja el sub‑recurso apagado si no viene.
     *
     * @throws org.jers.apigenerator.core.common.DomainValidationException si falta el id interno
     * @throws NullPointerException si falta la cardinalidad
     */
    public Relation {
        id = ModelText.internalId(id, "La relación '" + name + "'");
        name = ModelText.required(name);
        targetEntityId = ModelText.required(targetEntityId);
        Objects.requireNonNull(cardinality, "cardinality es obligatoria");
        inverseName = ModelText.optional(inverseName);
        joinColumn = ModelText.optional(joinColumn);
        joinTable = ModelText.optional(joinTable);
        subresource = Boolean.TRUE.equals(subresource);
    }

    /**
     * Crea una relación sin sub‑recurso.
     *
     * @param id             id interno
     * @param name           nombre en camelCase
     * @param targetEntityId id interno de la entidad destino
     * @param cardinality    cardinalidad
     * @param required       si es obligatoria
     * @param inverseName    nombre inverso, o {@code null}
     * @param joinColumn     columna de la clave foránea, o {@code null}
     * @param joinTable      tabla intermedia, o {@code null}
     */
    public Relation(final String id, final String name, final String targetEntityId, final Cardinality cardinality,
                    final boolean required, final String inverseName, final String joinColumn,
                    final String joinTable) {
        this(id, name, targetEntityId, cardinality, required, inverseName, joinColumn, joinTable, false);
    }

    /**
     * Indica si la relación se navega desde ambos lados.
     *
     * @return {@code true} si tiene nombre inverso
     */
    public boolean bidirectional() {
        return inverseName != null;
    }
}