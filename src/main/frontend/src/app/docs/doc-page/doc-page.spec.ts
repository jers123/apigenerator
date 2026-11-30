import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { DocPage, markdownToHtml } from "./doc-page";

describe('DocPage', () => {
  let http: HttpTestingController;

  const MARKDOWN = [
    '# Tipos SQL y Java',
    '',
    '| SQL | Java |',
    '|---|---|',
    '| `varchar(n)` | String |',
    '',
    '<script>alert("x")</script>',
  ].join('\n');

  beforeEach(() => {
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

  it('convierte Markdown en HTML, con tablas', () => {
    const html = markdownToHtml(MARKDOWN);

    expect(html).toContain('<h1');
    expect(html).toContain('<table>');
    expect(html).toContain('<code>varchar(n)</code>');
  });

  it('baja el documento de public/docs y lo muestra con formato, sin scripts', async () => {
    const harness = await open('/docs/tipos-datos-sql-java');

    http.expectOne('/docs/tipos-datos-sql-java.md').flush(MARKDOWN);
    await settle(harness);

    const content = page(harness).querySelector('[data-testid="doc-content"]')!;
    expect(content.querySelector('h1')?.textContent).toBe('Tipos SQL y Java');
    expect(content.querySelector('td')?.textContent).toBe('varchar(n)');
    expect(content.querySelector('script')).toBeNull();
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
});