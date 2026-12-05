import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { startWith, switchMap } from 'rxjs';
import { DependencyCategory } from '../catalog.models';
import { DependencyRows } from '../dependency-rows/dependency-rows';
import { CATEGORY_LABELS, GroupForm, missingTestScope } from './group-form';

/**
 * Editor de un grupo de dependencias y de sus artefactos.
 *
 * No guarda nada: edita el formulario que recibe, y quien lo usa decide
 * cuándo enviarlo. Sirve para los grupos independientes y para el grupo de
 * driver de un motor de base de datos. En un grupo de Gradle, los plugins
 * deben llevar su id de Gradle; en uno de Testing, las librerías deben tener
 * ámbito de prueba, y el aviso nombra las que no lo tienen.
 */
@Component({
  imports: [ReactiveFormsModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatSelectModule, DependencyRows],
  selector: 'app-group-editor',
  styleUrl: './group-editor.css',
  templateUrl: './group-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupEditor {
  /** Formulario a editar; se crea con `groupForm`. */
  readonly form = input.required<GroupForm>();

  /** Categorías permitidas; si es una sola, se muestra fija. */
  readonly categories = input.required<readonly DependencyCategory[]>();

  /** Si el id no se puede cambiar, como al editar un grupo existente. */
  readonly idLocked = input(false);

  /** Nombre legible de cada categoría. */
  protected readonly categoryLabels = CATEGORY_LABELS;

  /** Categoría elegida en el formulario; `null` hasta recibirlo. */
  private readonly category = toSignal<DependencyCategory | null>(
    toObservable(this.form).pipe(
      switchMap((form) => form.controls.category.valueChanges.pipe(startWith(form.controls.category.value))),
    ),
    { initialValue: null },
  );

  /** Se actualiza con cada cambio del formulario. */
  private readonly formChanges = toSignal(
    toObservable(this.form).pipe(switchMap((form) => form.valueChanges.pipe(startWith(null)))),
  );

  /** Si los plugins del grupo deben llevar id de Gradle: solo en los grupos de Gradle. */
  protected readonly pluginIdRequired = computed(() => this.category() === 'GRADLE');

  /**
   * En un grupo de Testing, las librerías sin ámbito de prueba: su nombre o,
   * si aún no tiene, su número de fila.
   */
  protected readonly testScopeRows = computed<readonly string[]>(() => {
    this.formChanges();
    if (this.category() !== 'TEST') {
      return [];
    }
    return this.form().controls.dependencies.controls.flatMap((row, i) =>
      missingTestScope(row) ? [row.controls.name.value.trim() || `fila ${i + 1}`] : [],
    );
  });
}