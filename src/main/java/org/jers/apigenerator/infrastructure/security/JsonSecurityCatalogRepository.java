package org.jers.apigenerator.infrastructure.security;

import lombok.extern.slf4j.Slf4j;
import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.core.security.SecurityCatalog;
import org.jers.apigenerator.core.security.SecurityCatalogRepository;
import org.jers.apigenerator.core.security.SecurityMechanism;
import org.jers.apigenerator.infrastructure.storage.JsonFileStore;
import org.jers.apigenerator.infrastructure.storage.JsonFileStoreFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.function.UnaryOperator;
import java.util.stream.Collectors;

/**
 * Guarda el catálogo de seguridad en un archivo JSON de la carpeta de datos
 * del usuario.
 *
 * <p>La primera vez copia los valores de fábrica. El archivo se lee y valida
 * al arrancar; después, el catálogo se sirve desde memoria y cada cambio se
 * escribe de forma atómica antes de publicarse.</p>
 *
 * <p>Un archivo de una versión anterior se actualiza una sola vez, versión
 * por versión:</p>
 * <ul>
 *   <li>a la 2: recibe la base de fábrica y a cada método, también a los
 *   creados por el usuario, se le quitan las dependencias que ya están en
 *   la base;</li>
 *   <li>a la 3: cada método indica si sirve para SOAP; los de fábrica toman
 *   el valor de fábrica y los del usuario, el de su tipo.</li>
 * </ul>
 */
@Slf4j
@Component
public class JsonSecurityCatalogRepository implements SecurityCatalogRepository {

    /** Nombre del archivo dentro de la carpeta de datos. */
    static final String FILE_NAME = "security.json";

    /** Versión que agregó las dependencias base. */
    static final int VERSION_WITH_BASE = 2;

    /** Versión que agregó si cada método sirve para SOAP. */
    static final int VERSION_WITH_SOAP = 3;

    /** Versión vigente del formato del archivo. */
    static final int SCHEMA_VERSION = VERSION_WITH_SOAP;

    /** Archivo del catálogo. */
    private final JsonFileStore<SecurityCatalogFile> store;

    /** Catálogo vigente; se reemplaza entero, nunca se modifica. */
    private volatile SecurityCatalog catalog;

    /**
     * Prepara el archivo, lo actualiza si es de una versión anterior y carga el catálogo.
     *
     * @param stores   fábrica de archivos de la carpeta de datos
     * @param defaults catálogo de fábrica, tomado de {@code app.security.defaults}
     * @throws IllegalStateException si el archivo no se puede crear, leer,
     *                               actualizar o es inválido
     */
    public JsonSecurityCatalogRepository(
            final JsonFileStoreFactory stores,
            @Value("${app.security.defaults}") final Resource defaults) {
        this.store = stores.create(FILE_NAME, SecurityCatalogFile.class);
        SecurityCatalogFile file = store.loadOrInitialize(defaults);
        int version = file.schemaVersion() == null ? 1 : file.schemaVersion();
        if (version < SCHEMA_VERSION) {
            SecurityCatalogFile factory = store.readResource(defaults);
            SecurityCatalog loaded = version < VERSION_WITH_BASE
                    ? withoutBaseArtifacts(factory.base(), file.mechanismsOrEmpty())
                    : file.toCatalog();
            this.catalog = withSoapSupport(loaded, factory.toCatalog());
            store.write(SecurityCatalogFile.of(catalog));
            log.info("{} actualizado del formato {} al {}", store.file(), version, SCHEMA_VERSION);
        } else {
            this.catalog = file.toCatalog();
        }
    }

    /**
     * Devuelve el catálogo vigente.
     *
     * @return catálogo validado
     */
    @Override
    public SecurityCatalog catalog() {
        return catalog;
    }

    /**
     * Calcula el catálogo nuevo a partir del vigente, lo escribe y, solo si la
     * escritura funciona, lo publica.
     *
     * @param change función que recibe el catálogo vigente y devuelve el nuevo
     * @return catálogo guardado
     * @throws IllegalStateException si no se pudo guardar
     */
    @Override
    public synchronized SecurityCatalog modify(final UnaryOperator<SecurityCatalog> change) {
        SecurityCatalog next = Objects.requireNonNull(change.apply(catalog), "el cambio devolvió un catálogo nulo");
        store.write(SecurityCatalogFile.of(next));
        this.catalog = next;
        return next;
    }

    /**
     * Catálogo con la base dada y los métodos sin las dependencias de esa base.
     *
     * @param base       dependencias base de fábrica
     * @param mechanisms métodos del archivo del usuario
     * @return catálogo validado
     */
    private static SecurityCatalog withoutBaseArtifacts(final List<Dependency> base,
                                                        final List<SecurityMechanism> mechanisms) {
        Set<String> coordinates = base.stream().map(Dependency::coordinates).collect(Collectors.toSet());
        List<SecurityMechanism> trimmed = mechanisms.stream()
                .map(mechanism -> mechanism.withDependencies(mechanism.dependencies().stream()
                        .filter(dependency -> !coordinates.contains(dependency.coordinates()))
                        .toList()))
                .toList();
        return new SecurityCatalog(base, trimmed);
    }

    /**
     * Indica en cada método si sirve para SOAP: el valor de fábrica si es un
     * método de fábrica y, si no, el de su tipo.
     *
     * @param loaded  catálogo del usuario
     * @param factory catálogo de fábrica
     * @return catálogo con el valor de SOAP en cada método
     */
    private static SecurityCatalog withSoapSupport(final SecurityCatalog loaded, final SecurityCatalog factory) {
        List<SecurityMechanism> mechanisms = loaded.mechanisms().stream()
                .map(mechanism -> mechanism.withSoapSupported(factory.findMechanism(mechanism.id())
                        .map(SecurityMechanism::soapSupported)
                        .orElse(mechanism.role().soapByDefault())))
                .toList();
        return new SecurityCatalog(loaded.base(), mechanisms);
    }

    /**
     * Formato del archivo: la versión, las dependencias base y los métodos.
     *
     * @param schemaVersion versión del formato; {@code null} en archivos de la versión 1
     * @param base          dependencias base; {@code null} en archivos de la versión 1
     * @param mechanisms    métodos guardados
     */
    record SecurityCatalogFile(Integer schemaVersion, List<Dependency> base, List<SecurityMechanism> mechanisms) {

        /**
         * Archivo de la versión vigente con un catálogo.
         *
         * @param catalog catálogo a guardar
         * @return contenido del archivo
         */
        static SecurityCatalogFile of(final SecurityCatalog catalog) {
            return new SecurityCatalogFile(SCHEMA_VERSION, catalog.base(), catalog.mechanisms());
        }

        /**
         * Métodos del archivo.
         *
         * @return los métodos, o vacía si el archivo no tiene
         */
        List<SecurityMechanism> mechanismsOrEmpty() {
            return mechanisms == null ? List.of() : mechanisms;
        }

        /**
         * Catálogo del archivo.
         *
         * @return catálogo validado
         */
        SecurityCatalog toCatalog() {
            return new SecurityCatalog(base, mechanismsOrEmpty());
        }
    }
}