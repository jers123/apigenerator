import { afterNextRender, Directive, effect, ElementRef, inject, Injector, input } from "@angular/core";

/** Elemento que quizá sepa desplazarse a la vista; jsdom, por ejemplo, no sabe. */
type Scrollable = Partial<Pick<HTMLElement, 'scrollIntoView'>>;

/**
 * Lleva un elemento a la vista con el menor desplazamiento posible: si ya se
 * ve, no mueve nada. En entornos sin `scrollIntoView` no hace nada.
 * @param element elemento a mostrar
 */
export function reveal(element: Scrollable): void {
  element.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
}

/**
 * Lleva el elemento a la vista cada vez que el valor recibido cambia a uno
 * verdadero, después de pintar la pantalla. Sirve para el título del detalle
 * al elegir otro elemento y para el elemento activo de una lista con scroll.
 * Como solo reacciona a cambios, no interfiere cuando el usuario desplaza
 * la página a mano.
 */
@Directive({ selector: '[appRevealOn]' })
export class RevealOn {
  /** Valor que dispara el desplazamiento al cambiar; los falsos no hacen nada. */
  readonly appRevealOn = input<unknown>();

  /** Elemento al que se aplica. */
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Inyector, para esperar a que se pinte la pantalla. */
  private readonly injector = inject(Injector);

  /** Reacciona a cada valor nuevo. */
  constructor() {
    effect(() => {
      if (this.appRevealOn()) {
        afterNextRender(() => reveal(this.host.nativeElement), { injector: this.injector });
      }
    });
  }
}