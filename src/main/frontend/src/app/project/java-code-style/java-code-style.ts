import { ChangeDetectionStrategy, Component, computed, effect, input, signal, untracked } from "@angular/core";
import { toObservable, toSignal } from "@angular/core/rxjs-interop";
import { ReactiveFormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { MatButtonToggleModule } from "@angular/material/button-toggle";
import { MatCheckboxModule } from "@angular/material/checkbox";
import { map, startWith, switchMap } from "rxjs";
import { CodeStyleContext, featureOption, featureProblem, sortFeatures } from "../code-style";
import { DATA_CLASSES_DOC_URL, JAVA_COMPARISON_URL, JAVA_GENERATOR_URL, javaFeatureDocUrl, javaVersionDocUrl } from "../java-docs";
import { CodeStyleForm } from "../project-form";
import { DATA_CLASS_STYLES, JAVA_FEATURES, JavaFeature, JavaFeatureOption } from "../project.models";

/** Fila de una característica en la lista. */
interface FeatureRow {
  /** Característica. */
  readonly option: JavaFeatureOption;
  /** Si está marcada. */
  readonly checked: boolean;
  /** Por qué no se puede elegir, o `null` si se puede. */
  readonly problem: string | null;
  /** Documentación de la característica, o `null`. */
  readonly docUrl: string | null;
}

/**
 * Bloque «Estilo del código Java» del paso "Proyecto": cómo se escriben las
 * clases de datos y qué características de Java usa el código generado,
 * con enlaces a la documentación de la versión elegida.
 *
 * Cuando cambia la versión, la pila, el contenedor o el Javadoc, desmarca
 * lo que ya no sirve y lo avisa; eso queda bloqueado, con su motivo, hasta
 * que vuelva a servir.
 */
@Component({
  imports: [ReactiveFormsModule, MatButtonModule, MatButtonToggleModule, MatCheckboxModule],
  selector: 'app-java-code-style',
  styleUrl: './java-code-style.css',
  templateUrl: './java-code-style.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JavaCodeStyle {
  /** Estilo que se edita. */
  readonly form = input.required<CodeStyleForm>();

  /** Versión, pila, contenedores y Javadoc del proyecto. */
  readonly context = input.required<CodeStyleContext>();

  /** Formas de escribir las clases de datos. */
  protected readonly dataClassStyles = DATA_CLASS_STYLES;

  /** Tabla comparativa de las versiones. */
  protected readonly comparisonUrl = JAVA_COMPARISON_URL;

  /** Qué usa el generador según la versión. */
  protected readonly generatorUrl = JAVA_GENERATOR_URL;

  /** Documentación de las clases de datos. */
  protected readonly dataClassesDocUrl = DATA_CLASSES_DOC_URL;

  /** Aviso de lo que se desmarcó solo, o `null`. */
  protected readonly notice = signal<string | null>(null);

  /** Valor del estilo; se actualiza con cada cambio. */
  private readonly state = toSignal(
    toObservable(this.form).pipe(
      switchMap((form) => form.valueChanges.pipe(startWith(null), map(() => form.getRawValue()))),
    ),
  );

  /** Documentación de la versión elegida. */
  protected readonly versionDocUrl = computed(() => javaVersionDocUrl(this.context().javaVersion));

  /** Explicación de la forma elegida para las clases de datos. */
  protected readonly dataClassesDescription = computed(() => {
    this.state();
    const chosen = this.form().controls.dataClasses.value;
    return DATA_CLASS_STYLES.find((style) => style.value === chosen)?.description ?? '';
  });

  /** Una fila por característica, en el orden del backend. */
  protected readonly rows = computed<readonly FeatureRow[]>(() => {
    this.state();
    const context = this.context();
    const chosen = this.form().controls.features.value;
    return JAVA_FEATURES.map((option) => ({
      option,
      checked: chosen.includes(option.value),
      problem: featureProblem(option.value, context),
      docUrl: javaFeatureDocUrl(option.value),
    }));
  });

  /** Desmarca lo que deja de servir cada vez que cambia el proyecto. */
  constructor() {
    effect(() => {
      const context = this.context();
      const form = this.form();
      untracked(() => this.uncheckUnfit(form, context));
    });
  }

  /**
   * Marca o desmarca una característica, en el orden del backend.
   * @param feature característica
   * @param checked nuevo estado
   */
  protected toggle(feature: JavaFeature, checked: boolean): void {
    const control = this.form().controls.features;
    const next = checked
      ? [...control.value, feature]
      : control.value.filter((chosen) => chosen !== feature);
    control.setValue(sortFeatures(next));
  }

  /** Cierra el aviso de lo desmarcado. */
  protected dismissNotice(): void {
    this.notice.set(null);
  }

  /**
   * Quita las características que no sirven para el proyecto y avisa cuáles.
   * @param form estilo que se edita
   * @param context versión, pila, contenedores y Javadoc del proyecto
   */
  private uncheckUnfit(form: CodeStyleForm, context: CodeStyleContext): void {
    const control = form.controls.features;
    const unfit = control.value.filter((feature) => featureProblem(feature, context) !== null);
    if (unfit.length === 0) {
      return;
    }
    control.setValue(sortFeatures(control.value.filter((feature) => !unfit.includes(feature))));
    const labels = sortFeatures(unfit).map((feature) => featureOption(feature).label).join(', ');
    this.notice.set(unfit.length === 1
      ? `Se desmarcó porque ya no aplica: ${labels}.`
      : `Se desmarcaron porque ya no aplican: ${labels}.`);
  }
}