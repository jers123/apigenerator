import { SECURITY_DOC_URL, SECURITY_GENERATOR_URL, SECURITY_ISSUER_URL, SECURITY_PROVIDERS_URL, securityMechanismDocUrl } from "./security-docs";

describe('security-docs', () => {
  const mechanisms = [
    'http-basic',
    'api-key',
    'jwt',
    'oauth2-resource-server',
    'form-login',
    'oidc-login',
    'method-security',
    'cors',
    'authorization-server',
  ];

  it('apunta al documento de seguridad en el visor', () => {
    expect(SECURITY_DOC_URL).toBe('/docs/seguridad-spring-boot');
  });

  it('apunta a lo que genera el generador, al emisor y a los proveedores', () => {
    expect(SECURITY_GENERATOR_URL).toBe('/docs/seguridad-spring-boot#7-qué-genera-el-generador');
    expect(SECURITY_ISSUER_URL).toBe('/docs/seguridad-spring-boot#5-emisor-de-tokens');
    expect(SECURITY_PROVIDERS_URL).toBe('/docs/seguridad-spring-boot#52-proveedores-externos');
  });

  it('cada método de fábrica tiene su sección, sin repetirse', () => {
    const urls = mechanisms.map((id) => securityMechanismDocUrl(id));

    expect(urls.every((url) => url?.startsWith('/docs/seguridad-spring-boot#'))).toBe(true);
    expect(new Set(urls).size).toBe(mechanisms.length);
  });

  it('los títulos con símbolos usan el ancla sin ellos', () => {
    expect(securityMechanismDocUrl('oidc-login')).toBe('/docs/seguridad-spring-boot#32-oauth2--oidc-login');
    expect(securityMechanismDocUrl('method-security'))
      .toBe('/docs/seguridad-spring-boot#41-seguridad-por-método-preauthorize');
  });

  it('un método creado en la administración no tiene sección', () => {
    expect(securityMechanismDocUrl('mtls')).toBeNull();
  });
});