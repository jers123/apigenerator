import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import { toObservable, toSignal } from "@angular/core/rxjs-interop";
import { ReactiveFormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { MatCheckboxModule } from "@angular/material/checkbox";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatRadioModule } from "@angular/material/radio";
import { MatSelectModule } from "@angular/material/select";
import { map, startWith, switchMap } from "rxjs";
import { addSqlType, applyJavaType, columnTypeExample, javaTypesWithoutRows, removeSqlType, SCALAR_TYPES_ALPHABETICAL, setDefaultSqlType, sortSqlTypes, SqlTypeRowForm, SqlTypesForm } from "../engine-admin/engine-form";

/**
 * Tabla editable de los tipos SQL de un motor: cada fila une un tipo SQL con
 * un tipo Java, y cada tipo Java tiene un predeterminado. Las filas se
 * muestran en orden alfabético, como en el archivo; una fila se reacomoda al
 * salir de su tipo SQL.
 */
@Component({
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatRadioModule, MatSelectModule],
  selector: 'app-sql-type-table',
  styleUrl: './sql-type-table.css',
  templateUrl: './sql-type-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SqlTypeTable {
  /** Filas que se editan. */
  readonly rows = input.required<SqlTypesForm>();

  /** Tipos Java que se ofrecen, en orden alfabético. */
  protected readonly types = SCALAR_TYPES_ALPHABETICAL;

  /** Valor de la tabla; se actualiza con cada cambio. */
  private readonly state = toSignal(
    toObservable(this.rows).pipe(
      switchMap((rows) => rows.valueChanges.pipe(startWith(null), map(() => rows.getRawValue()))),
    ),
  );

  /** Filas, en orden. */
  protected readonly list = computed<readonly SqlTypeRowForm[]>(() => {
    this.state();
    return [...this.rows().controls];
  });

  /** Tipos Java sin filas, separados por comas. */
  protected readonly missing = computed(() => {
    this.state();
    return javaTypesWithoutRows(this.rows()).map((type) => type.label).join(', ');
  });

  /** Error de la tabla completa, o `null`. */
  protected readonly tableError = computed<string | null>(() => {
    this.state();
    const errors = this.rows().errors;
    if (errors?.['duplicate']) {
      return `«${errors['duplicate']}» está repetido.`;
    }
    if (errors?.['missingDefault']) {
      return `${errors['missingDefault']} no tiene tipo SQL predeterminado: marca uno.`;
    }
    if (errors?.['multipleDefaults']) {
      return `${errors['multipleDefaults']} tiene más de un predeterminado: deja solo uno.`;
    }
    return null;
  });

  /** Agrega una fila vacía al final. */
  protected add(): void {
    addSqlType(this.rows());
  }

  /**
   * Borra una fila.
   * @param index posición de la fila
   */
  protected remove(index: number): void {
    removeSqlType(this.rows(), index);
  }

  /**
   * Marca una fila como la predeterminada de su tipo Java.
   * @param index posición de la fila
   */
  protected setDefault(index: number): void {
    setDefaultSqlType(this.rows(), index);
  }

  /**
   * Reacomoda la tabla después de cambiar el tipo Java de una fila.
   * @param index posición de la fila
   */
  protected changeJavaType(index: number): void {
    applyJavaType(this.rows(), index);
  }

  /** Al salir de un tipo SQL, deja la tabla en orden alfabético. */
  protected sort(): void {
    sortSqlTypes(this.rows());
  }

  /**
   * Nombre del grupo de botones de predeterminado de una fila.
   * @param row fila
   * @param index posición, para las filas sin tipo Java
   * @returns uno por tipo Java
   */
  protected radioName(row: SqlTypeRowForm, index: number): string {
    return `sql-default-${row.controls.javaType.value ?? `none-${index}`}`;
  }

  /**
   * Tipo SQL de ejemplo.
   * @param template plantilla escrita
   * @returns el tipo con la longitud y los dígitos por defecto
   */
  protected example(template: string): string {
    return columnTypeExample(template);
  }
}