// @ts-check
/**
 * Genera `public/docs/index.json`, el índice que muestra el menú
 * «Documentación». El navegador no puede listar una carpeta, así que este
 * script la lee:
 *
 *   node scripts/docs-index.mjs                     genera el índice una vez
 *   node scripts/docs-index.mjs --watch             lo genera y lo actualiza al cambiar la carpeta
 *   node scripts/docs-index.mjs --watch -- ng serve además lanza el comando y termina con él
 *
 * `npm start` usa la última forma; `npm run build` y `npm run watch`, la primera.
 *
 * Cada `.md` de `public/docs` entra con su nombre, su título (el primer
 * `# `) y, si los tiene, los comentarios opcionales que van al inicio:
 *
 *   <!-- resumen: De qué trata el documento, en una o dos frases. -->
 *   <!-- categoría: Spring Boot -->
 *
 * Los comentarios no se ven en el visor. Para agregar un documento basta con
 * dejar el `.md` en la carpeta.
 */
import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/** Carpeta de los documentos. */
const DOCS_DIR = new URL('../public/docs/', import.meta.url);

/** Índice que se genera. */
const INDEX_FILE = new URL('index.json', DOCS_DIR);

/** Nombre de archivo que el visor puede abrir: minúsculas, números y guiones. */
const DOC_FILE = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;

/** Primer título de nivel 1. */
const TITLE = /^#[ \t]+(.+?)[ \t]*$/m;

/** Comentario con el resumen. */
const SUMMARY = /<!--\s*resumen:\s*([\s\S]*?)\s*-->/i;

/** Comentario con la categoría, con o sin tilde. */
const CATEGORY = /<!--\s*categor[ií]a:\s*([\s\S]*?)\s*-->/i;

/** Espera, en milisegundos, para agrupar los cambios seguidos de un mismo guardado. */
const WATCH_DELAY_MS = 200;

/**
 * Texto de un comentario en una sola línea.
 * @param {RegExp} pattern comentario buscado
 * @param {string} markdown documento
 * @returns {string | null} el texto, o `null` si no está o está vacío
 */
function commentText(pattern, markdown) {
  const text = pattern.exec(markdown)?.[1].replace(/\s+/g, ' ').trim();
  return text ? text : null;
}

/**
 * Entrada del índice para un documento.
 * @param {string} name nombre del archivo sin `.md`
 * @param {string} markdown contenido del documento
 * @returns {{ name: string, title: string, summary: string | null, category: string | null }} la entrada
 */
export function describeDoc(name, markdown) {
  return {
    name,
    title: TITLE.exec(markdown)?.[1] ?? name,
    summary: commentText(SUMMARY, markdown),
    category: commentText(CATEGORY, markdown),
  };
}

/** Lee la carpeta y escribe el índice si cambió. */
async function buildIndex() {
  const files = (await readdir(DOCS_DIR)).filter((file) => file.endsWith('.md')).sort();
  const docs = [];
  for (const file of files) {
    const match = DOC_FILE.exec(file);
    if (!match) {
      console.warn(`docs-index: se omite «${file}»: el nombre debe tener solo minúsculas, números y guiones.`);
      continue;
    }
    docs.push(describeDoc(match[1], await readFile(new URL(file, DOCS_DIR), 'utf8')));
  }
  const json = `${JSON.stringify(docs, null, 2)}\n`;
  const previous = await readFile(INDEX_FILE, 'utf8').catch(() => null);
  if (json !== previous) {
    await writeFile(INDEX_FILE, json, 'utf8');
    console.log(`docs-index: ${docs.length} documentos en public/docs/index.json`);
  }
}

/**
 * Vigila la carpeta y vuelve a generar el índice cuando se agrega, cambia,
 * renombra o borra un `.md`.
 * @returns {import('node:fs').FSWatcher} el vigilante, para cerrarlo
 */
function watchDocs() {
  /** @type {NodeJS.Timeout | undefined} */
  let pending;
  const watcher = watch(fileURLToPath(DOCS_DIR), (_event, file) => {
    if (!file || !String(file).endsWith('.md')) {
      return;
    }
    clearTimeout(pending);
    pending = setTimeout(() => {
      buildIndex().catch((error) => console.error('docs-index:', error));
    }, WATCH_DELAY_MS);
  });
  console.log('docs-index: vigilando public/docs');
  return watcher;
}

/**
 * Lanza el comando que sigue a `--` y termina el proceso cuando él termina.
 * @param {string} command comando completo, por ejemplo `ng serve`
 * @param {import('node:fs').FSWatcher} watcher vigilante a cerrar al final
 */
function runCommand(command, watcher) {
  const child = spawn(command, { shell: true, stdio: 'inherit' });
  child.on('exit', (code) => {
    watcher.close();
    process.exit(code ?? 0);
  });
}

const args = process.argv.slice(2);
const separator = args.indexOf('--');
const command = separator >= 0 ? args.slice(separator + 1).join(' ') : '';

await buildIndex();
if (args.includes('--watch')) {
  const watcher = watchDocs();
  if (command) {
    runCommand(command, watcher);
  }
}