import { DocEntry, DocGroup } from "./docs.models";

/** Índice que genera `scripts/docs-index.mjs` al servir o compilar. */
export const DOCS_INDEX_URL = '/docs/index.json';

/** Categoría de los documentos que no declaran una. */
export const OTHER_CATEGORY = 'Otros';

/**
 * Texto en minúsculas y sin tildes, para buscar sin importar cómo se escriba.
 * @param text texto original
 * @returns por ejemplo `seguridad` para `Seguridad` y `codigo` para `código`
 */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * Indica si un documento coincide con una búsqueda: cada palabra debe estar
 * en su título, resumen, categoría o nombre, sin importar tildes ni mayúsculas.
 * @param doc documento
 * @param query texto buscado; vacío coincide con todos
 * @returns `true` si contiene todas las palabras
 */
export function matchesQuery(doc: DocEntry, query: string): boolean {
  const words = normalizeText(query).split(/\s+/).filter((word) => word.length > 0);
  const text = normalizeText([doc.title, doc.summary ?? '', doc.category ?? '', doc.name].join(' '));
  return words.every((word) => text.includes(word));
}

/**
 * Agrupa los documentos por categoría: las categorías en orden alfabético y
 * los documentos sin categoría al final, en «Otros».
 * @param docs documentos en el orden del índice
 * @returns los grupos, cada uno con sus documentos en el mismo orden
 */
export function groupDocs(docs: readonly DocEntry[]): readonly DocGroup[] {
  const groups = new Map<string, DocEntry[]>();
  for (const doc of docs) {
    const category = doc.category ?? OTHER_CATEGORY;
    groups.set(category, [...(groups.get(category) ?? []), doc]);
  }
  return [...groups.entries()]
    .map(([category, entries]) => ({ category, docs: entries }))
    .sort((first, second) => compareCategories(first.category, second.category));
}

/**
 * Orden de dos categorías: alfabético en español, con «Otros» al final.
 * @param first una categoría
 * @param second otra categoría
 * @returns negativo si `first` va antes, positivo si va después
 */
function compareCategories(first: string, second: string): number {
  if (first === OTHER_CATEGORY || second === OTHER_CATEGORY) {
    return Number(first === OTHER_CATEGORY) - Number(second === OTHER_CATEGORY);
  }
  return first.localeCompare(second, 'es');
}