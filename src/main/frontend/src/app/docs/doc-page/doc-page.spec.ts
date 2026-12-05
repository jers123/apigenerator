import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { provideRouter, Router } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { DocPage, headingSlug, markdownToHtml, prepareDocument } from "./doc-page";

describe('DocPage', () => {
  let http: HttpTestingController;
  let scrolled: string[];

  const MARKDOWN = [
    '# Tipos SQL y Java',
    '',
    '| SQL | Java |',
    '|---|---|',
    '| `varchar(n)` | String |',
    '',
    '<script>alert("x")</script>',
  ].join('\n');

  /** Documento con índice, una sección y un enlace a otro documento. */
  const WITH_INDEX = [
    '# Arquitecturas',
    '',
    '1. [Segunda parte](#2-segunda-parte)',
    '',
    'Ver también [patrones](02-patrones-de-diseno.md).',
    '',
    '## 2. Segunda parte',
    '',
    'Texto.',
  ].join('\n');

  beforeEach(() => {
    scrolled = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this.id);
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'docs/:name', component: DocPage }]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function settle(harness: RouterTestingHarness): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
    harness.detectChanges();
  }

  async function open(url: string): Promise<RouterTestingHarness> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, DocPage);
    await settle(harness);
    return harness;
  }

  const page = (harness: RouterTestingHarness) => harness.routeNativeElement as HTMLElement;
  const content = (harness: RouterTestingHarness) => page(harness).querySelector<HTMLElement>('[data-testid="doc-content"]')!;

  it('convierte Markdown en HTML, con tablas', () => {
    const html = markdownToHtml(MARKDOWN);

    expect(html).toContain('<h1');
    expect(html).toContain('<table>');
    expect(html).toContain('<code>varchar(n)</code>');
  });

  it('forma las anclas de los títulos igual que GitHub', () => {
    expect(headingSlug('6.1 Hexagonal (Ports & Adapters) — Cockburn, 2005'))
      .toBe('61-hexagonal-ports--adapters--cockburn-2005');
    expect(headingSlug('1. Qué es arquitectura de software (y qué no)'))
      .toBe('1-qué-es-arquitectura-de-software-y-qué-no');
    expect(headingSlug('Combinación 1 — CRUD empresarial')).toBe('combinación-1--crud-empresarial');
  });

  it('numera los títulos repetidos y convierte los enlaces a otros documentos', () => {
    const root = document.createElement('div');
    root.innerHTML = [
      '<h2>Cuándo</h2><h3>Cuándo</h3>',
      '<a href="02-patrones-de-diseno.md#91-x">a</a>',
      '<a href="./03-combinaciones.md">b</a>',
      '<a href="https://spring.io">c</a>',
    ].join('');

    prepareDocument(root);
    prepareDocument(root);

    expect([...root.querySelectorAll('h2, h3')].map((h) => h.id)).toEqual(['cuándo', 'cuándo-1']);
    expect([...root.querySelectorAll('a')].map((a) => a.getAttribute('href')))
      .toEqual(['/docs/02-patrones-de-diseno#91-x', '/docs/03-combinaciones', 'https://spring.io']);
  });

  it('baja el documento de public/docs y lo muestra con formato, sin scripts', async () => {
    const harness = await open('/docs/tipos-datos-sql-java');

    http.expectOne('/docs/tipos-datos-sql-java.md').flush(MARKDOWN);
    await settle(harness);

    expect(content(harness).querySelector('h1')?.textContent).toBe('Tipos SQL y Java');
    expect(content(harness).querySelector('h1')?.id).toBe('tipos-sql-y-java');
    expect(content(harness).querySelector('td')?.textContent).toBe('varchar(n)');
    expect(content(harness).querySelector('script')).toBeNull();
  });

  it('un enlace del índice desplaza hasta su sección y la deja en la URL', async () => {
    const harness = await open('/docs/01-arquitecturas-de-software');
    http.expectOne('/docs/01-arquitecturas-de-software.md').flush(WITH_INDEX);
    await settle(harness);

    content(harness).querySelector<HTMLAnchorElement>('a[href="#2-segunda-parte"]')!.click();
    await settle(harness);

    expect(scrolled).toContain('2-segunda-parte');
    expect(TestBed.inject(Router).url).toBe('/docs/01-arquitecturas-de-software#2-segunda-parte');
  });

  it('con una sección en la URL abre el documento en ella', async () => {
    const harness = await open('/docs/01-arquitecturas-de-software#2-segunda-parte');
    http.expectOne('/docs/01-arquitecturas-de-software.md').flush(WITH_INDEX);
    await settle(harness);

    expect(scrolled).toEqual(['2-segunda-parte']);
  });

  it('un enlace a otro documento lo abre en el visor sin recargar', async () => {
    const harness = await open('/docs/01-arquitecturas-de-software');
    http.expectOne('/docs/01-arquitecturas-de-software.md').flush(WITH_INDEX);
    await settle(harness);

    const link = content(harness).querySelector<HTMLAnchorElement>('a[href="/docs/02-patrones-de-diseno"]')!;
    link.click();
    await settle(harness);

    expect(TestBed.inject(Router).url).toBe('/docs/02-patrones-de-diseno');
    http.expectOne('/docs/02-patrones-de-diseno.md').flush('# Patrones');
    await settle(harness);
    expect(content(harness).querySelector('h1')?.textContent).toBe('Patrones');
  });

  it('avisa si el documento no existe', async () => {
    const harness = await open('/docs/no-existe');

    http.expectOne('/docs/no-existe.md').flush('', { status: 404, statusText: 'Not Found' });
    await settle(harness);

    expect(page(harness).querySelector('[data-testid="doc-error"]')?.textContent).toContain('no-existe');
  });

  it('no pide nada con un nombre que no es de documento', async () => {
    const harness = await open('/docs/Mal.Nombre');

    http.expectNone((request) => request.url.startsWith('/docs/'));
    expect(page(harness).querySelector('[data-testid="doc-error"]')?.textContent).toContain('no es un nombre');
  });

  it('enlaza la lista de toda la documentación', async () => {
    const harness = await open('/docs/tipos-datos-sql-java');
    http.expectOne('/docs/tipos-datos-sql-java.md').flush(MARKDOWN);
    await settle(harness);

    expect(page(harness).querySelector('[data-testid="doc-back"]')?.getAttribute('href')).toBe('/docs');
  });
});