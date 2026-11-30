package org.jers.apigenerator.core.model;

import java.util.Objects;

/**
 * Id de todas las entidades del modelo: un solo tipo, una sola forma de
 * generarlo y un solo lugar donde se declara. La compatibilidad entre tipo y
 * generación la revisa el validador.
 *
 * @param type       tipo Java del id
 * @param generation cómo se genera
 * @param placement  dónde se declaran el id y la auditoría; {@code null}
 *                   equivale a {@link IdPlacement#ENTITY}
 * @param sqlType    plantilla del tipo SQL elegido en el motor de desarrollo,
 *                   por ejemplo {@code bigint}; {@code null} usa el
 *                   predeterminado de su tipo Java. Sin base de datos se ignora
 */
public record IdSettings(ScalarType type, IdGeneration generation, IdPlacement placement, String sqlType) {

    /**
     * Valida que estén el tipo y la generación, y completa la ubicación.
     *
     * @throws NullPointerException si falta el tipo o la generación
     */
    public IdSettings {
        Objects.requireNonNull(type, "type es obligatorio");
        Objects.requireNonNull(generation, "generation es obligatoria");
        placement = placement == null ? IdPlacement.ENTITY : placement;
        sqlType = ModelText.optional(sqlType);
    }

    /**
     * Crea la configuración con el tipo SQL predeterminado.
     *
     * @param type       tipo del id
     * @param generation cómo se genera
     * @param placement  dónde se declara, o {@code null}
     */
    public IdSettings(final ScalarType type, final IdGeneration generation, final IdPlacement placement) {
        this(type, generation, placement, null);
    }

    /**
     * Crea la configuración con el id en cada entidad y el tipo SQL predeterminado.
     *
     * @param type       tipo del id
     * @param generation cómo se genera
     */
    public IdSettings(final ScalarType type, final IdGeneration generation) {
        this(type, generation, IdPlacement.ENTITY, null);
    }

    /**
     * Id por defecto: {@code Long} con autoincremento, en cada entidad.
     *
     * @return configuración por defecto
     */
    public static IdSettings defaults() {
        return new IdSettings(ScalarType.LONG, IdGeneration.IDENTITY, IdPlacement.ENTITY, null);
    }

    /**
     * Copia con otro tipo SQL.
     *
     * @param value plantilla nueva, o {@code null} para el predeterminado
     * @return configuración nueva con el resto igual
     */
    public IdSettings withSqlType(final String value) {
        return new IdSettings(type, generation, placement, value);
    }
}