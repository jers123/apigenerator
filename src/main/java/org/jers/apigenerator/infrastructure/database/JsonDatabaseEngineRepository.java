package org.jers.apigenerator.infrastructure.database;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.extern.slf4j.Slf4j;
import org.jers.apigenerator.core.database.ColumnTypeTemplates;
import org.jers.apigenerator.core.database.DatabaseEngine;
import org.jers.apigenerator.core.database.DatabaseEngineNotFoundException;
import org.jers.apigenerator.core.database.DatabaseEngineRepository;
import org.jers.apigenerator.core.database.DatabaseKind;
import org.jers.apigenerator.core.database.DuplicateDatabaseEngineException;
import org.jers.apigenerator.core.database.SqlType;
import org.jers.apigenerator.core.model.ScalarType;
import org.jers.apigenerator.infrastructure.storage.JsonFileStore;
import org.jers.apigenerator.infrastructure.storage.JsonFileStoreFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Guarda los motores de base de datos en un archivo JSON fuera del JAR, en la
 * carpeta de datos del usuario.
 *
 * <p>La primera vez copia el archivo de fábrica; si el usuario lo borra, se
 * vuelve a copiar al arrancar. Cada cambio se escribe de forma atómica y solo
 * después se aplica en memoria: si la escritura falla, ni el archivo ni la
 * memoria cambian.</p>
 *
 * <p>Desde la versión 6, los tipos SQL de cada motor se guardan con el tipo
 * SQL como clave, en orden alfabético, y como valor los tipos Java a los que
 * sirve, cada uno con sus marcas {@code default} e {@code id}. En memoria se
 * mantiene el mismo orden, así que lo que se guarda es lo que se lee al
 * reiniciar.</p>
 *
 * <p>Un archivo de una versión anterior se actualiza al arrancar, sin tocar
 * lo que el usuario ya tenía:</p>
 * <ul>
 *   <li>uno de la versión 1, que no tenía tipos SQL, recibe todos;</li>
 *   <li>uno de la versión 2 recibe solo los tipos agregados en la 3;</li>
 *   <li>uno anterior a la 4 recibe el módulo de Testcontainers de fábrica
 *       en los motores que no tenían;</li>
 *   <li>uno anterior a la 6 pasa al formato nuevo: sus tipos y marcas se
 *       conservan, y los motores de fábrica reciben los tipos de fábrica
 *       que les faltan, sin cambiar sus predeterminados.</li>
 * </ul>
 * <p>Solo los motores de fábrica reciben valores de fábrica.</p>
 */
@Slf4j
@Component
public class JsonDatabaseEngineRepository implements DatabaseEngineRepository {

    /** Nombre del archivo dentro de la carpeta de datos. */
    static final String FILE_NAME = "databases.json";

    /**
     * Versión del formato del archivo: la 2 agregó los tipos SQL, la 3 tipos
     * de atributo nuevos, la 4 el módulo de Testcontainers, la 5 las listas
     * de tipos SQL y la 6 los tipos SQL como clave.
     */
    static final int SCHEMA_VERSION = 6;

    /** Tipos de atributo que aparecieron en la versión 3 del formato. */
    static final Set<ScalarType> TYPES_ADDED_IN_3 = EnumSet.of(ScalarType.TEXT, ScalarType.SHORT, ScalarType.BYTE,
            ScalarType.BIG_INTEGER, ScalarType.FLOAT, ScalarType.OFFSET_DATE_TIME, ScalarType.ZONED_DATE_TIME,
            ScalarType.OFFSET_TIME, ScalarType.YEAR, ScalarType.DURATION, ScalarType.BYTES);

    /** Orden de los tipos SQL: alfabético sin distinguir mayúsculas, carácter por carácter. */
    private static final Comparator<SqlType> FILE_ORDER = Comparator
            .comparing((SqlType type) -> type.template().toLowerCase(Locale.ROOT))
            .thenComparing(SqlType::template)
            .thenComparing(SqlType::javaType);

    /** Archivo de los motores, en el formato vigente. */
    private final JsonFileStore<DatabaseEngineFile> store;

    /** Motores en memoria, por id y en orden de inserción. Protegido por {@code this}. */
    private final Map<String, DatabaseEngine> engines = new LinkedHashMap<>();

    /**
     * Prepara el archivo, lo actualiza si es de una versión anterior y carga
     * los motores.
     *
     * @param stores   fábrica de archivos de la carpeta de datos
     * @param defaults archivo de fábrica, tomado de {@code app.databases.defaults}
     * @throws IllegalStateException si el archivo no se puede crear, leer,
     *                               actualizar o contiene motores inválidos
     *                               o repetidos
     */
    public JsonDatabaseEngineRepository(
            final JsonFileStoreFactory stores,
            @Value("${app.databases.defaults}") final Resource defaults) {
        this.store = stores.create(FILE_NAME, DatabaseEngineFile.class);
        FileHeader header = stores.create(FILE_NAME, FileHeader.class).loadOrInitialize(defaults);
        int version = header.schemaVersion() == null ? 1 : header.schemaVersion();
        List<DatabaseEngine> loaded;
        if (version >= SCHEMA_VERSION) {
            loaded = toDomain(store.read().engines());
        } else {
            List<DatabaseEngine> factory = toDomain(store.readResource(defaults).engines());
            List<LegacyEngine> legacy = stores.create(FILE_NAME, LegacyEngineFile.class).read().engines();
            loaded = migrate(version, legacy, factory);
        }
        for (DatabaseEngine engine : loaded) {
            DatabaseEngine ordered = inFileOrder(engine);
            if (engines.putIfAbsent(ordered.id(), ordered) != null) {
                throw new IllegalStateException("Motor repetido en " + store.file() + ": " + ordered.id());
            }
        }
        if (version < SCHEMA_VERSION) {
            write(engines);
            log.info("{} actualizado del formato {} al {}: se agregaron los valores de fábrica que faltaban",
                    store.file(), version, SCHEMA_VERSION);
        }
    }

    /**
     * Devuelve todos los motores.
     *
     * @return lista inmutable, en orden de inserción
     */
    @Override
    public synchronized List<DatabaseEngine> findAll() {
        return List.copyOf(engines.values());
    }

    /**
     * Busca un motor por su id.
     *
     * @param id identificador del motor
     * @return el motor, o vacío si no existe
     */
    @Override
    public synchronized Optional<DatabaseEngine> findById(final String id) {
        return Optional.ofNullable(engines.get(id));
    }

    /**
     * Agrega un motor y lo guarda en el archivo.
     *
     * @param engine motor validado
     * @return el motor guardado, con sus tipos SQL en orden alfabético
     * @throws DuplicateDatabaseEngineException si el id ya existe
     */
    @Override
    public synchronized DatabaseEngine create(final DatabaseEngine engine) {
        if (engines.containsKey(engine.id())) {
            throw new DuplicateDatabaseEngineException(engine.id());
        }
        return saveWith(inFileOrder(engine));
    }

    /**
     * Reemplaza un motor y lo guarda en el archivo.
     *
     * @param engine motor validado
     * @return el motor guardado, con sus tipos SQL en orden alfabético
     * @throws DatabaseEngineNotFoundException si el id no existe
     */
    @Override
    public synchronized DatabaseEngine update(final DatabaseEngine engine) {
        if (!engines.containsKey(engine.id())) {
            throw new DatabaseEngineNotFoundException(engine.id());
        }
        return saveWith(inFileOrder(engine));
    }

    /**
     * Escribe el archivo con el motor agregado o reemplazado y, solo si la
     * escritura funciona, actualiza la memoria.
     *
     * @param engine motor a agregar o reemplazar, ya en el orden del archivo
     * @return el mismo motor
     */
    private DatabaseEngine saveWith(final DatabaseEngine engine) {
        Map<String, DatabaseEngine> next = new LinkedHashMap<>(engines);
        next.put(engine.id(), engine);
        write(next);
        engines.clear();
        engines.putAll(next);
        return engine;
    }

    /**
     * Escribe los motores en el formato vigente.
     *
     * @param content motores en orden
     */
    private void write(final Map<String, DatabaseEngine> content) {
        store.write(new DatabaseEngineFile(SCHEMA_VERSION,
                content.values().stream().map(StoredEngine::from).toList()));
    }

    /**
     * Copia del motor con sus tipos SQL en el orden del archivo.
     *
     * @param engine motor
     * @return el mismo motor si ya estaba en orden; si no, una copia ordenada
     */
    private static DatabaseEngine inFileOrder(final DatabaseEngine engine) {
        List<SqlType> ordered = engine.sqlTypes().stream().sorted(FILE_ORDER).toList();
        return ordered.equals(engine.sqlTypes()) ? engine : engine.withSqlTypes(ordered);
    }

    /**
     * Convierte los motores guardados en motores del núcleo.
     *
     * @param stored motores tal como están en el archivo
     * @return motores validados, en el mismo orden
     */
    private static List<DatabaseEngine> toDomain(final List<StoredEngine> stored) {
        return stored.stream().map(StoredEngine::toDomain).toList();
    }

    /**
     * Pasa los motores de un archivo anterior al formato vigente.
     *
     * @param version versión del archivo del usuario
     * @param legacy  motores del archivo del usuario
     * @param factory motores del archivo de fábrica
     * @return motores actualizados, en el mismo orden
     */
    private static List<DatabaseEngine> migrate(final int version, final List<LegacyEngine> legacy,
                                                final List<DatabaseEngine> factory) {
        Map<String, DatabaseEngine> originals = factory.stream()
                .collect(Collectors.toMap(DatabaseEngine::id, Function.identity(), (first, second) -> first));
        return legacy.stream()
                .map(engine -> {
                    DatabaseEngine original = originals.get(engine.id());
                    DatabaseEngine current = engine.toDomain(version, original);
                    if (original == null) {
                        return current;
                    }
                    if (version < 4 && current.testcontainersModule() == null) {
                        current = current.withTestcontainersModule(original.testcontainersModule());
                    }
                    return withFactorySqlTypes(current, original);
                })
                .toList();
    }

    /**
     * Agrega al motor los tipos SQL de fábrica que no tiene. Sus
     * predeterminados no cambian: un tipo de fábrica solo es predeterminado
     * si el motor no tenía ningún tipo SQL para ese tipo Java.
     *
     * @param current  motor del usuario
     * @param original mismo motor en el archivo de fábrica
     * @return motor con sus tipos y los de fábrica que faltaban
     */
    private static DatabaseEngine withFactorySqlTypes(final DatabaseEngine current, final DatabaseEngine original) {
        List<SqlType> rows = new ArrayList<>(current.sqlTypes());
        for (SqlType row : original.sqlTypes()) {
            if (!current.hasSqlType(row.template(), row.javaType())) {
                boolean firstOfItsType = current.sqlTypesFor(row.javaType()).isEmpty();
                rows.add(new SqlType(row.template(), row.javaType(), firstOfItsType && row.defaultType(),
                        row.idCapable()));
            }
        }
        return current.withSqlTypes(rows);
    }

    /**
     * Solo la versión del archivo, para saber en qué formato leerlo.
     *
     * @param schemaVersion versión del formato; {@code null} en archivos
     *                      anteriores a la versión 2
     */
    @JsonIgnoreProperties(ignoreUnknown = true)
    record FileHeader(Integer schemaVersion) {
    }

    /**
     * Formato vigente del archivo: la versión y la lista de motores.
     *
     * @param schemaVersion versión del formato
     * @param engines       motores guardados
     */
    record DatabaseEngineFile(Integer schemaVersion, List<StoredEngine> engines) {
    }

    /**
     * Motor tal como se guarda en el formato vigente.
     *
     * @param id                   identificador
     * @param label                nombre legible
     * @param driverGroupId        grupo del driver
     * @param embedded             si es embebida
     * @param defaultPort          puerto por defecto
     * @param defaultUsername      usuario por defecto
     * @param jdbcUrlTemplate      plantilla de URL
     * @param kind                 tipo de base
     * @param supportsSequences    si tiene secuencias
     * @param testcontainersModule módulo de Testcontainers
     * @param sqlTypes             por cada tipo SQL, en orden alfabético, los
     *                             tipos Java a los que sirve; {@code null}
     *                             equivale a los ANSI
     */
    @JsonPropertyOrder({"id", "label", "driverGroupId", "embedded", "defaultPort", "defaultUsername",
            "jdbcUrlTemplate", "kind", "supportsSequences", "testcontainersModule", "sqlTypes"})
    record StoredEngine(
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
            Map<String, List<StoredSqlType>> sqlTypes) {

        /**
         * Guarda un motor en el formato vigente.
         *
         * @param engine motor del núcleo
         * @return motor con sus tipos SQL agrupados por plantilla, en orden alfabético
         */
        static StoredEngine from(final DatabaseEngine engine) {
            Map<String, List<StoredSqlType>> types = new LinkedHashMap<>();
            engine.sqlTypes().stream()
                    .sorted(FILE_ORDER)
                    .forEach(type -> types.computeIfAbsent(type.template(), key -> new ArrayList<>())
                            .add(new StoredSqlType(type.javaType(), type.defaultType(), type.idCapable())));
            return new StoredEngine(engine.id(), engine.label(), engine.driverGroupId(), engine.embedded(),
                    engine.defaultPort(), engine.defaultUsername(), engine.jdbcUrlTemplate(), engine.kind(),
                    engine.supportsSequences(), engine.testcontainersModule(), types);
        }

        /**
         * Convierte el motor guardado en uno del núcleo.
         *
         * @return motor validado, con sus tipos SQL en el orden del archivo
         */
        DatabaseEngine toDomain() {
            List<SqlType> types = null;
            if (sqlTypes != null) {
                types = new ArrayList<>();
                for (Map.Entry<String, List<StoredSqlType>> entry : sqlTypes.entrySet()) {
                    if (entry.getValue() == null) {
                        continue;
                    }
                    for (StoredSqlType stored : entry.getValue()) {
                        types.add(new SqlType(entry.getKey(), stored.javaType(), stored.defaultType(),
                                stored.idCapable()));
                    }
                }
            }
            return new DatabaseEngine(id, label, driverGroupId, embedded, defaultPort, defaultUsername,
                    jdbcUrlTemplate, kind, supportsSequences, testcontainersModule, types);
        }
    }

    /**
     * Tipo Java al que sirve un tipo SQL, con sus marcas.
     *
     * @param javaType    tipo Java
     * @param defaultType si es el predeterminado de su tipo Java en el motor
     * @param idCapable   si se puede elegir para la columna del id
     */
    @JsonPropertyOrder({"javaType", "default", "id"})
    record StoredSqlType(
            ScalarType javaType,
            @JsonProperty("default") boolean defaultType,
            @JsonProperty("id") boolean idCapable) {
    }

    /**
     * Formato de los archivos anteriores a la versión 6.
     *
     * @param schemaVersion versión del formato
     * @param engines       motores guardados
     */
    @JsonIgnoreProperties(ignoreUnknown = true)
    record LegacyEngineFile(Integer schemaVersion, List<LegacyEngine> engines) {
    }

    /**
     * Motor de un archivo anterior a la versión 6: hasta la 4 tenía un tipo
     * SQL por tipo Java ({@code columnTypes}); en la 5, una lista ({@code sqlTypes}).
     *
     * @param id                   identificador
     * @param label                nombre legible
     * @param driverGroupId        grupo del driver
     * @param embedded             si es embebida
     * @param defaultPort          puerto por defecto
     * @param defaultUsername      usuario por defecto
     * @param jdbcUrlTemplate      plantilla de URL
     * @param kind                 tipo de base
     * @param supportsSequences    si tiene secuencias
     * @param columnTypes          tipo SQL por tipo Java, hasta la versión 4
     * @param testcontainersModule módulo de Testcontainers
     * @param sqlTypes             lista de tipos SQL, en la versión 5
     */
    @JsonIgnoreProperties(ignoreUnknown = true)
    record LegacyEngine(
            String id,
            String label,
            String driverGroupId,
            boolean embedded,
            Integer defaultPort,
            String defaultUsername,
            String jdbcUrlTemplate,
            DatabaseKind kind,
            boolean supportsSequences,
            Map<ScalarType, String> columnTypes,
            String testcontainersModule,
            List<SqlType> sqlTypes) {

        /**
         * Convierte el motor anterior en uno del núcleo. Si es anterior a la
         * versión 3 y es de fábrica, los tipos que le faltaban toman el
         * predeterminado de fábrica; los demás faltantes toman el ANSI.
         *
         * @param version  versión del archivo
         * @param original mismo motor en el archivo de fábrica, o {@code null}
         * @return motor validado
         */
        DatabaseEngine toDomain(final int version, final DatabaseEngine original) {
            if (sqlTypes != null) {
                return new DatabaseEngine(id, label, driverGroupId, embedded, defaultPort, defaultUsername,
                        jdbcUrlTemplate, kind, supportsSequences, testcontainersModule, sqlTypes);
            }
            Map<ScalarType, String> types = new EnumMap<>(ColumnTypeTemplates.complete(columnTypes));
            if (version < 3 && original != null) {
                Set<ScalarType> missing = version < 2 ? EnumSet.allOf(ScalarType.class) : TYPES_ADDED_IN_3;
                missing.forEach(type -> original.defaultFor(type).ifPresent(row -> types.put(type, row.template())));
            }
            return new DatabaseEngine(id, label, driverGroupId, embedded, defaultPort, defaultUsername,
                    jdbcUrlTemplate, kind, supportsSequences, types, testcontainersModule);
        }
    }
}