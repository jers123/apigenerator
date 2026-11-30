package org.jers.apigenerator.infrastructure.draft;

import lombok.extern.slf4j.Slf4j;
import org.jers.apigenerator.core.draft.ProjectDraft;
import org.jers.apigenerator.core.draft.ProjectDraftRepository;
import org.jers.apigenerator.infrastructure.storage.JsonFileStore;
import org.jers.apigenerator.infrastructure.storage.JsonFileStoreFactory;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;

/**
 * Guarda cada borrador en su propio archivo JSON,
 * {@code <carpeta de datos>/projects/<id>.json}, con escritura atómica.
 *
 * <p>Al listar, un archivo dañado, de una versión más nueva o cuyo id no
 * coincide con su nombre se omite y se anota en el log, para que un archivo
 * malo no impida abrir los demás. Al abrirlo directamente, el error nombra el
 * archivo.</p>
 */
@Slf4j
@Component
public class JsonProjectDraftRepository implements ProjectDraftRepository {

	/** Subcarpeta de los borradores dentro de la carpeta de datos. */
	static final String DIRECTORY = "projects";

	/** Versión del formato que escribe esta aplicación. */
	static final int SCHEMA_VERSION = 1;

	/** Extensión de los archivos de borrador. */
	private static final String EXTENSION = ".json";

	/** Fábrica de archivos de la carpeta de datos. */
	private final JsonFileStoreFactory stores;

	/** Carpeta de los borradores. */
	private final Path directory;

	/**
	 * Prepara el repositorio; la carpeta se crea al guardar el primer borrador.
	 *
	 * @param stores fábrica de archivos de la carpeta de datos
	 */
	public JsonProjectDraftRepository(final JsonFileStoreFactory stores) {
		this.stores = stores;
		this.directory = stores.path(DIRECTORY);
	}

	/**
	 * Lee todos los borradores que se pueden leer.
	 *
	 * @return lista inmutable, del más reciente al más antiguo
	 * @throws IllegalStateException si la carpeta existe y no se puede listar
	 */
	@Override
	public synchronized List<ProjectDraft> findAll() {
		if (Files.notExists(directory)) {
			return List.of();
		}
		List<ProjectDraft> drafts = new ArrayList<>();
		try (Stream<Path> files = Files.list(directory)) {
			for (Path file : files.filter(path -> path.getFileName().toString().endsWith(EXTENSION)).toList()) {
				String id = idOf(file);
				if (!ProjectDraft.isValidId(id)) {
					log.warn("Se omitió {}: su nombre no es el id de un borrador", file);
					continue;
				}
				try {
					drafts.add(read(id));
				} catch (RuntimeException e) {
					log.warn("Se omitió el borrador {}: {}", file, e.getMessage());
				}
			}
		} catch (IOException e) {
			throw new IllegalStateException("No se pudo listar " + directory + ": " + e.getMessage(), e);
		}
		drafts.sort(Comparator.comparing(ProjectDraft::updatedAt).reversed());
		return List.copyOf(drafts);
	}

	/**
	 * Lee un borrador.
	 *
	 * @param id identificador; uno con formato inválido nunca existe
	 * @return el borrador, o vacío si no existe
	 * @throws IllegalStateException si existe pero no se puede leer, es de
	 *                               una versión más nueva o su id no coincide
	 */
	@Override
	public synchronized Optional<ProjectDraft> findById(final String id) {
		if (!ProjectDraft.isValidId(id) || Files.notExists(fileOf(id))) {
			return Optional.empty();
		}
		return Optional.of(read(id));
	}

	/**
	 * Escribe el borrador en su archivo, creando la carpeta si hace falta.
	 *
	 * @param draft borrador a guardar
	 * @return el mismo borrador
	 * @throws IllegalStateException si la carpeta o el archivo no se pueden escribir
	 */
	@Override
	public synchronized ProjectDraft save(final ProjectDraft draft) {
		try {
			Files.createDirectories(directory);
		} catch (IOException e) {
			throw new IllegalStateException("No se pudo crear " + directory + ": " + e.getMessage(), e);
		}
		store(draft.id()).write(DraftFile.from(draft));
		return draft;
	}

	/**
	 * Borra el archivo de un borrador.
	 *
	 * @param id identificador
	 * @return {@code true} si existía y se borró
	 * @throws IllegalStateException si existe y no se puede borrar
	 */
	@Override
	public synchronized boolean delete(final String id) {
		if (!ProjectDraft.isValidId(id) || Files.notExists(fileOf(id))) {
			return false;
		}
		store(id).delete();
		return true;
	}

	/**
	 * Lee y valida el archivo de un borrador.
	 *
	 * @param id identificador válido
	 * @return el borrador
	 * @throws IllegalStateException si no se puede leer, es de una versión más
	 *                               nueva o su id no coincide con el archivo
	 */
	private ProjectDraft read(final String id) {
		DraftFile file = store(id).read();
		if (file.schemaVersion() > SCHEMA_VERSION) {
			throw new IllegalStateException(fileOf(id) + " se guardó con una versión más nueva del generador "
					+ "(formato " + file.schemaVersion() + "); actualice la aplicación para abrirlo");
		}
		if (!id.equals(file.id())) {
			throw new IllegalStateException("El id de " + fileOf(id) + " ('" + file.id()
					+ "') no coincide con el nombre del archivo");
		}
		return file.toDomain();
	}

	/**
	 * Almacén del archivo de un borrador.
	 *
	 * @param id identificador válido
	 * @return almacén del archivo
	 */
	private JsonFileStore<DraftFile> store(final String id) {
		return stores.create(DIRECTORY + "/" + id + EXTENSION, DraftFile.class);
	}

	/**
	 * Ruta del archivo de un borrador.
	 *
	 * @param id identificador válido
	 * @return ruta del archivo
	 */
	private Path fileOf(final String id) {
		return directory.resolve(id + EXTENSION);
	}

	/**
	 * Id que indica el nombre de un archivo.
	 *
	 * @param file archivo de la carpeta
	 * @return el nombre sin la extensión
	 */
	private static String idOf(final Path file) {
		String name = file.getFileName().toString();
		return name.substring(0, name.length() - EXTENSION.length());
	}

	/**
	 * Formato del archivo de un borrador.
	 *
	 * @param schemaVersion versión del formato
	 * @param id            identificador; debe coincidir con el nombre del archivo
	 * @param name          nombre del borrador
	 * @param createdAt     cuándo se creó
	 * @param updatedAt     cuándo se guardó por última vez
	 * @param request       contenido del asistente
	 */
	record DraftFile(int schemaVersion, String id, String name, Instant createdAt, Instant updatedAt,
					 Map<String, Object> request) {

		/**
		 * Convierte un borrador al formato del archivo, con la versión actual.
		 *
		 * @param draft borrador
		 * @return contenido del archivo
		 */
		static DraftFile from(final ProjectDraft draft) {
			return new DraftFile(SCHEMA_VERSION, draft.id(), draft.name(), draft.createdAt(), draft.updatedAt(),
					draft.request());
		}

		/**
		 * Convierte el contenido del archivo en un borrador.
		 *
		 * @return borrador validado
		 */
		ProjectDraft toDomain() {
			return new ProjectDraft(id, name, createdAt, updatedAt, request);
		}
	}
}