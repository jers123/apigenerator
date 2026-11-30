package org.jers.apigenerator.infrastructure.catalog;

import lombok.extern.slf4j.Slf4j;
import org.jers.apigenerator.core.catalog.DependencyCatalog;
import org.jers.apigenerator.core.catalog.DependencyCatalogRepository;
import org.jers.apigenerator.core.catalog.DependencyGroup;
import org.jers.apigenerator.core.common.DomainValidationException;
import org.jers.apigenerator.infrastructure.storage.JsonFileStore;
import org.jers.apigenerator.infrastructure.storage.JsonFileStoreFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.function.UnaryOperator;

/**
 * Guarda el catálogo de dependencias en un archivo JSON fuera del JAR, en la
 * carpeta de datos del usuario.
 *
 * <p>La primera vez copia el catálogo de fábrica. El archivo se lee y valida
 * al arrancar: si tiene un error, la aplicación no arranca y el mensaje
 * indica el archivo y la causa. Después, el catálogo se sirve desde memoria
 * y cada cambio se escribe de forma atómica antes de publicarse.</p>
 *
 * <p>Un archivo de la versión 1, sin {@code schemaVersion}, recibe una sola
 * vez los grupos de fábrica agregados en la 2, salvo que ya tenga un grupo
 * con el mismo id o nombre. El resto del catálogo no cambia.</p>
 */
@Slf4j
@Component
public class JsonDependencyCatalogRepository implements DependencyCatalogRepository {

    /** Nombre del archivo dentro de la carpeta de datos. */
    static final String FILE_NAME = "dependency-catalog.json";

    /** Versión del formato del archivo; la 2 agregó los grupos de contenedores. */
    static final int SCHEMA_VERSION = 2;

    /** Grupos de fábrica que aparecieron en la versión 2, en el orden en que se agregan. */
    static final List<String> GROUPS_ADDED_IN_2 = List.of("docker-compose", "testcontainers");

    /** Archivo del catálogo. */
    private final JsonFileStore<CatalogFile> store;

    /** Catálogo vigente; se reemplaza entero, nunca se modifica. */
    private volatile DependencyCatalog catalog;

    /**
     * Prepara el archivo, lo actualiza si es de una versión anterior y carga
     * el catálogo.
     *
     * @param stores   fábrica de archivos de la carpeta de datos
     * @param defaults catálogo de fábrica, tomado de {@code app.catalog.defaults}
     * @throws IllegalStateException si el archivo no se puede crear, leer,
     *                               actualizar o viola alguna regla del catálogo
     */
    public JsonDependencyCatalogRepository(
            final JsonFileStoreFactory stores,
            @Value("${app.catalog.defaults}") final Resource defaults) {
        this.store = stores.create(FILE_NAME, CatalogFile.class);
        CatalogFile file = store.loadOrInitialize(defaults);
        int version = file.schemaVersion() == null ? 1 : file.schemaVersion();
        DependencyCatalog loaded = toCatalog(file, store.file().toString());
        if (version < SCHEMA_VERSION) {
            DependencyCatalog factory = toCatalog(store.readResource(defaults), defaults.getDescription());
            loaded = withGroupsAddedIn2(loaded, factory);
            store.write(CatalogFile.of(loaded));
            log.info("{} actualizado del formato {} al {}: se agregaron los grupos de fábrica nuevos",
                    store.file(), version, SCHEMA_VERSION);
        }
        this.catalog = loaded;
    }

    /**
     * Devuelve el catálogo vigente.
     *
     * @return catálogo validado
     */
    @Override
    public DependencyCatalog catalog() {
        return catalog;
    }

    /**
     * Escribe el catálogo nuevo y, solo si la escritura funciona, lo publica.
     *
     * @param next catálogo nuevo, ya validado
     * @throws IllegalStateException si no se pudo guardar
     */
    @Override
    public synchronized void save(final DependencyCatalog next) {
        Objects.requireNonNull(next, "catalog es obligatorio");
        store.write(CatalogFile.of(next));
        this.catalog = next;
    }

    /**
     * Calcula el catálogo nuevo a partir del vigente y lo guarda, todo bajo
     * el mismo candado que {@link #save(DependencyCatalog)}.
     *
     * @param change función que recibe el catálogo vigente y devuelve el nuevo
     * @return catálogo guardado
     * @throws IllegalStateException si no se pudo guardar
     */
    @Override
    public synchronized DependencyCatalog modify(final UnaryOperator<DependencyCatalog> change) {
        DependencyCatalog next = change.apply(catalog);
        save(next);
        return next;
    }

    /**
     * Valida el contenido de un archivo como catálogo.
     *
     * @param file   contenido leído
     * @param source archivo o recurso de origen, para el mensaje
     * @return catálogo validado
     * @throws IllegalStateException si viola alguna regla del catálogo
     */
    private static DependencyCatalog toCatalog(final CatalogFile file, final String source) {
        try {
            return new DependencyCatalog(file.groups());
        } catch (DomainValidationException | NullPointerException e) {
            throw new IllegalStateException("No se pudo cargar " + source + ": " + e.getMessage(), e);
        }
    }

    /**
     * Agrega al final los grupos de fábrica de la versión 2 que el catálogo
     * no tiene, ni por id ni por nombre.
     *
     * @param loaded  catálogo del usuario
     * @param factory catálogo de fábrica
     * @return catálogo con los grupos nuevos
     */
    private static DependencyCatalog withGroupsAddedIn2(final DependencyCatalog loaded,
                                                        final DependencyCatalog factory) {
        DependencyCatalog result = loaded;
        for (String id : GROUPS_ADDED_IN_2) {
            Optional<DependencyGroup> group = factory.findGroup(id);
            if (group.isPresent() && result.findGroup(id).isEmpty() && !hasName(result, group.get().name())) {
                result = result.withGroupAdded(group.get());
            }
        }
        return result;
    }

    /**
     * Indica si algún grupo del catálogo ya usa un nombre.
     *
     * @param catalog catálogo
     * @param name    nombre buscado
     * @return {@code true} si lo usa
     */
    private static boolean hasName(final DependencyCatalog catalog, final String name) {
        return catalog.groups().stream().anyMatch(group -> group.name().equals(name));
    }

    /**
     * Formato del archivo: la versión y los grupos.
     *
     * @param schemaVersion versión del formato; {@code null} en archivos de la versión 1
     * @param groups        grupos del catálogo, en orden
     */
    record CatalogFile(Integer schemaVersion, List<DependencyGroup> groups) {

        /**
         * Formato actual de un catálogo.
         *
         * @param catalog catálogo validado
         * @return contenido con la versión vigente
         */
        static CatalogFile of(final DependencyCatalog catalog) {
            return new CatalogFile(SCHEMA_VERSION, catalog.groups());
        }
    }
}