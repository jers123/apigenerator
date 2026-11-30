package org.jers.apigenerator.core.project;

/**
 * Diagrama UML que se genera en {@code docs/diagramas/} como Mermaid.
 */
public enum DiagramKind {

	/** Entidad‑relación con los tipos SQL de la base de desarrollo. */
	ENTITY_RELATIONSHIP("Entidad‑relación", "entidad-relacion", true),

	/** Clases de todo el proyecto. */
	CLASS("Clases", "clases", false),

	/** Secuencia de las operaciones; un archivo por entidad. */
	SEQUENCE("Secuencia", "secuencia", false),

	/** Paquetes y componentes del proyecto. */
	PACKAGE("Paquetes y componentes", "paquetes", false);

	/** Nombre legible. */
	private final String label;

	/** Nombre base del archivo, sin extensión; la secuencia le agrega la entidad. */
	private final String fileName;

	/** Si necesita una base de desarrollo, porque usa sus tipos SQL. */
	private final boolean requiresDatabase;

	/**
	 * Crea el tipo de diagrama.
	 *
	 * @param label            nombre legible
	 * @param fileName         nombre base del archivo
	 * @param requiresDatabase si necesita una base de desarrollo
	 */
	DiagramKind(final String label, final String fileName, final boolean requiresDatabase) {
		this.label = label;
		this.fileName = fileName;
		this.requiresDatabase = requiresDatabase;
	}

	/**
	 * Nombre legible.
	 *
	 * @return por ejemplo «Clases»
	 */
	public String label() {
		return label;
	}

	/**
	 * Nombre base del archivo.
	 *
	 * @return por ejemplo {@code clases}
	 */
	public String fileName() {
		return fileName;
	}

	/**
	 * Indica si el diagrama necesita una base de desarrollo.
	 *
	 * @return {@code true} solo para el entidad‑relación
	 */
	public boolean requiresDatabase() {
		return requiresDatabase;
	}
}