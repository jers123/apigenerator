package org.jers.apigenerator.infrastructure.catalog;

import lombok.extern.slf4j.Slf4j;
import org.jers.apigenerator.core.catalog.DependencyCatalog;
import org.jers.apigenerator.core.catalog.DependencyCatalogRepository;
import org.jers.apigenerator.core.catalog.DependencyCategory;
import org.jers.apigenerator.core.catalog.DependencyGroup;
import org.jers.apigenerator.core.common.DomainValidationException;
import org.jers.apigenerator.infrastructure.storage.JsonFileStore;
import org.jers.apigenerator.infrastructure.storage.JsonFileStoreFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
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
 * <p>Un archivo de una versión anterior se actualiza una sola vez, versión
 * por versión:</p>
 * <ul>
 *   <li>a la 2: recibe los grupos de contenedores;</li>
 *   <li>a la 3: recibe los grupos de suite y de cobertura, pasa a la
 *   categoría {@link DependencyCategory#TEST} los grupos de pruebas que
 *   siguen en {@link DependencyCategory#OTHER} y los junta después del
 *   último grupo de esa categoría;</li>
 *   <li>a la 4: recibe el grupo de Spring Web Services, justo después de
 *   Spring Web o, si no lo tiene, al final.</li>
 * </ul>
 * <p>Un grupo de fábrica no se agrega si ya hay uno con el mismo id o
 * nombre, y uno que el usuario cambió de categoría, o que ya no cumple la
 * regla de los grupos de pruebas, no se mueve. El resto del catálogo no
 * cambia.</p>
 */
@Slf4j
@Component
public class JsonDependencyCatalogRepository implements DependencyCatalogRepository {

    /** Nombre del archivo dentro de la carpeta de datos. */
    static final String FILE_NAME = "dependency-catalog.json";

    /** Versión que agregó los grupos de contenedores. */
    static final int VERSION_WITH_CONTAINERS = 2;

    /** Versión que agregó la categoría de pruebas. */
    static final int VERSION_WITH_TEST_CATEGORY = 3;

    /** Versión que agregó el grupo de SOAP. */
    static final int VERSION_WITH_SOAP = 4;

    /** Versión vigente del formato del archivo. */
    static final int SCHEMA_VERSION = VERSION_WITH_SOAP;

    /** Grupos de fábrica que aparecieron en la versión 2, en el orden en que se agregan. */
    static final List<String> GROUPS_ADDED_IN_2 = List.of("docker-compose", "testcontainers");

    /** Grupos de fábrica que aparecieron en la versión 3, en el orden en que se agregan. */
    static final List<String> GROUPS_ADDED_IN_3 = List.of("junit-platform-suite", "jacoco");

    /** Grupos de fábrica que en la versión 3 pasaron de {@code OTHER} a {@code TEST}. */
    static final List<String> TEST_GROUPS_IN_3 = List.of("mockito", "testcontainers", "junit-platform-suite", "jacoco");

    /** Grupo de fábrica que apareció en la versión 4. */
    static final String GROUP_ADDED_IN_4 = "spring-web-services";

    /** Grupo detrás del cual se agrega el de la versión 4. */
    static final String GROUP_BEFORE_SOAP = "spring-web";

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
            loaded = migrate(loaded, factory, version);
            store.write(CatalogFile.of(loaded));
            log.info("{} actualizado del formato {} al {}: grupos de fábrica nuevos", store.file(), version,
                    SCHEMA_VERSION);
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
     * Aplica, en orden, los cambios de cada versión posterior a la del archivo.
     *
     * @param loaded  catálogo del usuario
     * @param factory catálogo de fábrica
     * @param version versión del archivo leído
     * @return catálogo en el formato vigente
     */
    private static DependencyCatalog migrate(final DependencyCatalog loaded, final DependencyCatalog factory,
                                             final int version) {
        DependencyCatalog result = loaded;
        if (version < VERSION_WITH_CONTAINERS) {
            result = withFactoryGroups(result, factory, GROUPS_ADDED_IN_2);
        }
        if (version < VERSION_WITH_TEST_CATEGORY) {
            result = withTestGroupsTogether(withTestCategory(withFactoryGroups(result, factory, GROUPS_ADDED_IN_3)));
        }
        if (version < VERSION_WITH_SOAP) {
            result = withFactoryGroupAfter(result, factory, GROUP_ADDED_IN_4, GROUP_BEFORE_SOAP);
        }
        return result;
    }

    /**
     * Agrega al final los grupos de fábrica indicados que el catálogo no
     * tiene, ni por id ni por nombre.
     *
     * @param loaded  catálogo del usuario
     * @param factory catálogo de fábrica
     * @param ids     ids de los grupos a agregar, en orden
     * @return catálogo con los grupos nuevos
     */
    private static DependencyCatalog withFactoryGroups(final DependencyCatalog loaded,
                                                       final DependencyCatalog factory,
                                                       final List<String> ids) {
        DependencyCatalog result = loaded;
        for (String id : ids) {
            Optional<DependencyGroup> group = newFactoryGroup(result, factory, id);
            if (group.isPresent()) {
                result = result.withGroupAdded(group.get());
            }
        }
        return result;
    }

    /**
     * Agrega un grupo de fábrica justo después de otro grupo; si ese otro no
     * está, al final. No lo agrega si el catálogo ya lo tiene, por id o por nombre.
     *
     * @param loaded   catálogo del usuario
     * @param factory  catálogo de fábrica
     * @param id       id del grupo a agregar
     * @param anchorId id del grupo detrás del cual va
     * @return catálogo con el grupo nuevo
     */
    private static DependencyCatalog withFactoryGroupAfter(final DependencyCatalog loaded,
                                                           final DependencyCatalog factory,
                                                           final String id, final String anchorId) {
        Optional<DependencyGroup> group = newFactoryGroup(loaded, factory, id);
        if (group.isEmpty()) {
            return loaded;
        }
        List<DependencyGroup> groups = new ArrayList<>(loaded.groups());
        int anchor = loaded.findGroup(anchorId).map(groups::indexOf).orElse(-1);
        groups.add(anchor < 0 ? groups.size() : anchor + 1, group.get());
        return new DependencyCatalog(groups);
    }

    /**
     * Grupo de fábrica que el catálogo todavía no tiene.
     *
     * @param loaded  catálogo del usuario
     * @param factory catálogo de fábrica
     * @param id      id del grupo
     * @return el grupo, o vacío si no está en fábrica o el catálogo ya tiene
     *         uno con ese id o ese nombre
     */
    private static Optional<DependencyGroup> newFactoryGroup(final DependencyCatalog loaded,
                                                             final DependencyCatalog factory, final String id) {
        return factory.findGroup(id)
                .filter(group -> loaded.findGroup(id).isEmpty() && !hasName(loaded, group.name()));
    }

    /**
     * Pasa a la categoría de pruebas los grupos de pruebas de fábrica que
     * siguen en {@code OTHER}.
     *
     * @param catalog catálogo
     * @return catálogo con los grupos recategorizados
     */
    private static DependencyCatalog withTestCategory(final DependencyCatalog catalog) {
        DependencyCatalog result = catalog;
        for (String id : TEST_GROUPS_IN_3) {
            Optional<DependencyGroup> group = result.findGroup(id);
            if (group.isPresent() && group.get().category() == DependencyCategory.OTHER) {
                result = reclassified(result, group.get());
            }
        }
        return result;
    }

    /**
     * Cambia un grupo a la categoría de pruebas; si ya no cumple su regla,
     * lo deja como está y lo avisa, para no impedir el arranque.
     *
     * @param catalog catálogo
     * @param group   grupo a cambiar
     * @return catálogo con el grupo cambiado, o el mismo si no se pudo
     */
    private static DependencyCatalog reclassified(final DependencyCatalog catalog, final DependencyGroup group) {
        try {
            return catalog.withGroupReplaced(new DependencyGroup(group.id(), group.name(), DependencyCategory.TEST,
                    group.dependencies(), group.selectedByDefault(), group.requiresDatabase()));
        } catch (DomainValidationException e) {
            log.warn("El grupo '{}' sigue en Other: {}", group.id(), e.getMessage());
            return catalog;
        }
    }

    /**
     * Junta los grupos de pruebas, en su orden, después del último grupo de
     * {@code OTHER}; si no hay, antes del primero de base de datos; si
     * tampoco hay, al final.
     *
     * @param catalog catálogo
     * @return catálogo con los grupos de pruebas juntos
     */
    private static DependencyCatalog withTestGroupsTogether(final DependencyCatalog catalog) {
        List<DependencyGroup> tests = catalog.groupsIn(DependencyCategory.TEST);
        if (tests.isEmpty()) {
            return catalog;
        }
        List<DependencyGroup> rest = new ArrayList<>(catalog.groups().stream()
                .filter(group -> group.category() != DependencyCategory.TEST)
                .toList());
        rest.addAll(testBlockPosition(rest), tests);
        return new DependencyCatalog(rest);
    }

    /**
     * Posición donde van los grupos de pruebas.
     *
     * @param groups grupos sin los de pruebas
     * @return índice después del último de {@code OTHER}, o el del primero de
     *         base de datos, o el tamaño de la lista
     */
    private static int testBlockPosition(final List<DependencyGroup> groups) {
        for (int i = groups.size() - 1; i >= 0; i--) {
            if (groups.get(i).category() == DependencyCategory.OTHER) {
                return i + 1;
            }
        }
        for (int i = 0; i < groups.size(); i++) {
            if (groups.get(i).category() == DependencyCategory.DATABASE) {
                return i;
            }
        }
        return groups.size();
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