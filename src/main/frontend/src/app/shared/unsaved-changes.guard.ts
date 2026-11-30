import { CanDeactivateFn } from "@angular/router";

/** Pantalla que puede pedir confirmación antes de salir. */
export interface LeaveConfirmation {
  /**
   * Indica si se puede salir; puede preguntar al usuario.
   * @param nextUrl URL a la que se va
   * @returns `true` si se puede salir
   */
  canLeave(nextUrl: string): boolean;
}

/**
 * Pregunta antes de salir de una pantalla con cambios sin guardar.
 * @param component pantalla actual
 * @param _route ruta actual (no se usa)
 * @param _state estado actual (no se usa)
 * @param nextState estado al que se va
 * @returns lo que responde la pantalla
 */
export const unsavedChangesGuard: CanDeactivateFn<LeaveConfirmation> = (component, _route, _state, nextState) =>
  component.canLeave(nextState.url);