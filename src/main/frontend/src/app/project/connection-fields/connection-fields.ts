import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import { ReactiveFormsModule } from "@angular/forms";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatSelectModule } from "@angular/material/select";
import { applyEngine, ConnectionForm, jdbcUrlPreview } from "../project-form";
import { DatabaseEngine } from "../../database/database.models";
import { DriverSupport, missingDrivers, NO_DRIVER } from "../../database/driver-support";

/**
 * Campos de una conexión a base de datos, con la URL JDBC que resultará. En
 * el selector, cada motor indica si a su driver le falta algo para el
 * proyecto.
 */
@Component({
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  selector: 'app-connection-fields',
  styleUrl: './connection-fields.css',
  templateUrl: './connection-fields.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionFields {
  /** Conexión a editar; debe estar habilitada. */
  readonly connection = input.required<ConnectionForm>();

  /** Motores que se pueden elegir. */
  readonly engines = input.required<readonly DatabaseEngine[]>();

  /** Prefijo de los `data-testid`, para distinguir desarrollo de pruebas. */
  readonly testIdPrefix = input.required<string>();

  /** Si el proyecto es reactivo. */
  readonly reactive = input(false);

  /** Lo que permite el driver de cada motor, o `null` mientras carga. */
  readonly supports = input<ReadonlyMap<string, DriverSupport> | null>(null);

  /**
   * Motor elegido.
   * @returns el motor, o `undefined` si aún no hay uno
   */
  protected engine(): DatabaseEngine | undefined {
    return this.engines().find((engine) => engine.id === this.connection().controls.engineId.value);
  }

  /**
   * Lo que le falta al driver de un motor, para mostrarlo en el selector.
   * @param engine motor de la lista
   * @returns por ejemplo ` · sin R2DBC`, o vacío si sirve o aún no se sabe
   */
  protected missingLabel(engine: DatabaseEngine): string {
    const supports = this.supports();
    if (supports === null) {
      return '';
    }
    const missing = missingDrivers(supports.get(engine.id) ?? NO_DRIVER, this.reactive());
    return missing.length === 0 ? '' : ` · sin ${missing.join(' ni ')}`;
  }

  /**
   * Cambia de motor y copia sus valores por defecto.
   * @param id id del motor elegido
   */
  protected chooseEngine(id: string): void {
    const engine = this.engines().find((candidate) => candidate.id === id);
    if (engine) {
      applyEngine(this.connection(), engine);
    }
  }

  /**
   * URL JDBC con los valores escritos.
   * @returns la URL, o `null` si no hay motor
   */
  protected preview(): string | null {
    return jdbcUrlPreview(this.connection(), this.engine());
  }
}