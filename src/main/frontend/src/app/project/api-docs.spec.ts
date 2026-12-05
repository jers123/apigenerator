import { API_BOTH_URL, API_DOC_URL, API_FAULT_URL, API_GENERATOR_URL, API_POSTMAN_URL, API_REACTIVE_URL, apiStyleDocUrl } from "./api-docs";
import { API_STYLES } from "./project.models";

describe('api-docs', () => {
  it('apunta al documento de REST y SOAP en el visor', () => {
    expect(API_DOC_URL).toBe('/docs/rest-y-soap');
  });

  it('apunta a las secciones que enlaza el asistente', () => {
    expect(API_GENERATOR_URL).toBe('/docs/rest-y-soap#10-qué-genera-el-generador');
    expect(API_REACTIVE_URL).toBe('/docs/rest-y-soap#6-soap-y-la-pila-reactiva');
    expect(API_FAULT_URL).toBe('/docs/rest-y-soap#46-errores-soap-fault');
    expect(API_BOTH_URL).toBe('/docs/rest-y-soap#5-rest-y-soap-en-el-mismo-proyecto');
    expect(API_POSTMAN_URL).toBe('/docs/rest-y-soap#9-postman-con-soap');
  });

  it('cada forma de exponer las APIs tiene su sección, sin repetirse', () => {
    const urls = API_STYLES.map((option) => apiStyleDocUrl(option.value));

    expect(urls).toEqual([
      '/docs/rest-y-soap#3-rest-con-spring-mvc',
      '/docs/rest-y-soap#4-soap-con-spring-web-services',
      '/docs/rest-y-soap#5-rest-y-soap-en-el-mismo-proyecto',
    ]);
    expect(new Set(urls).size).toBe(API_STYLES.length);
  });
});