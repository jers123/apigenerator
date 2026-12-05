import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import { toObservable, toSignal } from "@angular/core/rxjs-interop";
import { ReactiveFormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { MatCheckboxModule } from "@angular/material/checkbox";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatSelectModule } from "@angular/material/select";
import { map, startWith, switchMap } from "rxjs";
import { addCustomHandler, addErrorField, ErrorFieldForm, ErrorHandlerForm, ErrorResponseForm, missingBuiltInFields, moveErrorField, removeErrorField, removeErrorHandler, writesErrorField } from "../../model/model-form";
import { DEFAULT_ERROR_RESPONSE, ERROR_FIELD_KINDS, ERROR_FORMATS, ERROR_HANDLER_KINDS, ERROR_RESPONSE_ELEMENT_ID, ErrorExample, ErrorFieldKind, ErrorFieldKindOption, ErrorFormat, ErrorFormatOption, ErrorHandlerKindOption, ModelIssue, PROBLEM_DETAIL_COVERED, PROBLEM_DETAIL_MEMBERS, SCALAR_TYPES, ScalarTypeOption } from "../../model/model.models";

/**
 * Editor del DTO de error de la API generada: el formato del cuerpo (DTO
 * propio o ProblemDetail), el nombre de la clase, sus campos en orden, los
 * casos del `@RestControllerAdvice` y una vista previa de las respuestas que
 * calcula el servidor. Con ProblemDetail no hay clase y los campos que cubre
 * un miembro estándar muestran ese miembro en lugar de su nombre y su tipo.
 */
@Component({
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  selector: 'app-error-response-editor',
  styleUrl: './error-response-editor.css',
  templateUrl: './error-response-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorResponseEditor {
  /** DTO de error que se edita. */
  readonly errors = input.required<ErrorResponseForm>();

  /** Problemas del modelo; el editor muestra los del DTO, sus campos y sus casos. */
  readonly issues = input<readonly ModelIssue[]>([]);

  /** Ejemplos de respuestas de error calculados por el servidor. */
  readonly examples = input<readonly ErrorExample[]>([]);

  /** Formatos del cuerpo que se ofrecen. */
  protected readonly formats = ERROR_FORMATS;

  /** Miembros estándar de ProblemDetail, separados por coma. */
  protected readonly problemDetailMembers = PROBLEM_DETAIL_MEMBERS.join(', ');

  /** Valor del DTO; se actualiza con cada cambio. */
  private readonly state = toSignal(
    toObservable(this.errors).pipe(
      switchMap((errors) => errors.valueChanges.pipe(startWith(null), map(() => errors.getRawValue()))),
    ),
  );

  /** Formato elegido. */
  protected readonly format = computed<ErrorFormat>(() => {
    this.state();
    return this.errors().controls.format.value;
  });

  /** Opción del formato elegido, con su explicación. */
  protected readonly formatOption = computed<ErrorFormatOption | undefined>(() =>
    ERROR_FORMATS.find((option) => option.value === this.format()),
  );

  /** Si el cuerpo es ProblemDetail. */
  protected readonly problemDetail = computed<boolean>(() => this.format() === 'PROBLEM_DETAIL');

  /** Filas de los campos, en orden. */
  protected readonly fieldRows = computed<readonly ErrorFieldForm[]>(() => {
    this.state();
    return [...this.errors().controls.fields.controls];
  });

  /** Filas de los casos, en orden. */
  protected readonly handlerRows = computed<readonly ErrorHandlerForm[]>(() => {
    this.state();
    return [...this.errors().controls.handlers.controls];
  });

  /** Campos de fábrica que se borraron y se pueden volver a agregar. */
  protected readonly missingFields = computed<readonly ErrorFieldKindOption[]>(() => {
    this.state();
    const missing = missingBuiltInFields(this.errors());
    return ERROR_FIELD_KINDS.filter((kind) => missing.includes(kind.value));
  });

  /** Si el DTO tiene el campo de detalles de validación. */
  protected readonly hasDetails = computed<boolean>(() => {
    this.state();
    return this.errors().controls.fields.controls.some((field) => field.controls.kind.value === 'DETAILS');
  });

  /** Problemas del DTO en general. */
  protected readonly generalIssues = computed<readonly ModelIssue[]>(() =>
    this.issues().filter((issue) => issue.elementId === ERROR_RESPONSE_ELEMENT_ID),
  );

  /** Problemas por id interno de campo o caso. */
  private readonly issuesById = computed<ReadonlyMap<string, readonly ModelIssue[]>>(() => {
    const grouped = new Map<string, ModelIssue[]>();
    for (const issue of this.issues()) {
      if (issue.elementId !== null) {
        grouped.set(issue.elementId, [...(grouped.get(issue.elementId) ?? []), issue]);
      }
    }
    return grouped;
  });

  /**
   * Agrega un campo al final.
   * @param kind clase de campo de fábrica; sin ella, uno propio
   */
  protected addField(kind: ErrorFieldKind = 'CUSTOM'): void {
    addErrorField(this.errors(), kind);
  }

  /**
   * Borra un campo.
   * @param index posición del campo
   */
  protected removeField(index: number): void {
    removeErrorField(this.errors(), index);
  }

  /**
   * Sube o baja un campo una posición.
   * @param index posición del campo
   * @param step `-1` para subirlo, `1` para bajarlo
   */
  protected moveField(index: number, step: -1 | 1): void {
    moveErrorField(this.errors(), index, step);
  }

  /** Agrega una excepción propia al final. */
  protected addHandler(): void {
    addCustomHandler(this.errors());
  }

  /**
   * Borra una excepción propia.
   * @param index posición del caso
   */
  protected removeHandler(index: number): void {
    removeErrorHandler(this.errors(), index);
  }

  /**
   * Activa o apaga un caso.
   * @param handler fila del caso
   * @param checked nuevo estado
   */
  protected setEnabled(handler: ErrorHandlerForm, checked: boolean): void {
    handler.controls.enabled.setValue(checked);
  }

  /**
   * Opción de la clase de un campo.
   * @param field fila del campo
   * @returns la opción, o `undefined` si la clase no se conoce
   */
  protected fieldKindOf(field: ErrorFieldForm): ErrorFieldKindOption | undefined {
    return ERROR_FIELD_KINDS.find((option) => option.value === field.controls.kind.value);
  }

  /**
   * Opción de un caso.
   * @param handler fila del caso
   * @returns la opción, o `undefined` si el caso no se conoce
   */
  protected handlerKindOf(handler: ErrorHandlerForm): ErrorHandlerKindOption | undefined {
    return ERROR_HANDLER_KINDS.find((option) => option.value === handler.controls.kind.value);
  }

  /**
   * Miembro estándar que cubre un campo en el formato elegido.
   * @param field fila del campo
   * @returns por ejemplo `status`, o `null` si el campo se escribe con su propio nombre
   */
  protected coveredBy(field: ErrorFieldForm): string | null {
    const kind = field.controls.kind.value;
    return writesErrorField(this.format(), kind) ? null : (PROBLEM_DETAIL_COVERED[kind] ?? null);
  }

  /**
   * Tipos que admite un campo.
   * @param field fila del campo
   * @returns opciones de tipo, en el orden del backend
   */
  protected typesOf(field: ErrorFieldForm): readonly ScalarTypeOption[] {
    const allowed = this.fieldKindOf(field)?.allowedTypes ?? [];
    return SCALAR_TYPES.filter((type) => allowed.includes(type.value));
  }

  /**
   * Indica si un caso es una excepción propia.
   * @param handler fila del caso
   * @returns `true` si lo es
   */
  protected isCustom(handler: ErrorHandlerForm): boolean {
    return handler.controls.kind.value === 'CUSTOM';
  }

  /**
   * Indica si un caso se puede apagar.
   * @param handler fila del caso
   * @returns `false` en validación y error inesperado
   */
  protected isOptional(handler: ErrorHandlerForm): boolean {
    return this.handlerKindOf(handler)?.optional ?? true;
  }

  /**
   * Marcadores que admite el mensaje de un caso.
   * @param handler fila del caso
   * @returns por ejemplo `Marcadores: {entidad}, {id}`, o vacío si no admite
   */
  protected placeholdersOf(handler: ErrorHandlerForm): string {
    const placeholders = this.handlerKindOf(handler)?.placeholders ?? [];
    return placeholders.length === 0 ? '' : `Marcadores: ${placeholders.map((name) => `{${name}}`).join(', ')}`;
  }

  /**
   * Describe el contenido del campo de detalles con los nombres actuales.
   * @returns por ejemplo `Lista de objetos { field, message }`
   */
  protected detailsHint(): string {
    const e = this.errors().controls;
    const field = e.detailFieldName.value.trim() || DEFAULT_ERROR_RESPONSE.detailFieldName;
    const message = e.detailMessageName.value.trim() || DEFAULT_ERROR_RESPONSE.detailMessageName;
    return `Lista de objetos { ${field}, ${message} }`;
  }

  /**
   * Cuerpo de un ejemplo en JSON con sangría.
   * @param body cuerpo del ejemplo
   * @returns el JSON con dos espacios de sangría
   */
  protected json(body: unknown): string {
    return JSON.stringify(body, null, 2);
  }

  /**
   * Problemas de un campo o caso.
   * @param id id interno del campo o caso
   * @returns sus problemas, en orden
   */
  protected issuesOf(id: string): readonly ModelIssue[] {
    return this.issuesById().get(id) ?? [];
  }

  /**
   * Indica si un campo o caso tiene errores.
   * @param id id interno del campo o caso
   * @returns `true` si alguno de sus problemas es error
   */
  protected hasErrors(id: string): boolean {
    return this.issuesOf(id).some((issue) => issue.severity === 'ERROR');
  }
}