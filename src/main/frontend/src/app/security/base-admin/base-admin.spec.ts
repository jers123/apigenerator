import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { BaseAdmin } from "./base-admin";
import { DependencyDefinition } from "../../catalog/catalog.models";

describe('BaseAdmin', () => {
  let http: HttpTestingController;

  const library = (name: string, artifactId: string): DependencyDefinition => ({
    name, groupId: 'org.springframework.boot', artifactId, version: null, kind: 'LIBRARY',
    mavenScope: 'COMPILE', gradleScope: 'IMPLEMENTATION', includedByDefault: true, reactive: false,
  });
  const base = {
    dependencies: [
      library('Spring Security', 'spring-boot-starter-security'),
      library('Spring Security Test', 'spring-boot-starter-security-test'),
    ],
  };
  const url = '/api/v1/security/base';

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function settle(times = 3): Promise<void> {
    for (let i = 0; i < times; i++) {
      await new Promise((resolve) => setTimeout(resolve));
      TestBed.tick();
    }
    for (const call of http.match('/api/v1/versions')) {
      call.flush({ artifacts: [] });
    }
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const click = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<HTMLElement>(`[data-testid="${testId}"]`)!.click();

  async function render() {
    const fixture = TestBed.createComponent(BaseAdmin);
    TestBed.tick();
    http.expectOne(url).flush(base);
    await settle();
    return fixture;
  }

  it('muestra una fila por dependencia base y explica cuándo entran', async () => {
    const fixture = await render();

    expect(page(fixture).querySelectorAll('[data-testid^="dependency-"]').length).toBe(2);
    expect(page(fixture).querySelector('[data-testid="base-hint"]')?.textContent)
      .toContain('algún método de seguridad');
  });

  it('guarda la base con PUT sin alterarla', async () => {
    const fixture = await render();

    click(fixture, 'save');
    await settle(1);

    const call = http.expectOne(url);
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual(base);
    call.flush(base);
    await settle();

    expect(page(fixture).querySelector('[data-testid="notice"]')?.textContent).toContain('guardadas (2)');
  });

  it('muestra el detalle cuando el servidor rechaza la base', async () => {
    const fixture = await render();

    click(fixture, 'save');
    await settle(1);
    http.expectOne(url).flush(
      { title: 'Datos inválidos', status: 400, detail: 'Dependencia base de seguridad repetida: x' },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle();

    expect(page(fixture).querySelector('[data-testid="save-error"]')?.textContent).toContain('repetida');
  });
});