import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { ArchitectureStep } from './architecture-step';
import { ArchitectureCatalog, ArchitectureStyle, Compatibility, DesignPatternInfo } from "../project.models";
import { ArchitectureForm, projectForm } from "../project-form";

/** Compatibilidad con todos los estilos: la indicada o, si no, compatible. */
function compatibility(overrides: Partial<Record<ArchitectureStyle, Compatibility>>): Record<ArchitectureStyle, Compatibility> {
  return {
    LAYERED: 'COMPATIBLE', PACKAGE_BY_FEATURE: 'COMPATIBLE', HEXAGONAL: 'COMPATIBLE', ONION: 'COMPATIBLE',
    CLEAN: 'COMPATIBLE', VERTICAL_SLICE: 'COMPATIBLE', MODULITH: 'COMPATIBLE', ...overrides,
  };
}

function pattern(id: string, label: string, extra: Partial<DesignPatternInfo> = {}): DesignPatternInfo {
  return {
    id, label, family: 'ENTERPRISE', familyLabel: 'Empresariales y de dominio', generatesCode: true,
    reason: null, compatibility: compatibility({}), ...extra,
  };
}

describe('ArchitectureStep', () => {
  let http: HttpTestingController;

  const catalog: ArchitectureCatalog = {
    styles: [
      { id: 'LAYERED', label: 'Capas', description: 'controller → service → repository', multiModule: true },
      { id: 'PACKAGE_BY_FEATURE', label: 'Package-by-feature', description: 'un paquete por entidad', multiModule: false },
      { id: 'HEXAGONAL', label: 'Hexagonal', description: 'puertos y adaptadores', multiModule: true },
      { id: 'VERTICAL_SLICE', label: 'Vertical Slice', description: 'una carpeta por caso de uso', multiModule: false },
    ],
    layouts: [
      { id: 'SINGLE_MODULE', label: 'Un solo módulo (paquetes)' },
      { id: 'MULTI_MODULE', label: 'Varios módulos (subproyectos)' },
    ],
    patterns: [
      pattern('SERVICE_LAYER', 'Service Layer', {
        reason: 'capa compartida', compatibility: compatibility({ LAYERED: 'NATIVE', HEXAGONAL: 'NATIVE', VERTICAL_SLICE: 'CONTRAINDICATED' }),
      }),
      pattern('SPECIFICATION', 'Specification', { generatesCode: false }),
      pattern('CQRS', 'CQRS', {
        family: 'ARCHITECTURAL', familyLabel: 'Arquitectónicos', reason: 'ya hay un único modelo',
        compatibility: compatibility({ LAYERED: 'CONTRAINDICATED', VERTICAL_SLICE: 'NATIVE' }),
      }),
      pattern('STRATEGY', 'Strategy', { family: 'BEHAVIORAL', familyLabel: 'De comportamiento (GoF)', generatesCode: false }),
      pattern('API_GATEWAY', 'API Gateway / BFF', {
        family: 'DISTRIBUTED', familyLabel: 'Distribuidos e integración', reason: 'enruta hacia varios servicios',
        compatibility: compatibility({ LAYERED: 'NOT_APPLICABLE', HEXAGONAL: 'NOT_APPLICABLE', VERTICAL_SLICE: 'NOT_APPLICABLE' }),
      }),
    ],
    combinations: [
      {
        id: 'CRUD_ENTERPRISE', label: 'CRUD empresarial', formula: 'Capas + Transaction Script + Spring Data + DTO',
        whenToUse: 'mantenimientos y catálogos', style: 'LAYERED', patterns: [],
      },
      {
        id: 'USE_CASES_WITH_BUS', label: 'Casos de uso con bus', formula: 'Clean + CQRS ligero + Mediator',
        whenToUse: 'muchos casos de uso pequeños', style: 'HEXAGONAL', patterns: ['CQRS', 'STRATEGY'],
      },
    ],
    toxicCombinations: [
      {
        id: 'CQRS_ON_CRUD', label: 'CQRS sobre un CRUD', patterns: ['CQRS'],
        problem: 'duplica los modelos', remedy: 'un solo modelo',
      },
    ],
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

  async function render(form: ArchitectureForm) {
    const fixture = TestBed.createComponent(ArchitectureStep);
    fixture.componentRef.setInput('form', form);
    TestBed.tick();
    http.expectOne('/api/v1/architectures').flush(catalog);
    await settle();
    return fixture;
  }

  const page = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
  const byTestId = (fixture: { nativeElement: unknown }, testId: string) =>
    page(fixture).querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  const row = (fixture: { nativeElement: unknown }, id: string) => byTestId(fixture, `pattern-${id}`)!;
  const checkbox = (fixture: { nativeElement: unknown }, id: string) =>
    row(fixture, id).querySelector<HTMLInputElement>('input[type="checkbox"]')!;

  /** Abre un selector y devuelve sus opciones. */
  async function openSelect(testId: string): Promise<HTMLElement[]> {
    document.querySelector<HTMLElement>(`[data-testid="${testId}"] .mat-mdc-select-trigger`)!.click();
    await settle();
    return [...document.querySelectorAll<HTMLElement>('mat-option')];
  }

  it('muestra todos los patrones, también los que no se pueden elegir, con su marca', async () => {
    const form = projectForm().controls.architecture;
    form.controls.style.setValue('LAYERED');
    const fixture = await render(form);

    expect(row(fixture, 'SERVICE_LAYER').textContent).toContain('Incluido por el estilo');
    expect(checkbox(fixture, 'SERVICE_LAYER').checked).toBe(true);
    expect(checkbox(fixture, 'SERVICE_LAYER').disabled).toBe(true);

    expect(row(fixture, 'CQRS').textContent).toContain('Contraindicado');
    expect(row(fixture, 'CQRS').textContent).toContain('ya hay un único modelo');
    expect(checkbox(fixture, 'CQRS').disabled).toBe(true);

    expect(row(fixture, 'API_GATEWAY').textContent).toContain('No aplica');
    expect(row(fixture, 'STRATEGY').textContent).toContain('Opcional');
    expect(row(fixture, 'STRATEGY').textContent).toContain('solo documentación');
    expect(checkbox(fixture, 'STRATEGY').disabled).toBe(false);
  });

  it('explica las marcas en un aviso informativo con el mapa de compatibilidad', async () => {
    const fixture = await render(projectForm().controls.architecture);

    expect(byTestId(fixture, 'patterns-info')?.textContent).toContain('Contraindicado');
    expect(byTestId(fixture, 'compatibility-map')?.getAttribute('href'))
      .toContain('/docs/03-combinaciones-arquitectura-patrones#2-mapa-de-compatibilidad');
  });

  it('guarda en el formulario solo los patrones opcionales que marca el usuario', async () => {
    const form = projectForm().controls.architecture;
    const fixture = await render(form);

    checkbox(fixture, 'STRATEGY').click();
    await fixture.whenStable();

    expect(form.controls.patterns.value).toEqual(['STRATEGY']);
  });

  it('al cambiar de estilo quita los patrones que dejan de ser válidos y avisa cuáles', async () => {
    const form = projectForm().controls.architecture;
    form.patchValue({ style: 'HEXAGONAL', patterns: ['CQRS', 'STRATEGY'] });
    const fixture = await render(form);

    byTestId(fixture, 'style-LAYERED')!.querySelector<HTMLInputElement>('input')!.click();
    await fixture.whenStable();

    expect(form.controls.style.value).toBe('LAYERED');
    expect(form.controls.patterns.value).toEqual(['STRATEGY']);
    expect(byTestId(fixture, 'removed-notice')?.textContent).toContain('CQRS');
  });

  it('un estilo sin capas vuelve a un solo módulo y no permite varios', async () => {
    const form = projectForm().controls.architecture;
    form.patchValue({ style: 'LAYERED', layout: 'MULTI_MODULE' });
    const fixture = await render(form);

    byTestId(fixture, 'style-VERTICAL_SLICE')!.querySelector<HTMLInputElement>('input')!.click();
    await fixture.whenStable();

    expect(form.controls.layout.value).toBe('SINGLE_MODULE');
    expect(byTestId(fixture, 'layout-MULTI_MODULE')!.querySelector<HTMLButtonElement>('button')!.disabled).toBe(true);
  });

  describe('documentación', () => {
    it('enlaza los tres documentos en otra pestaña', async () => {
      const fixture = await render(projectForm().controls.architecture);

      const links = [...byTestId(fixture, 'architecture-docs')!.querySelectorAll('a')];
      expect(links.map((link) => link.getAttribute('href'))).toEqual([
        '/docs/01-arquitecturas-de-software',
        '/docs/02-patrones-de-diseno',
        '/docs/03-combinaciones-arquitectura-patrones',
      ]);
      expect(links.every((link) => link.target === '_blank')).toBe(true);
    });

    it('cada estilo y cada patrón tratado enlaza a su sección', async () => {
      const fixture = await render(projectForm().controls.architecture);

      expect(byTestId(fixture, 'style-doc-HEXAGONAL')?.getAttribute('href'))
        .toBe('/docs/01-arquitecturas-de-software#61-hexagonal-ports--adapters--cockburn-2005');
      expect(byTestId(fixture, 'pattern-doc-STRATEGY')?.getAttribute('href'))
        .toBe('/docs/02-patrones-de-diseno#61-strategy');
      expect(byTestId(fixture, 'pattern-doc-SPECIFICATION')).toBeNull();
    });
  });

  describe('combinaciones', () => {
    it('sin coincidencia se muestra como personalizada', async () => {
      const fixture = await render(projectForm().controls.architecture);

      expect(byTestId(fixture, 'combination')?.textContent).toContain('Personalizada');
      expect(byTestId(fixture, 'combination-info')).toBeNull();
    });

    it('elegir una fija el estilo y sus patrones, y muestra su fórmula y su enlace', async () => {
      const form = projectForm().controls.architecture;
      form.patchValue({ patterns: ['SPECIFICATION'] });
      const fixture = await render(form);

      (await openSelect('combination')).find((o) => o.textContent?.trim() === 'Casos de uso con bus')!.click();
      await settle();

      expect(form.controls.style.value).toBe('HEXAGONAL');
      expect(form.controls.patterns.value).toEqual(['CQRS', 'STRATEGY']);
      expect(byTestId(fixture, 'combination')?.textContent).toContain('Casos de uso con bus');
      expect(byTestId(fixture, 'combination-info')?.textContent).toContain('Clean + CQRS ligero + Mediator');
      expect(byTestId(fixture, 'combination-doc')?.getAttribute('href'))
        .toBe('/docs/03-combinaciones-arquitectura-patrones#combinación-4--casos-de-uso-con-bus');
    });

    it('se reconoce sola cuando el estilo y los patrones coinciden', async () => {
      const form = projectForm().controls.architecture;
      form.patchValue({ style: 'LAYERED', patterns: [] });
      const fixture = await render(form);

      expect(byTestId(fixture, 'combination-info')?.textContent).toContain('Capas + Transaction Script');

      checkbox(fixture, 'STRATEGY').click();
      await fixture.whenStable();

      expect(byTestId(fixture, 'combination-info')).toBeNull();
    });
  });

  describe('combinaciones tóxicas', () => {
    it('avisa cuando el usuario eligió sus patrones, con el problema y qué hacer', async () => {
      const form = projectForm().controls.architecture;
      form.patchValue({ style: 'HEXAGONAL', patterns: ['CQRS'] });
      const fixture = await render(form);

      const warning = byTestId(fixture, 'toxic-CQRS_ON_CRUD');
      expect(warning?.textContent).toContain('CQRS sobre un CRUD');
      expect(warning?.textContent).toContain('Mejor: un solo modelo');
    });

    it('no avisa si el estilo ya trae los patrones, ni si no están', async () => {
      const form = projectForm().controls.architecture;
      form.patchValue({ style: 'HEXAGONAL', patterns: ['CQRS'] });
      const fixture = await render(form);

      byTestId(fixture, 'style-VERTICAL_SLICE')!.querySelector<HTMLInputElement>('input')!.click();
      await fixture.whenStable();
      expect(checkbox(fixture, 'CQRS').checked).toBe(true);
      expect(byTestId(fixture, 'toxic-CQRS_ON_CRUD')).toBeNull();

      byTestId(fixture, 'style-HEXAGONAL')!.querySelector<HTMLInputElement>('input')!.click();
      await fixture.whenStable();
      expect(byTestId(fixture, 'toxic-CQRS_ON_CRUD')).toBeNull();
    });
  });
});