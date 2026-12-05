import { ArchitectureStyle } from "../project.models";

/** Documento de arquitectura servido en `public/docs`. */
export type ArchitectureDoc =
  | '01-arquitecturas-de-software'
  | '02-patrones-de-diseno'
  | '03-combinaciones-arquitectura-patrones';

/** Sección de un documento. */
interface DocSection {
  /** Documento. */
  readonly doc: ArchitectureDoc;
  /** Ancla de la sección, como la genera el visor. */
  readonly anchor: string;
}

/** Enlace general a un documento. */
export interface DocLink {
  /** Texto del enlace. */
  readonly label: string;
  /** Ruta del visor. */
  readonly url: string;
}

/** Documento de estilos. */
const ARCHITECTURES: ArchitectureDoc = '01-arquitecturas-de-software';

/** Documento de patrones. */
const PATTERNS: ArchitectureDoc = '02-patrones-de-diseno';

/** Documento de combinaciones. */
const COMBINATIONS: ArchitectureDoc = '03-combinaciones-arquitectura-patrones';

/**
 * Ruta del visor a un documento o a una de sus secciones.
 * @param doc documento
 * @param anchor ancla de la sección; sin ella, el documento entero
 * @returns por ejemplo `/docs/02-patrones-de-diseno#61-strategy`
 */
function docUrl(doc: ArchitectureDoc, anchor?: string): string {
  return anchor ? `/docs/${doc}#${anchor}` : `/docs/${doc}`;
}

/** Los tres documentos, en orden. */
export const ARCHITECTURE_DOCS: readonly DocLink[] = [
  { label: 'Arquitecturas', url: docUrl(ARCHITECTURES) },
  { label: 'Patrones de diseño', url: docUrl(PATTERNS) },
  { label: 'Combinaciones', url: docUrl(COMBINATIONS) },
];

/** Mapa de compatibilidad entre patrones y estilos. */
export const COMPATIBILITY_MAP_URL = docUrl(COMBINATIONS, '2-mapa-de-compatibilidad-qué-patrón-con-qué-arquitectura');

/** Combinaciones tóxicas. */
export const TOXIC_COMBINATIONS_URL = docUrl(COMBINATIONS, '4-combinaciones-tóxicas');

/** Sección de cada estilo en el documento de arquitecturas. */
const STYLE_SECTIONS: Readonly<Record<ArchitectureStyle, string>> = {
  LAYERED: '51-arquitectura-en-capas-layered--n-tier',
  PACKAGE_BY_FEATURE: '52-package-by-feature-estructura-recomendada-por-spring',
  HEXAGONAL: '61-hexagonal-ports--adapters--cockburn-2005',
  ONION: '62-onion--palermo-2008',
  CLEAN: '63-clean-architecture--martin-2012',
  VERTICAL_SLICE: '66-vertical-slice-architecture',
  MODULITH: '55-monolito-modular-modular-monolith',
};

/** Sección de cada patrón; los que no están no se tratan en los documentos. */
const PATTERN_SECTIONS: Readonly<Record<string, DocSection>> = {
  TRANSACTION_SCRIPT: { doc: PATTERNS, anchor: '71-patrones-de-lógica-de-dominio' },
  DOMAIN_MODEL: { doc: PATTERNS, anchor: '71-patrones-de-lógica-de-dominio' },
  SERVICE_LAYER: { doc: PATTERNS, anchor: '71-patrones-de-lógica-de-dominio' },
  VALUE_OBJECT: { doc: PATTERNS, anchor: '76-patrones-de-distribución-y-base' },
  AGGREGATE: { doc: ARCHITECTURES, anchor: '65-domain-driven-design-ddd' },
  DOMAIN_EVENT: { doc: ARCHITECTURES, anchor: '65-domain-driven-design-ddd' },
  REPOSITORY: { doc: PATTERNS, anchor: '74-repository-el-patrón-más-malinterpretado' },
  SPRING_DATA_REPOSITORY: { doc: PATTERNS, anchor: '74-repository-el-patrón-más-malinterpretado' },
  DATA_MAPPER: { doc: PATTERNS, anchor: '72-patrones-de-origen-de-datos' },
  DTO: { doc: PATTERNS, anchor: '76-patrones-de-distribución-y-base' },
  SEPARATED_INTERFACE: { doc: PATTERNS, anchor: '76-patrones-de-distribución-y-base' },
  COMMAND_USE_CASE: { doc: PATTERNS, anchor: '65-command' },
  CQRS: { doc: ARCHITECTURES, anchor: '67-cqrs-y-event-sourcing' },
  EVENT_SOURCING: { doc: ARCHITECTURES, anchor: '67-cqrs-y-event-sourcing' },
  MICROKERNEL: { doc: ARCHITECTURES, anchor: '54-microkernel-plug-in' },
  FACTORY_METHOD: { doc: PATTERNS, anchor: '41-factory-method' },
  ABSTRACT_FACTORY: { doc: PATTERNS, anchor: '42-abstract-factory' },
  BUILDER: { doc: PATTERNS, anchor: '43-builder' },
  SINGLETON: { doc: PATTERNS, anchor: '44-singleton' },
  PROTOTYPE: { doc: PATTERNS, anchor: '45-prototype' },
  ADAPTER: { doc: PATTERNS, anchor: '51-adapter' },
  DECORATOR: { doc: PATTERNS, anchor: '52-decorator' },
  PROXY: { doc: PATTERNS, anchor: '53-proxy' },
  FACADE: { doc: PATTERNS, anchor: '54-facade' },
  COMPOSITE: { doc: PATTERNS, anchor: '55-composite' },
  BRIDGE: { doc: PATTERNS, anchor: '56-bridge' },
  FLYWEIGHT: { doc: PATTERNS, anchor: '57-flyweight' },
  STRATEGY: { doc: PATTERNS, anchor: '61-strategy' },
  OBSERVER: { doc: PATTERNS, anchor: '62-observer' },
  TEMPLATE_METHOD: { doc: PATTERNS, anchor: '63-template-method' },
  CHAIN_OF_RESPONSIBILITY: { doc: PATTERNS, anchor: '64-chain-of-responsibility' },
  STATE: { doc: PATTERNS, anchor: '66-state' },
  INTERPRETER: { doc: PATTERNS, anchor: '67-los-demás-gof-en-una-línea-cada-uno' },
  ITERATOR: { doc: PATTERNS, anchor: '67-los-demás-gof-en-una-línea-cada-uno' },
  MEDIATOR: { doc: PATTERNS, anchor: '67-los-demás-gof-en-una-línea-cada-uno' },
  MEMENTO: { doc: PATTERNS, anchor: '67-los-demás-gof-en-una-línea-cada-uno' },
  VISITOR: { doc: PATTERNS, anchor: '67-los-demás-gof-en-una-línea-cada-uno' },
  SAGA: { doc: PATTERNS, anchor: '93-saga-las-dos-variantes' },
  TRANSACTIONAL_OUTBOX: { doc: PATTERNS, anchor: '94-transactional-outbox--el-patrón-que-evita-el-bug-invisible' },
  API_GATEWAY: { doc: PATTERNS, anchor: '95-api-externa' },
  CIRCUIT_BREAKER: { doc: PATTERNS, anchor: '96-fiabilidad' },
};

/** Sección de cada combinación canónica en el documento de combinaciones. */
const COMBINATION_SECTIONS: Readonly<Record<string, string>> = {
  CRUD_ENTERPRISE: 'combinación-1--crud-empresarial',
  CRUD_COHESIVE: 'combinación-2--crud-cohesionado',
  PROTECTED_DOMAIN: 'combinación-3--dominio-protegido',
  USE_CASES_WITH_BUS: 'combinación-4--casos-de-uso-con-bus',
  AUTONOMOUS_SLICES: 'combinación-5--slices-autónomos',
  MODULAR_MONOLITH: 'combinación-6--monolito-modular',
};

/**
 * Documentación de un estilo.
 * @param style estilo
 * @returns ruta del visor a su sección
 */
export function styleDocUrl(style: ArchitectureStyle): string {
  return docUrl(ARCHITECTURES, STYLE_SECTIONS[style]);
}

/**
 * Documentación de un patrón.
 * @param patternId id del patrón, por ejemplo `CQRS`
 * @returns ruta del visor a su sección, o `null` si los documentos no lo tratan
 */
export function patternDocUrl(patternId: string): string | null {
  const section = PATTERN_SECTIONS[patternId] as DocSection | undefined;
  return section ? docUrl(section.doc, section.anchor) : null;
}

/**
 * Documentación de una combinación canónica.
 * @param combinationId id de la combinación, por ejemplo `CRUD_COHESIVE`
 * @returns ruta del visor a su sección, o `null` si no se conoce
 */
export function combinationDocUrl(combinationId: string): string | null {
  const anchor = COMBINATION_SECTIONS[combinationId] as string | undefined;
  return anchor ? docUrl(COMBINATIONS, anchor) : null;
}