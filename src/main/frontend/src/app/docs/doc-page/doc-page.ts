import { HttpClient } from '@angular/common/http';
import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { marked } from 'marked';
import { map } from 'rxjs';

/** Nombre válido de un documento: minúsculas, números y guiones. */
const DOC_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Carpeta, servida desde `public`, donde están los documentos. */
const DOCS_PATH = '/docs';

/** Enlace a otro documento por su archivo, con sección opcional: `02-patrones.md#3-x`. */
const MARKDOWN_LINK = /^(?:\.\/)?([a-z0-9]+(?:-[a-z0-9]+)*)\.md(#.*)?$/;

/** Caracteres que GitHub quita al formar el ancla de un título. */
const NOT_IN_SLUG = /[^\p{L}\p{N}\p{M}\s_-]/gu;

/** Títulos de un documento. */
const HEADINGS = 'h1, h2, h3, h4, h5, h6';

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
 * Ancla de un título igual que la de GitHub: en minúsculas, sin signos de
 * puntuación ni símbolos, y cada espacio como guion.
 * @param text texto del título
 * @returns por ejemplo `61-hexagonal-ports--adapters--cockburn-2005`
 */
export function headingSlug(text: string): string {
  return text.trim().toLowerCase().replace(NOT_IN_SLUG, '').replace(/\s/g, '-');
}

/**
 * Prepara un documento ya insertado en la página: da a cada título su ancla,
 * numerando las repetidas como GitHub (`x`, `x-1`…), y convierte los
 * enlaces a otro `.md` en rutas del visor. Se puede llamar varias veces.
 * @param root elemento que contiene el documento
 */
export function prepareDocument(root: ParentNode): void {
  const seen = new Map<string, number>();
  for (const heading of root.querySelectorAll<HTMLElement>(HEADINGS)) {
    const base = headingSlug(heading.textContent ?? '');
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    heading.id = count === 0 ? base : `${base}-${count}`;
  }
  for (const link of root.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const match = MARKDOWN_LINK.exec(link.getAttribute('href') ?? '');
    if (match) {
      link.setAttribute('href', `${DOCS_PATH}/${match[1]}${match[2] ?? ''}`);
    }
  }
}

/**
 * Decodifica un fragmento de URL; `marked` codifica las tildes de los enlaces.
 * @param fragment fragmento sin `#`
 * @returns el fragmento decodificado, o tal cual si no se puede
 */
function decodeFragment(fragment: string): string {
  try {
    return decodeURIComponent(fragment);
  } catch {
    return fragment;
  }
}

/**
 * Página que muestra con formato un documento Markdown de `public/docs`,
 * por ejemplo `/docs/tipos-datos-sql-java` muestra
 * `public/docs/tipos-datos-sql-java.md`. Los títulos tienen anclas como en
 * GitHub, los enlaces del índice desplazan la página hasta su sección, los
 * enlaces a otros documentos se abren en el visor y una URL con fragmento
 * (`/docs/x#seccion`) abre el documento en esa sección. Arriba enlaza la
 * lista de toda la documentación.
 */
@Component({
  imports: [MatProgressBarModule, RouterLink],
  selector: 'app-doc-page',
  styleUrl: './doc-page.css',
  templateUrl: './doc-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(click)': 'followLink($event)' },
})
export class DocPage {
  /** Cliente HTTP de Angular. */
  private readonly http = inject(HttpClient);

  /** Ruta activa. */
  private readonly route = inject(ActivatedRoute);

  /** Router, para navegar sin recargar la página. */
  private readonly router = inject(Router);

  /** Nombre del documento, de la ruta. */
  private readonly name = toSignal(this.route.paramMap.pipe(map((params) => params.get('name') ?? '')), {
    initialValue: '',
  });

  /** Sección pedida en la URL, o `null`. */
  private readonly fragment = toSignal(this.route.fragment, { initialValue: null });

  /** Contenedor del documento, una vez mostrado. */
  private readonly article = viewChild<ElementRef<HTMLElement>>('article');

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

  /** Después de mostrar el documento o cambiar de sección: anclas, enlaces y desplazamiento. */
  constructor() {
    afterRenderEffect(() => {
      const article = this.article()?.nativeElement;
      const html = this.html();
      const fragment = this.fragment();
      if (!article || html === null) {
        return;
      }
      prepareDocument(article);
      if (fragment) {
        this.scrollTo(article, fragment);
      }
    });
  }

  /**
   * Atiende los clics en los enlaces del documento: un `#seccion` desplaza
   * la página y deja la sección en la URL; un `/docs/...` navega sin
   * recargar. Con una tecla modificadora o `target` se deja al navegador.
   * @param event clic en la página
   */
  protected followLink(event: MouseEvent): void {
    const article = this.article()?.nativeElement;
    const link = (event.target as Element | null)?.closest('a');
    const href = link?.getAttribute('href');
    if (!article || !link || !href || !article.contains(link) || link.target !== ''
      || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }
    if (href.startsWith('#')) {
      event.preventDefault();
      const fragment = decodeFragment(href.slice(1));
      this.scrollTo(article, fragment);
      void this.router.navigate([], { relativeTo: this.route, fragment });
    } else if (href.startsWith(`${DOCS_PATH}/`)) {
      event.preventDefault();
      void this.router.navigateByUrl(href);
    }
  }

  /**
   * Desplaza la página hasta una sección del documento.
   * @param article contenedor del documento
   * @param fragment ancla de la sección
   */
  private scrollTo(article: HTMLElement, fragment: string): void {
    const target = [...article.querySelectorAll<HTMLElement>(HEADINGS)].find((heading) => heading.id === fragment);
    target?.scrollIntoView({ block: 'start' });
  }
}