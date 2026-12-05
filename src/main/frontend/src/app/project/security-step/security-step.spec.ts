import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { DependencyDefinition } from "../../catalog/catalog.models";
import { IdentityProviderDefinition, SecurityMechanismDefinition, SecurityRole } from "../../security/security.models";
import { projectForm, toSecurityRequest } from "../project-form";
import { ApiStyle } from "../project.models";
import { SecurityDependencies, SecurityStep } from './security-step';

describe('SecurityStep', () => {
  let http: HttpTestingController;

  const library = (artifactId: string): DependencyDefinition => ({
    name: artifactId, groupId: 'org.springframework.boot', artifactId, version: null, kind: 'LIBRARY',
    mavenScope: 'COMPILE', gradleScope: 'IMPLEMENTATION', includedByDefault: true, reactive: false,
  });
  const mechanism = (id: string, name: string, role: SecurityRole,
                     extra: Partial<SecurityMechanismDefinition> = {}): SecurityMechanismDefinition => ({
    id, name, description: `Descripción de ${name}`, role, reactiveSupported: true, requiresIssuer: false,
    managesUsers: false, conflictsWith: [], dependencies: [], soapSupported: true, ...extra,
  });

  const base = [library('spring-boot-starter-security'), library('spring-boot-starter-security-test')];
  const mechanisms: SecurityMechanismDefinition[] = [
    mechanism('http-basic', 'HTTP Basic', 'API_AUTHENTICATION'),
    mechanism('oauth2-resource-server', 'OAuth2 Resource Server', 'API_AUTHENTICATION', {
      requiresIssuer: true, dependencies: [library('spring-boot-starter-security-oauth2-resource-server')],
    }),
    mechanism('mtls', 'mTLS', 'API_AUTHENTICATION'),
    mechanism('form-login', 'Formulario', 'BROWSER_LOGIN', {
      conflictsWith: ['http-basic'], reactiveSupported: false, soapSupported: false,
    }),
    mechanism('cors', 'CORS', 'ADD_ON', { soapSupported: false }),
    mechanism('authorization-server', 'Servidor propio', 'AUTHORIZATION_SERVER', {
      reactiveSupported: false, dependencies: [library('spring-boot-starter-security-oauth2-authorization-server')],
    }),
  ];
  const keycloak: IdentityProviderDefinition = {
    id: 'keycloak', name: 'Keycloak', description: 'Código abierto', hosting: 'SELF_HOSTED',
    issuerUriTemplate: '{baseUrl}/realms/{realm}',
    parameters: [
      { key: 'baseUrl', label: 'URL de Keycloak', example: 'https://kc.example.com' },
      { key: 'realm', label: 'Realm', example: 'myrealm' },
    ],
    supportsResourceServer: true, supportsLogin: true, documentationUrl: 'https://www.keycloak.org/documentation',
  };
  const github: IdentityProviderDefinition = {
    id: 'github', name: 'GitHub', description: 'OAuth2 sin OIDC', hosting: 'CLOUD', issuerUriTemplate: null,
    parameters: [], supportsResourceServer: false, supportsLogin: true, documentationUrl: null,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  async function render(reactive = false, apiStyle: ApiStyle = 'REST') {
    const form = projectForm().controls.security;
    const fixture = TestBed.createComponent(SecurityStep);
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('reactive', reactive);
    fixture.componentRef.setInput('apiStyle', apiStyle);
    fixture.componentRef.setInput('artifactId', 'api-clientes');
    let last: SecurityDependencies | undefined;
    fixture.componentInstance.dependenciesChange.subscribe((value) => (last = value));
    TestBed.tick();
    http.expectOne('/api/v1/security/mechanisms').flush(mechanisms);
    http.expectOne('/api/v1/security/identity-providers').flush([keycloak, github]);
    http.expectOne('/api/v1/security/base').flush({ dependencies: base });
    await settle();
    await settle();
    return { fixture, form, last: () => last };
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const input = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<HTMLInputElement>(`[data-testid="${testId}"] input`)!;
  const text = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector(`[data-testid="${testId}"]`)?.textContent ?? '';
  const href = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector(`[data-testid="${testId}"]`)?.getAttribute('href') ?? null;

  async function pick(fixture: { nativeElement: unknown }, testId: string) {
    input(fixture, testId).click();
    await settle();
  }

  it('por defecto la API es pública, sin login ni emisor', async () => {
    const { fixture, form } = await render();

    expect(input(fixture, 'api-none').checked).toBe(true);
    expect(input(fixture, 'login-none').checked).toBe(true);
    expect(page(fixture).querySelector('[data-testid="issuer-section"]')).toBeNull();
    expect(form.valid).toBe(true);
    expect(toSecurityRequest(form)).toEqual({ apiAuthenticationId: null, browserLoginId: null, addOnIds: [], issuer: null });
  });

  it('sin métodos informa la base y todas las librerías, pero ningún método elegido', async () => {
    const { last } = await render();

    expect(last()?.mechanisms).toEqual([]);
    expect(last()?.base.map((dependency) => dependency.artifactId))
      .toEqual(['spring-boot-starter-security', 'spring-boot-starter-security-test']);
    expect(last()?.artifacts).toEqual([
      'org.springframework.boot:spring-boot-starter-security',
      'org.springframework.boot:spring-boot-starter-security-oauth2-authorization-server',
      'org.springframework.boot:spring-boot-starter-security-oauth2-resource-server',
      'org.springframework.boot:spring-boot-starter-security-test',
    ]);
  });

  it('informa cada método elegido con sus dependencias propias, aunque no tenga', async () => {
    const { fixture, last } = await render();

    await pick(fixture, 'api-http-basic');
    await pick(fixture, 'addon-cors');

    expect(last()?.mechanisms).toEqual([
      { id: 'http-basic', name: 'HTTP Basic', dependencies: [] },
      { id: 'cors', name: 'CORS', dependencies: [] },
    ]);
  });

  it('los complementos necesitan autenticación de la API', async () => {
    const { fixture, form } = await render();
    expect(input(fixture, 'addon-cors').disabled).toBe(true);
    expect(text(fixture, 'addon-cors')).toContain('Necesita autenticación de la API');

    await pick(fixture, 'api-http-basic');
    await pick(fixture, 'addon-cors');

    expect(toSecurityRequest(form)).toMatchObject({ apiAuthenticationId: 'http-basic', addOnIds: ['cors'] });
  });

  it('un login que choca con la autenticación elegida queda deshabilitado con el motivo', async () => {
    const { fixture } = await render();

    await pick(fixture, 'api-http-basic');

    expect(input(fixture, 'login-form-login').disabled).toBe(true);
    expect(text(fixture, 'login-form-login')).toContain('No se combina con HTTP Basic');
  });

  it('un método con emisor exige elegirlo; el servidor propio anuncia el segundo proyecto', async () => {
    const { fixture, form, last } = await render();

    await pick(fixture, 'api-oauth2-resource-server');
    expect(text(fixture, 'issuer-section')).toContain('OAuth2 Resource Server');
    expect(form.valid).toBe(false);

    await pick(fixture, 'issuer-own');

    expect(form.valid).toBe(true);
    expect(text(fixture, 'issuer-own')).toContain('api-clientes-auth-server');
    expect(toSecurityRequest(form).issuer).toEqual({ type: 'OWN_SERVER', providerId: null, values: {} });
    expect(last()?.mechanisms.map((chosen) => chosen.id)).toEqual(['oauth2-resource-server']);
    expect(last()?.mechanisms[0].dependencies.map((dependency) => dependency.artifactId))
      .toEqual(['spring-boot-starter-security-oauth2-resource-server']);
  });

  it('en reactivo bloquea el servidor propio y los métodos que no funcionan', async () => {
    const { fixture } = await render(true);

    await pick(fixture, 'api-oauth2-resource-server');

    expect(input(fixture, 'issuer-own').disabled).toBe(true);
    expect(input(fixture, 'login-form-login').disabled).toBe(true);
    expect(text(fixture, 'login-form-login')).toContain('reactivos');
  });

  it('con un proveedor pide sus datos y arma la URL del emisor', async () => {
    const { fixture, form } = await render();
    await pick(fixture, 'api-oauth2-resource-server');
    await pick(fixture, 'issuer-provider');

    document.querySelector<HTMLElement>('[data-testid="issuer-provider-select"] .mat-mdc-select-trigger')!.click();
    await settle();
    const options = [...document.querySelectorAll<HTMLElement>('mat-option')];
    expect(options.find((o) => o.textContent?.includes('GitHub'))?.getAttribute('aria-disabled')).toBe('true');
    options.find((o) => o.textContent?.includes('Keycloak'))!.click();
    await settle();
    expect(form.valid).toBe(false);

    for (const [key, value] of [['baseUrl', 'https://kc.example.com'], ['realm', 'ventas']]) {
      const field = page(fixture).querySelector<HTMLInputElement>(`[data-testid="issuer-value-${key}"]`)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
    }
    await settle();

    expect(text(fixture, 'issuer-uri')).toContain('https://kc.example.com/realms/ventas');
    expect(form.valid).toBe(true);
    expect(toSecurityRequest(form).issuer).toEqual({
      type: 'PROVIDER', providerId: 'keycloak', values: { baseUrl: 'https://kc.example.com', realm: 'ventas' },
    });
  });

  it('al pasar a reactivo quita lo que no funciona y avisa', async () => {
    const { fixture, form } = await render();
    await pick(fixture, 'login-form-login');
    expect(form.controls.browserLoginId.value).toBe('form-login');

    fixture.componentRef.setInput('reactive', true);
    await settle();

    expect(form.controls.browserLoginId.value).toBeNull();
    expect(text(fixture, 'security-notice')).toContain('Formulario');
  });

  describe('forma de exponer las APIs', () => {
    it('con REST no bloquea ni marca lo que solo sirve a REST', async () => {
      const { fixture } = await render();
      await pick(fixture, 'api-http-basic');

      expect(input(fixture, 'addon-cors').disabled).toBe(false);
      expect(page(fixture).querySelector('[data-testid="rest-only-cors"]')).toBeNull();
    });

    it('con solo SOAP bloquea lo que solo sirve a la API REST y lo explica', async () => {
      const { fixture } = await render(false, 'SOAP');
      await pick(fixture, 'api-http-basic');

      expect(input(fixture, 'api-http-basic').checked).toBe(true);
      expect(input(fixture, 'addon-cors').disabled).toBe(true);
      expect(text(fixture, 'addon-cors')).toContain('solo tiene SOAP');
      expect(input(fixture, 'login-form-login').disabled).toBe(true);
      expect(text(fixture, 'login-form-login')).toContain('Solo sirve para la API REST');
    });

    it('con REST y SOAP permite todo y marca lo que solo sirve a la API REST', async () => {
      const { fixture, form } = await render(false, 'REST_AND_SOAP');
      await pick(fixture, 'api-oauth2-resource-server');
      await pick(fixture, 'addon-cors');

      expect(form.controls.addOnIds.value).toEqual(['cors']);
      expect(input(fixture, 'login-form-login').disabled).toBe(false);
      expect(text(fixture, 'rest-only-form-login')).toContain('Solo para la API REST');
      expect(text(fixture, 'rest-only-cors')).toContain('Solo para la API REST');
      expect(page(fixture).querySelector('[data-testid="rest-only-oauth2-resource-server"]')).toBeNull();
    });

    it('al pasar a solo SOAP quita lo que solo sirve a la API REST y avisa', async () => {
      const { fixture, form } = await render();
      await pick(fixture, 'api-http-basic');
      await pick(fixture, 'addon-cors');
      expect(form.controls.addOnIds.value).toEqual(['cors']);

      fixture.componentRef.setInput('apiStyle', 'SOAP');
      await settle();

      expect(form.controls.apiAuthenticationId.value).toBe('http-basic');
      expect(form.controls.addOnIds.value).toEqual([]);
      expect(text(fixture, 'security-notice')).toContain('solo tiene SOAP: CORS');
    });
  });

  describe('documentación', () => {
    it('enlaza la guía de seguridad y lo que genera el generador', async () => {
      const { fixture } = await render();

      expect(href(fixture, 'security-doc')).toBe('/docs/seguridad-spring-boot');
      expect(href(fixture, 'security-generator-doc')).toContain('#7-qué-genera-el-generador');
    });

    it('cada método con sección tiene su «?»; uno creado en la administración no', async () => {
      const { fixture } = await render();

      expect(href(fixture, 'security-doc-http-basic')).toBe('/docs/seguridad-spring-boot#21-http-basic');
      expect(href(fixture, 'security-doc-form-login')).toBe('/docs/seguridad-spring-boot#31-formulario-con-sesión');
      expect(href(fixture, 'security-doc-cors')).toBe('/docs/seguridad-spring-boot#42-cors');
      expect(page(fixture).querySelector('[data-testid="security-doc-mtls"]')).toBeNull();
      expect(text(fixture, 'api-mtls')).toContain('mTLS');
    });

    it('el «?» de una opción deshabilitada sigue visible', async () => {
      const { fixture } = await render();

      expect(input(fixture, 'addon-cors').disabled).toBe(true);
      expect(href(fixture, 'security-doc-cors')).not.toBeNull();
    });

    it('el emisor enlaza su sección, la del servidor propio, la de proveedores y la documentación oficial', async () => {
      const { fixture } = await render();
      await pick(fixture, 'api-oauth2-resource-server');

      expect(href(fixture, 'security-doc-issuer')).toBe('/docs/seguridad-spring-boot#5-emisor-de-tokens');
      expect(href(fixture, 'security-doc-own-server'))
        .toBe('/docs/seguridad-spring-boot#51-servidor-de-autorización-propio');
      expect(href(fixture, 'security-doc-providers')).toBe('/docs/seguridad-spring-boot#52-proveedores-externos');

      await pick(fixture, 'issuer-provider');
      document.querySelector<HTMLElement>('[data-testid="issuer-provider-select"] .mat-mdc-select-trigger')!.click();
      await settle();
      [...document.querySelectorAll<HTMLElement>('mat-option')].find((o) => o.textContent?.includes('Keycloak'))!.click();
      await settle();

      expect(href(fixture, 'issuer-provider-doc')).toBe('https://www.keycloak.org/documentation');
      expect(text(fixture, 'issuer-provider-doc')).toContain('Documentación oficial de Keycloak');
    });
  });
});