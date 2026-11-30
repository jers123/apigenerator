import { ChangeDetectionStrategy, Component, computed, Inject, inject, InjectionToken, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { debounceTime, map, merge, Observable, of, scan, startWith, switchMap, tap } from 'rxjs';
import { ProjectWizard } from '../project-wizard/project-wizard';
import { toProjectRequest } from '../project-form';
import { ProjectRequest } from '../project.models';
import { notBlank } from '../../catalog/group-editor/group-form';
import { ProjectDraftApi } from '../../draft/project-draft-api';
import { OpenedProject, ProjectOpener } from '../../draft/project-opener';
import { problemMessage } from '../../shared/problem-detail';
import { LeaveConfirmation } from '../../shared/unsaved-changes.guard';

/** Valor del parámetro `:id` para un proyecto nuevo. */
export const NEW_PROJECT_ID = 'new';

/** Pregunta al salir con cambios sin guardar. */
export const LEAVE_MESSAGE = 'Hay cambios sin guardar. ¿Salir de todos modos?';

/** Espera, en milisegundos, desde el último cambio hasta el autoguardado. */
export const AUTOSAVE_DELAY_MS = new InjectionToken<number>('AUTOSAVE_DELAY_MS', { factory: () => 3000 });

/** Proyecto que se pide abrir. */
interface ProjectTarget {
  /** Id del borrador, o `null` para un proyecto nuevo. */
  readonly id: string | null;
}

/**
 * Huella de lo que se guarda, para saber si hay cambios.
 * @param name nombre del borrador
 * @param request contenido del asistente
 * @returns texto comparable
 */
function snapshotOf(name: string, request: ProjectRequest): string {
  return JSON.stringify({ name: name.trim(), request });
}

/**
 * Pantalla de un proyecto: abre un borrador (o uno nuevo) en el asistente,
 * lo guarda con el botón o solo unos segundos después de cada cambio, y
 * avisa antes de salir con cambios sin guardar.
 */
@Component({
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, RouterLink, ProjectWizard],
  selector: 'app-project-editor',
  styleUrl: './project-editor.css',
  templateUrl: './project-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
})
export class ProjectEditor implements LeaveConfirmation {
  /** Carga de proyectos y catálogos. */
  private readonly opener = inject(ProjectOpener);

  /** Cliente de la API de borradores. */
  private readonly draftApi = inject(ProjectDraftApi);

  /** Enrutador, para cambiar la URL tras el primer guardado. */
  private readonly router = inject(Router);

  /** Ruta actual, para leer el id del borrador. */
  private readonly route = inject(ActivatedRoute);

  /** Espera del autoguardado. */
  private readonly autosaveDelay = inject(AUTOSAVE_DELAY_MS);

  /** Nombre del borrador. */
  protected readonly name = new FormControl('', { nonNullable: true, validators: notBlank });

  /** Id del borrador abierto, o `null` si aún no se guarda. */
  protected readonly draftId = signal<string | null>(null);

  /** Lo que se quitó al abrir porque ya no existe en los catálogos. */
  protected readonly discarded = signal<readonly string[]>([]);

  /** Si hay un guardado en curso. */
  protected readonly saving = signal(false);

  /** Mensaje del último guardado fallido. */
  protected readonly saveError = signal<string | null>(null);

  /** Qué proyecto abrir; `undefined` hasta leer la ruta. */
  private readonly target = signal<ProjectTarget | undefined>(undefined);

  /** Huella de lo último guardado o abierto. */
  private readonly savedSnapshot = signal<string | null>(null);

  /** Proyecto abierto; al llegar, fija nombre, id, huella y avisos. */
  protected readonly project = rxResource({
    params: () => this.target(),
    stream: ({ params }) =>
      this.opener.open(params.id).pipe(
        tap((opened) => {
          this.draftId.set(opened.id);
          this.name.setValue(opened.name);
          this.discarded.set(opened.discarded);
          this.saveError.set(null);
          this.savedSnapshot.set(snapshotOf(opened.name, toProjectRequest(opened.form)));
        }),
      ),
  });

  /** Proyecto abierto, o `null` mientras carga o si falló. */
  protected readonly current = computed<OpenedProject | null>(() =>
    this.project.hasValue() ? this.project.value() : null,
  );

  /** El proyecto en una lista, para crear un asistente nuevo cada vez que se abre otro. */
  protected readonly opened = computed<readonly OpenedProject[]>(() => {
    const project = this.current();
    return project ? [project] : [];
  });

  /** Se incrementa con cada cambio del formulario o del nombre. */
  private readonly changes = toSignal(
    merge(
      toObservable(this.current).pipe(
        switchMap((project): Observable<unknown> =>
          project ? project.form.valueChanges.pipe(startWith(null)) : of(null),
        ),
      ),
      this.name.valueChanges,
    ).pipe(scan((count: number) => count + 1, 0)),
    { initialValue: 0 },
  );

  /** Huella de lo que hay ahora en pantalla. */
  private readonly currentSnapshot = computed(() => {
    this.changes();
    const project = this.current();
    return project ? snapshotOf(this.name.value, toProjectRequest(project.form)) : null;
  });

  /** Si hay cambios sin guardar. */
  protected readonly dirty = computed(() => {
    const snapshot = this.currentSnapshot();
    return snapshot !== null && snapshot !== this.savedSnapshot();
  });

  /** Estado del guardado, para la barra. */
  protected readonly status = computed(() => {
    if (this.saving()) {
      return 'Guardando…';
    }
    if (this.dirty()) {
      return 'Cambios sin guardar';
    }
    return this.draftId() === null ? 'Proyecto nuevo, aún sin guardar' : 'Guardado';
  });

  /** Mensaje si el proyecto no se pudo abrir. */
  protected readonly loadError = computed(() => {
    const error = this.project.error();
    return error ? problemMessage(error) : null;
  });

  /**
   * Abre el proyecto de la ruta (sin reabrir el que se acaba de guardar) y
   * programa el autoguardado.
   */
  constructor() {
    this.route.paramMap
      .pipe(
        map((params: ParamMap): string | null => params.get('id')),
        takeUntilDestroyed(),
      )
      .subscribe((param: string | null) => {
        const id = !param || param === NEW_PROJECT_ID ? null : param;
        if (id === null || id !== this.draftId()) {
          this.target.set({ id });
        }
      });

    toObservable(this.currentSnapshot)
      .pipe(debounceTime(this.autosaveDelay), takeUntilDestroyed())
      .subscribe(() => this.autosaveIfNeeded());
  }

  /**
   * Guarda el proyecto: lo crea la primera vez y después guarda encima.
   * Tras crearlo, la URL pasa a la del borrador sin volver a abrirlo.
   */
  protected save(): void {
    const project = this.current();
    if (!project || this.saving()) {
      return;
    }
    this.name.markAsTouched();
    const name = this.name.value.trim();
    if (name === '') {
      this.saveError.set('Escribe un nombre para guardar el proyecto.');
      return;
    }
    const request = toProjectRequest(project.form);
    const snapshot = snapshotOf(name, request);
    const id = this.draftId();
    this.saving.set(true);
    this.saveError.set(null);
    const call = id === null ? this.draftApi.create({ name, request }) : this.draftApi.update(id, { name, request });
    call.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.savedSnapshot.set(snapshot);
        if (id === null) {
          this.draftId.set(saved.id);
          void this.router.navigate(['/projects', saved.id], { replaceUrl: true });
        }
        this.autosaveIfNeeded();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.saveError.set(problemMessage(error));
      },
    });
  }

  /**
   * Pregunta antes de salir si hay cambios sin guardar; ir a la URL del
   * propio borrador no cuenta como salir.
   * @param nextUrl URL a la que se va
   * @returns `true` si se puede salir
   */
  canLeave(nextUrl: string): boolean {
    const id = this.draftId();
    if (!this.dirty() || (id !== null && nextUrl === `/projects/${id}`)) {
      return true;
    }
    return window.confirm(LEAVE_MESSAGE);
  }

  /**
   * Pide al navegador que avise si se cierra o recarga la pestaña con cambios.
   * @param event evento del navegador
   */
  protected onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.dirty()) {
      event.preventDefault();
    }
  }

  /** Guarda solo si el borrador ya existe, hay cambios, el nombre es válido y no hay otro guardado en curso. */
  private autosaveIfNeeded(): void {
    if (this.draftId() !== null && this.dirty() && !this.saving() && this.name.valid) {
      this.save();
    }
  }
}