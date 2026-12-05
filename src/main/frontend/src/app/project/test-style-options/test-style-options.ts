import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import { toObservable, toSignal } from "@angular/core/rxjs-interop";
import { MatCheckboxModule } from "@angular/material/checkbox";
import { startWith, switchMap } from "rxjs";
import { TestStyleForm } from "../project-form";
import { TEST_FEATURES, TestFeature, TestFeatureOption } from "../project.models";
import { TEST_AUTOMATIC_URL, TEST_DOC_URL, TEST_GENERATOR_URL, testFeatureDocUrl } from "../test-docs";
import { sortTestFeatures, testFeatureProblem, TestStyleContext } from "../test-style";

/** Fila de una opción en la lista. */
interface TestFeatureRow {
  /** Opción. */
  readonly option: TestFeatureOption;
  /** Si se ve marcada: elegida y aplicable. */
  readonly checked: boolean;
  /** Por qué no se puede elegir, o `null` si se puede. */
  readonly problem: string | null;
  /** Documentación de la opción, o `null`. */
  readonly docUrl: string | null;
}

/**
 * Bloque «Estilo de las pruebas» del paso "Opciones": qué anotaciones y
 * herramientas opcionales usan las pruebas generadas, con enlaces a la guía
 * de pruebas.
 *
 * Lo que no aplica al proyecto se ve desmarcado y bloqueado, con su motivo,
 * pero se conserva en el formulario: cuando vuelve a aplicar, reaparece
 * marcado. El plan solo envía lo que aplica.
 */
@Component({
  imports: [MatCheckboxModule],
  selector: 'app-test-style-options',
  styleUrl: './test-style-options.css',
  templateUrl: './test-style-options.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TestStyleOptions {
  /** Estilo que se edita. */
  readonly form = input.required<TestStyleForm>();

  /** Lo que tiene el proyecto: pruebas, modelo, base de desarrollo y versión de Spring Boot. */
  readonly context = input.required<TestStyleContext>();

  /** Guía completa de pruebas. */
  protected readonly docUrl = TEST_DOC_URL;

  /** Qué usa el generador en las pruebas. */
  protected readonly generatorUrl = TEST_GENERATOR_URL;

  /** Lo que el generador decide solo. */
  protected readonly automaticUrl = TEST_AUTOMATIC_URL;

  /** Se actualiza con cada cambio de las opciones elegidas. */
  private readonly state = toSignal(
    toObservable(this.form).pipe(switchMap((form) => form.controls.features.valueChanges.pipe(startWith(null)))),
  );

  /** Una fila por opción, en el orden del backend. */
  protected readonly rows = computed<readonly TestFeatureRow[]>(() => {
    this.state();
    const context = this.context();
    const chosen = this.form().controls.features.value;
    return TEST_FEATURES.map((option) => {
      const problem = testFeatureProblem(option.value, context);
      return {
        option,
        checked: problem === null && chosen.includes(option.value),
        problem,
        docUrl: testFeatureDocUrl(option.value),
      };
    });
  });

  /**
   * Marca o desmarca una opción, en el orden del backend.
   * @param feature opción
   * @param checked nuevo estado
   */
  protected toggle(feature: TestFeature, checked: boolean): void {
    const control = this.form().controls.features;
    const next = checked
      ? [...control.value, feature]
      : control.value.filter((chosen) => chosen !== feature);
    control.setValue(sortTestFeatures(next));
  }
}