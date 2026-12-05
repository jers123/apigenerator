import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { DocEntry } from "../docs.models";
import { DocList } from "./doc-list";

describe('DocList', () => {
  let http: HttpTestingController;

  const DOCS: DocEntry[] = [
    { name: '01-arquitecturas-de-software', title: 'Arquitecturas de software', summary: 'Estilos y cómo elegir.',
      category: 'Arquitectura y patrones' },
    { name: 'rest-y-soap', title: 'REST y SOAP en Spring Boot 4', summary: 'Las dos formas de exponer las APIs.',
      category: 'Spring Boot' },
    { name: 'notas', title: 'Notas sueltas', summary: null, category: null },
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function settle(fixture: ComponentFixture<DocList>): Promise<void> {
    await fixture.whenStable();
    TestBed.tick();
  }

  async function open(response: DocEntry[] | null): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(DocList);
    TestBed.tick();
    const request = http.expectOne('/docs/index.json');
    if (response === null) {
      request.flush('', { status: 404, statusText: 'Not Found' });
    } else {
      request.flush(response);
    }
    await settle(fixture);
    return fixture.nativeElement as HTMLElement;
  }

  const byTestId = (element: HTMLElement, testId: string) => element.querySelector(`[data-testid="${testId}"]`);

  it('lista cada documento con su título, su resumen y el enlace al visor', async () => {
    const element = await open(DOCS);
    const link = byTestId(element, 'doc-rest-y-soap');

    expect(link?.getAttribute('href')).toBe('/docs/rest-y-soap');
    expect(link?.textContent).toContain('REST y SOAP en Spring Boot 4');
    expect(link?.textContent).toContain('Las dos formas de exponer las APIs.');
    expect(byTestId(element, 'doc-count')?.textContent).toContain('3 de 3');
  });

  it('agrupa por categoría, con «Otros» al final', async () => {
    const element = await open(DOCS);

    expect([...element.querySelectorAll('.category')].map((heading) => heading.textContent?.trim()))
      .toEqual(['Arquitectura y patrones', 'Spring Boot', 'Otros']);
  });

  it('con una sola categoría no muestra su título', async () => {
    const element = await open([DOCS[2]]);

    expect(element.querySelector('.category')).toBeNull();
    expect(byTestId(element, 'doc-notas')).not.toBeNull();
  });

  it('filtra con el buscador sin importar tildes y avisa si nada coincide', async () => {
    const element = await open(DOCS);
    const input = byTestId(element, 'doc-search') as HTMLInputElement;

    input.value = 'arquitectura elegir';
    input.dispatchEvent(new Event('input'));
    TestBed.tick();

    expect(byTestId(element, 'doc-01-arquitecturas-de-software')).not.toBeNull();
    expect(byTestId(element, 'doc-rest-y-soap')).toBeNull();
    expect(byTestId(element, 'doc-count')?.textContent).toContain('1 de 3');

    input.value = 'graphql';
    input.dispatchEvent(new Event('input'));
    TestBed.tick();

    expect(byTestId(element, 'doc-list-no-match')?.textContent).toContain('graphql');
  });

  it('avisa si no hay documentos', async () => {
    const element = await open([]);

    expect(byTestId(element, 'doc-list-empty')).not.toBeNull();
  });

  it('si el índice no existe, explica cómo generarlo', async () => {
    const element = await open(null);

    expect(byTestId(element, 'doc-list-error')?.textContent).toContain('npm run docs:index');
  });
});