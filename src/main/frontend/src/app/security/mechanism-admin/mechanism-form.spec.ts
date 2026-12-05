import { SecurityMechanismDefinition } from "../security.models";
import { mechanismForm, toMechanismDefinition } from "./mechanism-form";

describe('mechanismForm', () => {
  const definition: SecurityMechanismDefinition = {
    id: 'oidc-login', name: 'OIDC Login', description: 'Login con proveedor', role: 'BROWSER_LOGIN',
    reactiveSupported: true, requiresIssuer: true, managesUsers: false, soapSupported: false,
    conflictsWith: ['jwt', 'http-basic'],
    dependencies: [{ name: 'OAuth2 Client', groupId: 'org.springframework.boot',
      artifactId: 'spring-boot-starter-security-oauth2-client', version: null, kind: 'LIBRARY', mavenScope: 'COMPILE',
      gradleScope: 'IMPLEMENTATION', includedByDefault: true, reactive: false }],
  };

  it('un método nuevo empieza sin dependencias propias e inválido hasta tener id y nombre', () => {
    const form = mechanismForm();
    expect(form.controls.dependencies.length).toBe(0);
    expect(form.valid).toBe(false);

    form.patchValue({ id: 'csrf', name: 'CSRF' });

    expect(form.valid).toBe(true);
    expect(toMechanismDefinition(form).dependencies).toEqual([]);
  });

  it('un método nuevo sirve para SOAP hasta que se desmarque', () => {
    const form = mechanismForm();
    form.patchValue({ id: 'csrf', name: 'CSRF' });
    expect(toMechanismDefinition(form).soapSupported).toBe(true);

    form.controls.soapSupported.setValue(false);

    expect(toMechanismDefinition(form).soapSupported).toBe(false);
  });

  it('solo la autenticación de la API y el login pueden necesitar emisor', () => {
    const form = mechanismForm(definition);
    form.controls.requiresIssuer.setValue(true);
    expect(form.hasError('issuerRole')).toBe(false);

    form.controls.role.setValue('ADD_ON');
    expect(form.hasError('issuerRole')).toBe(true);
  });

  it('convierte el formulario sin cambios y con los choques ordenados', () => {
    const form = mechanismForm(definition);
    form.controls.name.setValue('  OIDC Login  ');

    expect(toMechanismDefinition(form)).toEqual({ ...definition, conflictsWith: ['http-basic', 'jwt'] });
  });
});