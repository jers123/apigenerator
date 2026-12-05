import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { SecurityMechanismDefinition } from "../security.models";
import { MechanismAdmin } from "./mechanism-admin";

describe('MechanismAdmin', () => {
  let http: HttpTestingController;

  const httpBasic: SecurityMechanismDefinition = {
    id: 'http-basic', name: 'HTTP Basic', description: 'Usuario y contraseña', role: 'API_AUTHENTICATION',
    reactiveSupported: true, requiresIssuer: false, managesUsers: true, soapSupported: true, conflictsWith: [],
    dependencies: [],
  };
  const formLogin: SecurityMechanismDefinition = {
    ...httpBasic, id: 'form-login', name: 'Formulario', role: 'BROWSER_LOGIN', soapSupported: false,
    conflictsWith: ['http-basic'],
    dependencies: [{ name: 'Thymeleaf Extras', groupId: 'org.thymeleaf.extras', artifactId: 'thymeleaf-extras-springsecurity6',
      version: null, kind: 'LIBRARY', mavenScope: 'COMPILE', gradleScope: 'IMPLEMENTATION', includedByDefault: true, reactive: false }],
  };
  const url = '/api/v1/security/mechanisms';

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
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const click = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<HTMLElement>(`[data-testid="${testId}"]`)!.click();
  const checkbox = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<HTMLInputElement>(`[data-testid="${testId}"] input[type="checkbox"]`)!;

  function flushVersions(): void {
    for (const call of http.match('/api/v1/versions')) {
      call.flush({ artifacts: [] });
    }
  }

  function type(fixture: { nativeElement: unknown }, testId: string, value: string): void {
    const input = page(fixture).querySelector<HTMLInputElement>(`[data-testid="${testId}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function render() {
    const fixture = TestBed.createComponent(MechanismAdmin);
    TestBed.tick();
    http.expectOne(url).flush([httpBasic, formLogin]);
    await settle();
    return fixture;
  }

  async function open(fixture: { nativeElement: unknown }, id: string) {
    click(fixture, `edit-${id}`);
    await settle();
    flushVersions();
    await settle();
  }

  it('lista los métodos con su tipo', async () => {
    const fixture = await render();

    expect(page(fixture).querySelector('[data-testid="edit-form-login"]')?.textContent)
      .toContain('Inicio de sesión en navegador');
  });

  it('edita un método y lo guarda con PUT sin alterarlo; después recarga la lista', async () => {
    const fixture = await render();
    await open(fixture, 'form-login');

    expect(page(fixture).querySelector<HTMLInputElement>('[data-testid="mechanism-id"]')!.readOnly).toBe(true);
    click(fixture, 'save');
    await settle(1);

    const call = http.expectOne(`${url}/form-login`);
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual(formLogin);
    call.flush(formLogin);
    await settle();
    http.expectOne(url).flush([httpBasic, formLogin]);
    await settle();

    expect(page(fixture).querySelector('[data-testid="notice"]')?.textContent).toContain('guardado');
  });

  it('muestra si el método sirve para SOAP y guarda el cambio', async () => {
    const fixture = await render();
    await open(fixture, 'http-basic');

    expect(checkbox(fixture, 'mechanism-soap').checked).toBe(true);
    expect(page(fixture).querySelector('[data-testid="soap-hint"]')?.textContent).toContain('solo SOAP');

    checkbox(fixture, 'mechanism-soap').click();
    await settle(1);
    click(fixture, 'save');
    await settle(1);

    const call = http.expectOne(`${url}/http-basic`);
    expect(call.request.body.soapSupported).toBe(false);
    call.flush({ ...httpBasic, soapSupported: false });
    await settle();
    http.expectOne(url).flush([httpBasic, formLogin]);
    await settle();
  });

  it('un método sin dependencias propias se guarda y explica que le basta la base', async () => {
    const fixture = await render();
    await open(fixture, 'http-basic');

    expect(page(fixture).querySelector('[data-testid="no-dependencies"]')).not.toBeNull();
    expect(page(fixture).querySelector('[data-testid="own-dependencies-hint"]')?.textContent)
      .toContain('Dependencias base');

    click(fixture, 'save');
    await settle(1);
    const call = http.expectOne(`${url}/http-basic`);
    expect(call.request.body.dependencies).toEqual([]);
    call.flush(httpBasic);
    await settle();
    http.expectOne(url).flush([httpBasic, formLogin]);
    await settle();
  });

  it('crea un método nuevo sin dependencias propias', async () => {
    const fixture = await render();
    click(fixture, 'new-mechanism');
    await settle();
    type(fixture, 'mechanism-id', 'csrf');
    type(fixture, 'mechanism-name', 'CSRF');
    await settle();

    click(fixture, 'save');
    await settle(1);

    const call = http.expectOne(url);
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toMatchObject({ id: 'csrf', name: 'CSRF', soapSupported: true, dependencies: [] });
    call.flush({ ...httpBasic, id: 'csrf', name: 'CSRF' }, { status: 201, statusText: 'Created' });
    await settle();
    http.expectOne(url).flush([httpBasic, formLogin]);
    await settle();
  });

  it('el método no se ofrece como choque consigo mismo', async () => {
    const fixture = await render();
    await open(fixture, 'form-login');

    document.querySelector<HTMLElement>('[data-testid="mechanism-conflicts"] .mat-mdc-select-trigger')!.click();
    await settle();

    expect([...document.querySelectorAll('mat-option')].map((o) => o.textContent?.trim())).toEqual(['HTTP Basic']);
  });

  it('muestra el detalle cuando el servidor rechaza el cambio', async () => {
    const fixture = await render();
    await open(fixture, 'http-basic');

    click(fixture, 'save');
    await settle(1);
    http.expectOne(`${url}/http-basic`).flush(
      { title: 'Datos inválidos', status: 400, detail: "El método 'x' declara un choque con 'y', que no existe" },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle();

    expect(page(fixture).querySelector('[data-testid="save-error"]')?.textContent).toContain('declara un choque');
  });

  it('no envía un método nuevo incompleto', async () => {
    const fixture = await render();
    click(fixture, 'new-mechanism');
    await settle();

    click(fixture, 'save');
    await settle();

    http.expectNone(url);
    expect(page(fixture).querySelector('[data-testid="save-error"]')?.textContent).toContain('Revisa');
  });
});