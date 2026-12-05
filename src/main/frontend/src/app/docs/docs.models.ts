/** Documento de `public/docs`, tal como lo describe `public/docs/index.json`. */
export interface DocEntry {
  /** Nombre del archivo sin `.md`; el visor lo abre en `/docs/<name>`. */
  readonly name: string;

  /** Título: el primer `# ` del documento. */
  readonly title: string;

  /** Resumen del comentario `<!-- resumen: … -->`, o `null`. */
  readonly summary: string | null;

  /** Categoría del comentario `<!-- categoría: … -->`, o `null`. */
  readonly category: string | null;
}

/** Documentos de una categoría, para mostrarlos juntos. */
export interface DocGroup {
  /** Nombre de la categoría. */
  readonly category: string;

  /** Documentos, en el orden del índice. */
  readonly docs: readonly DocEntry[];
}