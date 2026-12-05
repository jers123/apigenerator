import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import { toObservable, toSignal } from "@angular/core/rxjs-interop";
import { MatButtonToggleModule } from "@angular/material/button-toggle";
import { MatCheckboxModule } from "@angular/material/checkbox";
import { map, startWith, switchMap } from "rxjs";
import { EntityApiForm } from "../../model/model-form";
import { API_OPERATIONS, ApiOperation, ApiRoute, LISTING_MODES, ListingMode } from "../../model/model.models";

/** Atributo de la entidad o de sus superclases que podría tener búsqueda propia. */
export interface LookupCandidate {
  /** Id interno. */
  readonly id: string;
  /** Nombre escrito. */
  readonly name: string;
  /** Si es único. */
  readonly unique: boolean;
  /** Si es de solo escritura; no sale en las respuestas. */
  readonly writeOnly: boolean;
}

/** Búsqueda que se ofrece en la lista. */
interface LookupOption {
  /** Id interno del atributo. */
  readonly id: string;
  /** Nombre visible. */
  readonly label: string;
  /** Si el atributo todavía admite búsqueda; si no, solo se ofrece para quitarla. */
  readonly available: boolean;
}

/**
 * Pestaña «API» de una entidad: operaciones, forma del listado, búsquedas
 * por atributo único y vista previa de las rutas que calcula el servidor.
 */
@Component({
  imports: [MatButtonToggleModule, MatCheckboxModule],
  selector: 'app-entity-api-editor',
  styleUrl: './entity-api-editor.css',
  templateUrl: './entity-api-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntityApiEditor {
  /** API de la entidad que se edita. */
  readonly api = input.required<EntityApiForm>();

  /** Atributos propios y heredados de la entidad. */
  readonly candidates = input<readonly LookupCandidate[]>([]);

  /** Rutas que calculó el servidor. */
  readonly routes = input<readonly ApiRoute[]>([]);

  /** Operaciones, en el orden del backend. */
  protected readonly operations = API_OPERATIONS;

  /** Formas del listado. */
  protected readonly listingModes = LISTING_MODES;

  /** Valor de la API; se actualiza con cada cambio. */
  private readonly state = toSignal(
    toObservable(this.api).pipe(
      switchMap((api) => api.valueChanges.pipe(startWith(null), map(() => api.getRawValue()))),
    ),
  );

  /** Valor actual de la API. */
  protected readonly value = computed(() => this.state() ?? this.api().getRawValue());

  /** Si «Listar» está activado. */
  protected readonly lists = computed(() => this.value().operations.includes('LIST'));

  /**
   * Búsquedas que se ofrecen: los atributos únicos que salen en las
   * respuestas y, al final, las ya elegidas que dejaron de cumplirlo.
   */
  protected readonly lookupOptions = computed<readonly LookupOption[]>(() => {
    const selected = this.value().lookupAttributeIds;
    const usable: LookupOption[] = this.candidates()
      .filter((candidate) => candidate.unique && !candidate.writeOnly)
      .map((candidate) => ({ id: candidate.id, label: candidate.name.trim() || '(sin nombre)', available: true }));
    const stale: LookupOption[] = selected
      .filter((id) => !usable.some((option) => option.id === id))
      .map((id) => ({
        id,
        label: this.candidates().find((candidate) => candidate.id === id)?.name.trim() || '(atributo borrado)',
        available: false,
      }));
    return [...usable, ...stale];
  });

  /**
   * Indica si una operación está activada.
   * @param operation operación
   * @returns `true` si está en la API
   */
  protected isOn(operation: ApiOperation): boolean {
    return this.value().operations.includes(operation);
  }

  /**
   * Activa o apaga una operación.
   * @param operation operación
   * @param on si queda activada
   */
  protected toggleOperation(operation: ApiOperation, on: boolean): void {
    const operations = this.api().controls.operations;
    const others = operations.value.filter((candidate) => candidate !== operation);
    operations.setValue(on ? [...others, operation] : others);
  }

  /**
   * Cambia la forma del listado.
   * @param listing forma elegida
   */
  protected chooseListing(listing: ListingMode): void {
    this.api().controls.listing.setValue(listing);
  }

  /**
   * Indica si un atributo tiene búsqueda propia.
   * @param id id interno del atributo
   * @returns `true` si está en las búsquedas
   */
  protected looksUp(id: string): boolean {
    return this.value().lookupAttributeIds.includes(id);
  }

  /**
   * Agrega o quita la búsqueda de un atributo.
   * @param id id interno del atributo
   * @param on si queda con búsqueda
   */
  protected toggleLookup(id: string, on: boolean): void {
    const lookups = this.api().controls.lookupAttributeIds;
    const others = lookups.value.filter((candidate) => candidate !== id);
    lookups.setValue(on ? [...others, id] : others);
  }
}