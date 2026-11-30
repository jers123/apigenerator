import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

import { draftFileName, parseDraftFile, toDraftFileJson } from '../draft-file';
import { ProjectDraftApi } from '../project-draft-api';
import { ProjectDraftSummary } from '../project-draft.models';
import { downloadTextFile } from '../../shared/download';
import { problemMessage } from '../../shared/problem-detail';

/**
 * Página "Proyectos": lista los borradores guardados y permite abrirlos,
 * duplicarlos, exportarlos, borrarlos e importar uno desde un archivo.
 */
@Component({
  imports: [DatePipe, MatButtonModule, MatProgressBarModule, RouterLink],
  selector: 'app-project-list',
  styleUrl: './project-list.css',
  templateUrl: './project-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectList {
  /** Cliente de la API de borradores. */
  private readonly api = inject(ProjectDraftApi);

  /** Borradores guardados. */
  protected readonly drafts = rxResource({ stream: () => this.api.list() });

  /** Filas de la tabla, o vacía mientras carga o si falló. */
  protected readonly rows = computed<readonly ProjectDraftSummary[]>(() =>
    this.drafts.hasValue() ? this.drafts.value() : [],
  );

  /** Id del borrador cuyo borrado se está confirmando, o `null`. */
  protected readonly confirmingDelete = signal<string | null>(null);

  /** Si hay una acción en curso. */
  protected readonly busy = signal(false);

  /** Aviso de la última acción exitosa. */
  protected readonly notice = signal<string | null>(null);

  /** Mensaje de la última acción fallida. */
  protected readonly actionError = signal<string | null>(null);

  /** Mensaje si la lista no se pudo cargar. */
  protected readonly loadError = computed(() => {
    const error = this.drafts.error();
    return error ? problemMessage(error) : null;
  });

  /**
   * Coordenadas del proyecto para la tabla.
   * @param row fila
   * @returns `groupId:artifactId`, o una raya si faltan
   */
  protected coordinates(row: ProjectDraftSummary): string {
    return row.groupId && row.artifactId ? `${row.groupId}:${row.artifactId}` : '—';
  }

  /**
   * Duplica un borrador.
   * @param row fila
   */
  protected duplicate(row: ProjectDraftSummary): void {
    this.run(this.api.duplicate(row.id), (copy) => `Se creó «${copy.name}».`);
  }

  /**
   * Borra un borrador ya confirmado.
   * @param row fila
   */
  protected remove(row: ProjectDraftSummary): void {
    this.confirmingDelete.set(null);
    this.run(this.api.remove(row.id), () => `Se borró «${row.name}».`);
  }

  /**
   * Descarga un borrador como archivo `.apigen.json`.
   * @param row fila
   */
  protected exportDraft(row: ProjectDraftSummary): void {
    this.startAction();
    this.api.get(row.id).subscribe({
      next: (draft) => {
        this.busy.set(false);
        downloadTextFile(draftFileName(draft.name), toDraftFileJson(draft.name, draft.request));
        this.notice.set(`Se exportó «${draft.name}».`);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  /**
   * Importa el archivo elegido: lo valida y lo guarda como borrador nuevo.
   * @param event cambio del campo de archivo
   */
  protected importFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.startAction();
    file
      .text()
      .then((text) => this.run(this.api.create(parseDraftFile(text)), (created) => `Se importó «${created.name}».`))
      .catch((error: unknown) => this.fail(error));
  }

  /**
   * Ejecuta una acción que cambia la lista y la vuelve a cargar al terminar.
   * @param call llamada a la API
   * @param message aviso a mostrar con el resultado
   */
  private run<T>(call: Observable<T>, message: (result: T) => string): void {
    this.startAction();
    call.subscribe({
      next: (result) => {
        this.busy.set(false);
        this.notice.set(message(result));
        this.drafts.reload();
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  /** Marca el inicio de una acción y limpia los mensajes anteriores. */
  private startAction(): void {
    this.busy.set(true);
    this.notice.set(null);
    this.actionError.set(null);
  }

  /**
   * Muestra el error de una acción.
   * @param error error de la API o del archivo
   */
  private fail(error: unknown): void {
    this.busy.set(false);
    this.actionError.set(problemMessage(error));
  }
}