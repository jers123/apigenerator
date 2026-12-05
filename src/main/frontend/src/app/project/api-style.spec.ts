import { apiStyleAllowed, apiStyleOption, completeApiStyle, DEFAULT_API_STYLE, fitApiStyle, hasRestApi, hasSoapApi, isApiStyle } from "./api-style";
import { API_STYLES } from "./project.models";

describe('api-style', () => {
  it('ofrece REST, SOAP y REST y SOAP, con REST por defecto', () => {
    expect(API_STYLES.map((option) => option.value)).toEqual(['REST', 'SOAP', 'REST_AND_SOAP']);
    expect(DEFAULT_API_STYLE).toBe('REST');
    expect(apiStyleOption('REST_AND_SOAP').label).toBe('REST y SOAP');
  });

  it('cada forma dice si tiene REST y si tiene SOAP, igual que el backend', () => {
    expect([hasRestApi('REST'), hasSoapApi('REST')]).toEqual([true, false]);
    expect([hasRestApi('SOAP'), hasSoapApi('SOAP')]).toEqual([false, true]);
    expect([hasRestApi('REST_AND_SOAP'), hasSoapApi('REST_AND_SOAP')]).toEqual([true, true]);
  });

  it('en un proyecto reactivo solo se puede elegir REST', () => {
    expect(apiStyleAllowed('REST', true)).toBe(true);
    expect(apiStyleAllowed('SOAP', true)).toBe(false);
    expect(apiStyleAllowed('REST_AND_SOAP', true)).toBe(false);
    expect(apiStyleAllowed('SOAP', false)).toBe(true);
  });

  it('al activar reactivo, una forma con SOAP vuelve a REST', () => {
    expect(fitApiStyle('REST_AND_SOAP', true)).toBe('REST');
    expect(fitApiStyle('REST_AND_SOAP', false)).toBe('REST_AND_SOAP');
  });

  it('completa una forma que falta o es desconocida y la ajusta a la pila', () => {
    expect(isApiStyle('SOAP')).toBe(true);
    expect(isApiStyle('GRAPHQL')).toBe(false);
    expect(completeApiStyle(undefined, false)).toBe('REST');
    expect(completeApiStyle('GRAPHQL', false)).toBe('REST');
    expect(completeApiStyle('SOAP', false)).toBe('SOAP');
    expect(completeApiStyle('SOAP', true)).toBe('REST');
  });
});