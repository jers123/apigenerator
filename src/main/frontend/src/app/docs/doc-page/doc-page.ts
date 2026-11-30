import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute } from '@angular/router';
import { marked } from 'marked';
import { map } from 'rxjs';

/** Nombre válido de un documento: minúsculas, números y guiones. */
const DOC_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Carpeta, servida desde `public`, donde están los documentos. */
const DOCS_PATH = '/docs';

/**
 * Convierte Markdown en HTML, con tablas y demás extensiones de GitHub.
 * Angular limpia el resultado al insertarlo en la página.
 * @param markdown texto Markdown
 * @returns HTML sin limpiar
 */
export function markdownToHtml(markdown: string): string {
  return marked.parse(markdown, { async: false, gfm: true });
}

/**
 * Página que muestra con formato un documento Markdown de `public/docs`,
 * por ejemplo `/docs/tipos-datos-sql-java` muestra
 * `public/docs/tipos-datos-sql-java.md`.
 */
@Component({
  imports: [MatProgressBarModule],
  selector: 'app-doc-page',
  styleUrl: './doc-page.css',
  templateUrl: './doc-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocPage {
  /** Cliente HTTP de Angular. */
  private readonly http = inject(HttpClient);

  /** Nombre del documento, de la ruta. */
  private readonly name = toSignal(inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('name') ?? '')), {
    initialValue: '',
  });

  /** Si el nombre es válido. */
  private readonly validName = computed(() => DOC_NAME.test(this.name()));

  /** Documento convertido a HTML. */
  protected readonly doc = rxResource({
    params: () => (this.validName() ? this.name() : undefined),
    stream: ({ params }) =>
      this.http.get(`${DOCS_PATH}/${params}.md`, { responseType: 'text' }).pipe(map(markdownToHtml)),
  });

  /** HTML del documento, o `null` mientras carga o si falló. */
  protected readonly html = computed(() => (this.doc.hasValue() ? this.doc.value() : null));

  /** Motivo por el que no se muestra el documento, o `null`. */
  protected readonly errorMessage = computed(() => {
    if (!this.validName()) {
      return `«${this.name()}» no es un nombre de documento válido.`;
    }
    return this.doc.error() ? `No se encontró el documento «${this.name()}».` : null;
  });
}