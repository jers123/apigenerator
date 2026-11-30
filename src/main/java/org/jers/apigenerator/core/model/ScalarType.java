package org.jers.apigenerator.core.model;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/**
 * Tipo de dato simple de un atributo, con lo que el generador necesita
 * saber de él: su clase Java, si sirve como id, qué restricciones admite, si
 * se guarda como objeto grande y un valor de ejemplo fijo para las pruebas
 * generadas.
 *
 * <p>Solo incluye tipos que Hibernate guarda sin conversores ni librerías
 * adicionales.</p>
 */
@Getter
@RequiredArgsConstructor
public enum ScalarType {

    /** Texto. */
    STRING("String", null, "\"texto\"", Family.TEXT, true, false),

    /** Texto largo ({@code @Lob}): la columna no tiene longitud. */
    TEXT("String", null, "\"texto largo\"", Family.TEXT, false, true),

    /** Entero de 32 bits. */
    INTEGER("Integer", null, "1", Family.INTEGRAL, true, false),

    /** Entero de 64 bits. */
    LONG("Long", null, "1L", Family.INTEGRAL, true, false),

    /** Entero de 16 bits. */
    SHORT("Short", null, "(short) 1", Family.INTEGRAL, true, false),

    /** Entero de 8 bits. */
    BYTE("Byte", null, "(byte) 1", Family.INTEGRAL, false, false),

    /** Entero sin límite de tamaño. */
    BIG_INTEGER("BigInteger", "java.math.BigInteger", "BigInteger.valueOf(1000)", Family.INTEGRAL, false, false),

    /** Decimal exacto, para dinero y cantidades. */
    BIG_DECIMAL("BigDecimal", "java.math.BigDecimal", "new BigDecimal(\"10.50\")", Family.DECIMAL, false, false),

    /** Decimal de punto flotante de 64 bits. */
    DOUBLE("Double", null, "1.0", Family.FLOATING, false, false),

    /** Decimal de punto flotante de 32 bits. */
    FLOAT("Float", null, "1.5f", Family.FLOATING, false, false),

    /** Verdadero o falso. */
    BOOLEAN("Boolean", null, "true", Family.BOOLEAN, false, false),

    /** Fecha sin hora. */
    LOCAL_DATE("LocalDate", "java.time.LocalDate", "LocalDate.of(2026, 1, 15)", Family.TEMPORAL, false, false),

    /** Fecha y hora sin zona. */
    LOCAL_DATE_TIME("LocalDateTime", "java.time.LocalDateTime", "LocalDateTime.of(2026, 1, 15, 10, 30)",
            Family.TEMPORAL, false, false),

    /** Hora sin fecha. */
    LOCAL_TIME("LocalTime", "java.time.LocalTime", "LocalTime.of(10, 30)", Family.TIME, false, false),

    /** Fecha y hora con desfase respecto a UTC. */
    OFFSET_DATE_TIME("OffsetDateTime", "java.time.OffsetDateTime",
            "OffsetDateTime.parse(\"2026-01-15T10:30:00-05:00\")", Family.TEMPORAL, false, false),

    /** Fecha y hora con zona horaria, por ejemplo America/Bogota. */
    ZONED_DATE_TIME("ZonedDateTime", "java.time.ZonedDateTime",
            "ZonedDateTime.parse(\"2026-01-15T10:30:00-05:00[America/Bogota]\")", Family.TEMPORAL, false, false),

    /** Hora con desfase respecto a UTC. */
    OFFSET_TIME("OffsetTime", "java.time.OffsetTime", "OffsetTime.parse(\"10:30:00-05:00\")", Family.TIME,
            false, false),

    /** Instante en UTC. */
    INSTANT("Instant", "java.time.Instant", "Instant.parse(\"2026-01-15T10:30:00Z\")", Family.TEMPORAL, false,
            false),

    /** Año. */
    YEAR("Year", "java.time.Year", "Year.of(2026)", Family.TEMPORAL, false, false),

    /** Duración, por ejemplo 90 minutos. */
    DURATION("Duration", "java.time.Duration", "Duration.ofMinutes(90)", Family.DURATION, false, false),

    /** Identificador universal. */
    UUID("UUID", "java.util.UUID", "UUID.fromString(\"3f2504e0-4f89-11d3-9a0c-0305e82c3301\")",
            Family.IDENTIFIER, true, false),

    /** Datos binarios. */
    BYTES("byte[]", null, "new byte[] {1, 2, 3}", Family.BINARY, false, false);

    /** Nombre simple de la clase Java. */
    private final String javaType;

    /** Import necesario, o {@code null} si es de {@code java.lang} o un arreglo primitivo. */
    private final String importName;

    /** Expresión Java con un valor fijo, para pruebas y datos de ejemplo. */
    private final String exampleValue;

    /** Familia, que decide las restricciones que admite. */
    private final Family family;

    /** Si puede ser el tipo del id de las entidades. */
    private final boolean idCapable;

    /** Si se guarda como objeto grande ({@code @Lob}), sin longitud en la columna. */
    private final boolean lob;

    /**
     * Indica si admite patrón y email.
     *
     * @return {@code true} solo para textos
     */
    public boolean acceptsTextRules() {
        return family == Family.TEXT;
    }

    /**
     * Indica si admite longitud mínima y máxima.
     *
     * @return {@code true} para textos y datos binarios
     */
    public boolean acceptsLength() {
        return family == Family.TEXT || family == Family.BINARY;
    }

    /**
     * Indica si admite mínimo y máximo.
     *
     * @return {@code true} para números enteros y decimales
     */
    public boolean acceptsRange() {
        return family == Family.INTEGRAL || family == Family.DECIMAL || family == Family.FLOATING;
    }

    /**
     * Indica si admite dígitos enteros y decimales.
     *
     * @return {@code true} solo para decimales exactos
     */
    public boolean acceptsDigits() {
        return family == Family.DECIMAL;
    }

    /**
     * Indica si admite pasado o futuro.
     *
     * @return {@code true} para fechas, instantes y años
     */
    public boolean acceptsTemporalRule() {
        return family == Family.TEMPORAL;
    }

    /**
     * Familia de tipos, según las restricciones que tienen sentido.
     */
    public enum Family {

        /** Textos. */
        TEXT,

        /** Enteros. */
        INTEGRAL,

        /** Decimales exactos. */
        DECIMAL,

        /** Decimales de punto flotante. */
        FLOATING,

        /** Verdadero o falso. */
        BOOLEAN,

        /** Fechas, fechas con hora, instantes y años. */
        TEMPORAL,

        /** Horas sin fecha. */
        TIME,

        /** Duraciones. */
        DURATION,

        /** Identificadores universales. */
        IDENTIFIER,

        /** Datos binarios. */
        BINARY
    }
}