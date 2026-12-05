import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { DocsApi } from "./docs-api";
import { DocEntry } from "./docs.models";

describe('DocsApi', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lee el índice generado en public/docs', () => {
    const docs: DocEntry[] = [{ name: 'rest-y-soap', title: 'REST y SOAP', summary: null, category: 'Spring Boot' }];
    let result: readonly DocEntry[] = [];

    TestBed.inject(DocsApi).list().subscribe((value) => (result = value));
    const request = http.expectOne('/docs/index.json');
    request.flush(docs);

    expect(request.request.method).toBe('GET');
    expect(result).toEqual(docs);
  });
});