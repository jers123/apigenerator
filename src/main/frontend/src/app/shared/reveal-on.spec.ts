import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { reveal, RevealOn } from "./reveal-on";

@Component({
  imports: [RevealOn],
  template: `<p [appRevealOn]="key()" data-testid="target">texto</p>`,
})
class Host {
  readonly key = signal<unknown>(null);
}

describe('RevealOn', () => {
  const original = Element.prototype.scrollIntoView;
  const scroll = vi.fn();

  beforeEach(() => {
    scroll.mockClear();
    Element.prototype.scrollIntoView = scroll;
  });

  afterEach(() => {
    Element.prototype.scrollIntoView = original;
  });

  async function render() {
    const fixture = TestBed.createComponent(Host);
    TestBed.tick();
    await fixture.whenStable();
    return fixture;
  }

  it('no mueve nada mientras el valor es falso', async () => {
    await render();

    expect(scroll).not.toHaveBeenCalled();
  });

  it('al recibir un valor verdadero lleva el elemento a la vista con el menor desplazamiento', async () => {
    const fixture = await render();

    fixture.componentInstance.key.set('grupo-a');
    TestBed.tick();
    await fixture.whenStable();

    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' });
  });

  it('lo repite con cada valor nuevo, pero no si el valor no cambia', async () => {
    const fixture = await render();

    fixture.componentInstance.key.set('grupo-a');
    TestBed.tick();
    fixture.componentInstance.key.set('grupo-a');
    TestBed.tick();
    fixture.componentInstance.key.set('grupo-b');
    TestBed.tick();
    await fixture.whenStable();

    expect(scroll).toHaveBeenCalledTimes(2);
  });

  it('sin scrollIntoView, como en jsdom, no falla', () => {
    expect(() => reveal({})).not.toThrow();
  });
});