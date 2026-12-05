import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatProgressBarModule } from "@angular/material/progress-bar";
import { RouterLink } from "@angular/router";
import { DocsApi } from "../docs-api";
import { groupDocs, matchesQuery } from "../docs-index";
import { DocEntry } from "../docs.models";

/**
 * Página "Documentación": lista los documentos de `public/docs`, agrupados
 * por categoría y con un buscador, y abre cada uno en el visor. La lista sale
 * de `public/docs/index.json`, así que un documento nuevo aparece solo con
 * dejar su `.md` en la carpeta.
 */
@Component({
  imports: [MatFormFieldModule, MatInputModule, MatProgressBarModule, RouterLink],
  selector: 'app-doc-list',
  styleUrl: './doc-list.css',
  templateUrl: './doc-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocList {
  /** Cliente del índice de la documentación. */
  private readonly api = inject(DocsApi);

  /** Índice de los documentos. */
  protected readonly index = rxResource({ stream: () => this.api.list() });

  /** Texto buscado. */
  protected readonly query = signal('');

  /** Documentos del índice, o ninguno mientras carga o si falló. */
  private readonly docs = computed<readonly DocEntry[]>(() => (this.index.hasValue() ? this.index.value() : []));

  /** Cantidad de documentos del índice. */
  protected readonly total = computed(() => this.docs().length);

  /** Documentos que coinciden con la búsqueda, por categoría. */
  protected readonly groups = computed(() => groupDocs(this.docs().filter((doc) => matchesQuery(doc, this.query()))));

  /** Cantidad de documentos que coinciden con la búsqueda. */
  protected readonly found = computed(() => this.groups().reduce((sum, group) => sum + group.docs.length, 0));

  /** Si se muestran los títulos de las categorías: solo con más de una. */
  protected readonly showCategories = computed(() => this.groups().length > 1);

  /** Si el índice no se pudo cargar. */
  protected readonly indexMissing = computed(() => Boolean(this.index.error()));

  /**
   * Actualiza la búsqueda con lo que se escribe.
   * @param event entrada del campo de búsqueda
   */
  protected search(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }
}