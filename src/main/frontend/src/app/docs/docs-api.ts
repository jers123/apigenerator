import { HttpClient } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import { Observable } from "rxjs";
import { DOCS_INDEX_URL } from "./docs-index";
import { DocEntry } from "./docs.models";

/** Cliente del índice de la documentación servida en `public/docs`. */
@Service()
export class DocsApi {
  /** Cliente HTTP de Angular. */
  private readonly http = inject(HttpClient);

  /**
   * Obtiene los documentos disponibles.
   * @returns flujo que emite los documentos ordenados por nombre; si el
   *   índice no se generó, emite un `HttpErrorResponse` 404
   */
  list(): Observable<readonly DocEntry[]> {
    return this.http.get<readonly DocEntry[]>(DOCS_INDEX_URL);
  }
}