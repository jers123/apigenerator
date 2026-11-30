import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormArray } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { SecurityApi } from '../security-api';
import { SecurityBaseDefinition } from '../security.models';
import { DependencyRows } from '../../catalog/dependency-rows/dependency-rows';
import { dependencyForm, DependencyForm, toDependencyDefinition } from '../../catalog/group-editor/group-form';
import { problemMessage } from '../../shared/problem-detail';

/**
 * Crea las filas editables de la base.
 * @param base dependencias base guardadas
 * @returns una fila por dependencia
 */
function baseRows(base: SecurityBaseDefinition): FormArray<DependencyForm> {
  return new FormArray(base.dependencies.map((dependency) => dependencyForm(dependency)));
}

/**
 * Pestaña para administrar las dependencias base de seguridad: Spring
 * Security y lo que entra en el proyecto con cualquier método elegido.
 */
@Component({
  imports: [MatButtonModule, MatProgressBarModule, DependencyRows],
  selector: 'app-base-admin',
  styleUrl: '../../shared/admin-layout.css',
  //styleUrl: './base-admin.css',
  templateUrl: './base-admin.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BaseAdmin {
  /** Cliente de la API de seguridad. */
  private readonly api = inject(SecurityApi);

  /** Dependencias base guardadas. */
  protected readonly base = rxResource({ stream: () => this.api.base() });

  /** Filas editables; se crean de nuevo cada vez que llega la base. */
  protected readonly rows = computed<FormArray<DependencyForm> | null>(() =>
    this.base.hasValue() ? baseRows(this.base.value()) : null,
  );

  /** Si hay un guardado en curso. */
  protected readonly saving = signal(false);

  /** Mensaje del último guardado fallido. */
  protected readonly saveError = signal<string | null>(null);

  /** Aviso del último guardado exitoso. */
  protected readonly notice = signal<string | null>(null);

  /** Mensaje si la base no se pudo cargar, o `null`. */
  protected readonly loadError = computed(() => {
    const error = this.base.error();
    return error ? problemMessage(error) : null;
  });

  /**
   * Valida y guarda las filas.
   * @param rows filas editadas
   */
  protected save(rows: FormArray<DependencyForm>): void {
    rows.markAllAsTouched();
    if (rows.invalid) {
      this.saveError.set('Revisa los campos marcados antes de guardar.');
      return;
    }
    this.saving.set(true);
    this.saveError.set(null);
    this.notice.set(null);
    this.api.updateBase({ dependencies: rows.getRawValue().map(toDependencyDefinition) }).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.notice.set(`Dependencias base guardadas (${saved.dependencies.length}).`);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.saveError.set(problemMessage(error));
      },
    });
  }
}