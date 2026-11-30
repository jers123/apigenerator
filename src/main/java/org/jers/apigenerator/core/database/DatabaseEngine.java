package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.core.catalog.DependencyKind;
import org.jers.apigenerator.core.catalog.GradleScope;
import org.jers.apigenerator.core.catalog.MavenScope;
import org.jers.apigenerator.core.common.DomainValidationException;
import org.jers.apigenerator.core.common.Preconditions;
import org.jers.apigenerator.core.model.ScalarType;

import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Motor de base de datos disponible para el proyecto generado.
 *
 * <p>No se configura el dialecto de Hibernate: Spring Boot lo detecta a
 * partir de la conexión.</p>
 *
 * <p>Sus tipos SQL son una lista de filas: un tipo Java puede tener varias,
 * y un mismo SQL puede servir a varios tipos Java. Cada tipo Java que tenga
 * filas tiene exactamente una predeterminada. No hace falta que estén todos
 * los tipos Java: un motor puede tener tipos propios.</p>
 *
 * @param id                   identificador estable, en minúsculas con guiones
 *                             (por ejemplo {@code sql-server}); no cambia al editar
 * @param label                nombre legible para la interfaz
 * @param driverGroupId        id del grupo del catálogo que aporta el driver
 * @param embedded             {@code true} si corre dentro de la aplicación, sin
 *                             servidor, host ni puerto
 * @param defaultPort          puerto por defecto; {@code null} en bases embebidas
 * @param defaultUsername      usuario por defecto de una instalación local
 * @param jdbcUrlTemplate      plantilla de URL con {@code {host}}, {@code {port}}
 *                             y {@code {database}}
 * @param kind                 tipo de base; {@code null} equivale a
 *                             {@link DatabaseKind#RELATIONAL}
 * @param supportsSequences    si el motor tiene secuencias, necesarias para la
 *                             estrategia de id {@code SEQUENCE}
 * @param testcontainersModule módulo de Testcontainers como
 *                             {@code groupId:artifactId}, o {@code null} si no
 *                             tiene; las bases embebidas nunca tienen
 * @param sqlTypes             tipos SQL del motor, en orden; {@code null}
 *                             equivale a los ANSI, todos predeterminados
 */
public record DatabaseEngine(
        String id,
        String label,
        String driverGroupId,
        boolean embedded,
        Integer defaultPort,
        String defaultUsername,
        String jdbcUrlTemplate,
        DatabaseKind kind,
        boolean supportsSequences,
        String testcontainersModule,
        List<SqlType> sqlTypes) {

    /** Coordenadas sin versión: {@code groupId:artifactId}, sin espacios. */
    private static final Pattern COORDINATES = Pattern.compile("[^:\\s]+:[^:\\s]+");

    /**
     * Valida el motor.
     *
     * @throws DomainValidationException si el identificador o la plantilla no
     *                                   son válidos, falta un texto
     *                                   obligatorio, una base con servidor
     *                                   no tiene un puerto válido, el tipo
     *                                   de base aún no está soportado, el
     *                                   módulo de Testcontainers no es
     *                                   groupId:artifactId, o los tipos SQL
     *                                   repiten una fila o no tienen
     *                                   exactamente un predeterminado por tipo Java
     */
    public DatabaseEngine {
        Preconditions.requireSlug(id, "id");
        Preconditions.requireText(label, "label");
        Preconditions.requireText(driverGroupId, "driverGroupId");
        Preconditions.requireText(defaultUsername, "defaultUsername");
        kind = kind == null ? DatabaseKind.RELATIONAL : kind;
        if (!kind.isSupported()) {
            throw new DomainValidationException("Los motores de tipo " + kind.getLabel()
                    + " todavía no están soportados: el generador solo produce proyectos relacionales");
        }
        JdbcUrlTemplate.validate(jdbcUrlTemplate, embedded);
        if (embedded) {
            defaultPort = null;
        } else {
            if (defaultPort == null) {
                throw new DomainValidationException("Una base con servidor necesita defaultPort");
            }
            Preconditions.requirePort(defaultPort, "defaultPort");
        }
        if (embedded || testcontainersModule == null || testcontainersModule.isBlank()) {
            testcontainersModule = null;
        } else {
            testcontainersModule = Preconditions.requireFormat(testcontainersModule.strip(), COORDINATES,
                    "testcontainersModule", "use groupId:artifactId, por ejemplo "
                            + "org.testcontainers:testcontainers-postgresql");
        }
        sqlTypes = normalizeSqlTypes(sqlTypes);
    }

    /**
     * Crea un motor con un tipo SQL por tipo Java. Mantiene compatibles los
     * usos anteriores a las listas de tipos SQL.
     *
     * @param id                   identificador estable
     * @param label                nombre legible
     * @param driverGroupId        id del grupo que aporta el driver
     * @param embedded             si corre dentro de la aplicación
     * @param defaultPort          puerto por defecto, o {@code null} si es embebida
     * @param defaultUsername      usuario por defecto
     * @param jdbcUrlTemplate      plantilla de URL
     * @param kind                 tipo de base
     * @param supportsSequences    si el motor tiene secuencias
     * @param columnTypes          tipo SQL de cada tipo Java; los que falten
     *                             toman el ANSI
     * @param testcontainersModule módulo de Testcontainers, o {@code null}
     */
    public DatabaseEngine(final String id, final String label, final String driverGroupId, final boolean embedded,
                          final Integer defaultPort, final String defaultUsername, final String jdbcUrlTemplate,
                          final DatabaseKind kind, final boolean supportsSequences,
                          final Map<ScalarType, String> columnTypes, final String testcontainersModule) {
        this(id, label, driverGroupId, embedded, defaultPort, defaultUsername, jdbcUrlTemplate, kind,
                supportsSequences, testcontainersModule, sqlTypesFrom(columnTypes));
    }

    /**
     * Crea un motor con un tipo SQL por tipo Java y sin módulo de Testcontainers.
     *
     * @param id                identificador estable
     * @param label             nombre legible
     * @param driverGroupId     id del grupo que aporta el driver
     * @param embedded          si corre dentro de la aplicación
     * @param defaultPort       puerto por defecto, o {@code null} si es embebida
     * @param defaultUsername   usuario por defecto
     * @param jdbcUrlTemplate   plantilla de URL
     * @param kind              tipo de base
     * @param supportsSequences si el motor tiene secuencias
     * @param columnTypes       tipos SQL, o {@code null} para los ANSI
     */
    public DatabaseEngine(final String id, final String label, final String driverGroupId, final boolean embedded,
                          final Integer defaultPort, final String defaultUsername, final String jdbcUrlTemplate,
                          final DatabaseKind kind, final boolean supportsSequences,
                          final Map<ScalarType, String> columnTypes) {
        this(id, label, driverGroupId, embedded, defaultPort, defaultUsername, jdbcUrlTemplate, kind,
                supportsSequences, null, sqlTypesFrom(columnTypes));
    }

    /**
     * Crea un motor con los tipos SQL ANSI.
     *
     * @param id                identificador estable
     * @param label             nombre legible
     * @param driverGroupId     id del grupo que aporta el driver
     * @param embedded          si corre dentro de la aplicación
     * @param defaultPort       puerto por defecto, o {@code null} si es embebida
     * @param defaultUsername   usuario por defecto
     * @param jdbcUrlTemplate   plantilla de URL
     * @param kind              tipo de base
     * @param supportsSequences si el motor tiene secuencias
     */
    public DatabaseEngine(final String id, final String label, final String driverGroupId, final boolean embedded,
                          final Integer defaultPort, final String defaultUsername, final String jdbcUrlTemplate,
                          final DatabaseKind kind, final boolean supportsSequences) {
        this(id, label, driverGroupId, embedded, defaultPort, defaultUsername, jdbcUrlTemplate, kind,
                supportsSequences, null, ansiSqlTypes());
    }

    /**
     * Crea un motor relacional sin secuencias y con los tipos SQL ANSI.
     *
     * @param id              identificador estable
     * @param label           nombre legible
     * @param driverGroupId   id del grupo que aporta el driver
     * @param embedded        si corre dentro de la aplicación
     * @param defaultPort     puerto por defecto, o {@code null} si es embebida
     * @param defaultUsername usuario por defecto
     * @param jdbcUrlTemplate plantilla de URL
     */
    public DatabaseEngine(final String id, final String label, final String driverGroupId, final boolean embedded,
                          final Integer defaultPort, final String defaultUsername, final String jdbcUrlTemplate) {
        this(id, label, driverGroupId, embedded, defaultPort, defaultUsername, jdbcUrlTemplate,
                DatabaseKind.RELATIONAL, false, null, ansiSqlTypes());
    }

    /**
     * Filas predeterminadas a partir de un tipo SQL por tipo Java.
     *
     * @param columnTypes tipo SQL de cada tipo Java; los que falten toman el
     *                    ANSI; {@code null} equivale a todos los ANSI
     * @return una fila predeterminada por tipo Java, en el orden de los tipos
     * @throws DomainValidationException si una plantilla no es válida
     */
    public static List<SqlType> sqlTypesFrom(final Map<ScalarType, String> columnTypes) {
        return ColumnTypeTemplates.complete(columnTypes).entrySet().stream()
                .map(entry -> SqlType.defaultOf(entry.getKey(), entry.getValue()))
                .toList();
    }

    /**
     * Filas ANSI: una predeterminada por tipo Java.
     *
     * @return filas en el orden de los tipos
     */
    public static List<SqlType> ansiSqlTypes() {
        return sqlTypesFrom(null);
    }

    /**
     * Construye la URL JDBC de una conexión a partir de la plantilla.
     *
     * @param host         servidor; se ignora en bases embebidas
     * @param port         puerto; se ignora en bases embebidas
     * @param databaseName nombre de la base, o del servicio en Oracle
     * @return URL lista para {@code spring.datasource.url}
     */
    public String jdbcUrl(final String host, final int port, final String databaseName) {
        return JdbcUrlTemplate.render(jdbcUrlTemplate, host, port, databaseName);
    }

    /**
     * Tipo SQL predeterminado de un tipo Java.
     *
     * @param javaType tipo Java
     * @return la fila predeterminada, o vacío si el motor no tiene filas de ese tipo
     */
    public Optional<SqlType> defaultFor(final ScalarType javaType) {
        return sqlTypes.stream().filter(type -> type.javaType() == javaType && type.defaultType()).findFirst();
    }

    /**
     * Tipos SQL de un tipo Java.
     *
     * @param javaType tipo Java
     * @return filas en el orden del motor; vacía si no tiene
     */
    public List<SqlType> sqlTypesFor(final ScalarType javaType) {
        return sqlTypes.stream().filter(type -> type.javaType() == javaType).toList();
    }

    /**
     * Indica si el motor tiene una combinación de tipo SQL y tipo Java.
     *
     * @param template plantilla
     * @param javaType tipo Java
     * @return {@code true} si existe esa fila
     */
    public boolean hasSqlType(final String template, final ScalarType javaType) {
        return sqlTypes.stream().anyMatch(type -> type.matches(template, javaType));
    }

    /**
     * Plantilla predeterminada de cada tipo Java; los que no tienen filas
     * toman la ANSI.
     *
     * @return mapa inmutable con todos los {@link ScalarType}
     */
    public Map<ScalarType, String> columnTypes() {
        EnumMap<ScalarType, String> result = new EnumMap<>(ColumnTypeTemplates.ansi());
        sqlTypes.stream()
                .filter(SqlType::defaultType)
                .forEach(type -> result.put(type.javaType(), type.template()));
        return Collections.unmodifiableMap(result);
    }

    /**
     * Tipo SQL de una columna en este motor, con el predeterminado de su tipo Java.
     *
     * @param type           tipo del atributo
     * @param maxLength      longitud máxima, o {@code null}
     * @param integerDigits  dígitos enteros, o {@code null}
     * @param fractionDigits dígitos decimales, o {@code null}
     * @return el tipo, por ejemplo {@code varchar(120)}
     */
    public String columnType(final ScalarType type, final Integer maxLength, final Integer integerDigits,
                             final Integer fractionDigits) {
        return ColumnTypeTemplates.render(columnTypes().get(type), maxLength, integerDigits, fractionDigits);
    }

    /**
     * Librería de pruebas del módulo de Testcontainers, con la versión que
     * gestiona Spring Boot.
     *
     * @return la librería con ámbito de pruebas, o vacío si el motor no tiene módulo
     */
    public Optional<Dependency> testcontainersDependency() {
        if (testcontainersModule == null) {
            return Optional.empty();
        }
        int colon = testcontainersModule.indexOf(':');
        return Optional.of(new Dependency("Testcontainers " + label, testcontainersModule.substring(0, colon),
                testcontainersModule.substring(colon + 1), null, DependencyKind.LIBRARY, MavenScope.TEST,
                GradleScope.TEST_IMPLEMENTATION, true, false));
    }

    /**
     * Copia del motor con otros predeterminados: cada plantilla pasa a ser la
     * predeterminada de su tipo Java, agregándola si no estaba. Las demás
     * filas se conservan como alternativas.
     *
     * @param types plantilla predeterminada por tipo Java; los que no vienen no cambian
     * @return motor nuevo con el resto de los datos iguales
     * @throws DomainValidationException si una plantilla no es válida
     */
    public DatabaseEngine withColumnTypes(final Map<ScalarType, String> types) {
        List<SqlType> next = new ArrayList<>(sqlTypes);
        if (types != null) {
            types.forEach((javaType, template) -> {
                if (javaType == null || template == null) {
                    return;
                }
                String clean = ColumnTypeTemplates.validateTemplate(template, "El tipo SQL de " + javaType);
                next.replaceAll(type -> type.javaType() == javaType && type.defaultType() ? type.withDefault(false) : type);
                int index = indexOf(next, clean, javaType);
                if (index >= 0) {
                    next.set(index, next.get(index).withDefault(true));
                } else {
                    next.add(SqlType.defaultOf(javaType, clean));
                }
            });
        }
        return withSqlTypes(next);
    }

    /**
     * Copia del motor con otra lista de tipos SQL.
     *
     * @param types filas nuevas
     * @return motor nuevo con el resto de los datos iguales
     */
    public DatabaseEngine withSqlTypes(final List<SqlType> types) {
        return new DatabaseEngine(id, label, driverGroupId, embedded, defaultPort, defaultUsername, jdbcUrlTemplate,
                kind, supportsSequences, testcontainersModule, types);
    }

    /**
     * Copia del motor con otro módulo de Testcontainers.
     *
     * @param module módulo nuevo como {@code groupId:artifactId}, o {@code null}
     * @return motor nuevo con el resto de los datos iguales
     */
    public DatabaseEngine withTestcontainersModule(final String module) {
        return new DatabaseEngine(id, label, driverGroupId, embedded, defaultPort, defaultUsername, jdbcUrlTemplate,
                kind, supportsSequences, module, sqlTypes);
    }

    /**
     * Posición de una combinación en una lista de filas.
     *
     * @param types    filas
     * @param template plantilla
     * @param javaType tipo Java
     * @return el índice, o {@code -1} si no está
     */
    private static int indexOf(final List<SqlType> types, final String template, final ScalarType javaType) {
        for (int i = 0; i < types.size(); i++) {
            if (types.get(i).matches(template, javaType)) {
                return i;
            }
        }
        return -1;
    }

    /**
     * Valida y protege los tipos SQL.
     *
     * @param types filas recibidas, o {@code null} para las ANSI
     * @return lista inmutable en el mismo orden
     * @throws DomainValidationException si una fila se repite o un tipo Java
     *                                   con filas no tiene exactamente una
     *                                   predeterminada
     * @throws NullPointerException      si alguna fila es {@code null}
     */
    private static List<SqlType> normalizeSqlTypes(final List<SqlType> types) {
        if (types == null) {
            return ansiSqlTypes();
        }
        List<SqlType> copy = List.copyOf(types);
        Set<String> seen = new HashSet<>();
        Set<ScalarType> present = EnumSet.noneOf(ScalarType.class);
        Map<ScalarType, List<String>> defaults = new EnumMap<>(ScalarType.class);
        for (SqlType type : copy) {
            if (!seen.add(type.javaType() + "\u0000" + type.template())) {
                throw new DomainValidationException("El tipo SQL '" + type.template() + "' para "
                        + javaName(type.javaType()) + " está repetido en el motor");
            }
            present.add(type.javaType());
            if (type.defaultType()) {
                defaults.computeIfAbsent(type.javaType(), key -> new ArrayList<>()).add(type.template());
            }
        }
        for (ScalarType javaType : present) {
            List<String> chosen = defaults.getOrDefault(javaType, List.of());
            if (chosen.isEmpty()) {
                throw new DomainValidationException("El tipo Java " + javaName(javaType) + " tiene tipos SQL en el "
                        + "motor, pero ninguno es el predeterminado: marque uno");
            }
            if (chosen.size() > 1) {
                throw new DomainValidationException("El tipo Java " + javaName(javaType) + " tiene más de un tipo SQL "
                        + "predeterminado: " + chosen + "; deje solo uno");
            }
        }
        return copy;
    }

    /**
     * Nombre de un tipo Java para los mensajes.
     *
     * @param javaType tipo
     * @return por ejemplo {@code String (TEXT)}
     */
    private static String javaName(final ScalarType javaType) {
        return javaType.getJavaType() + " (" + javaType + ")";
    }
}