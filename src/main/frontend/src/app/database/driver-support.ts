import { DatabaseEngine } from "./database.models";
import { DependencyGroup } from "../catalog/catalog.models";

/** Qué conexiones permite el grupo de driver de un motor (espejo de `DriverSupport`). */
export interface DriverSupport {
  /** Si tiene alguna dependencia no reactiva (JDBC). */
  readonly jdbc: boolean;
  /** Si tiene alguna dependencia reactiva (R2DBC). */
  readonly r2dbc: boolean;
}

/** Sin driver: el grupo del motor no está en el catálogo. */
export const NO_DRIVER: DriverSupport = { jdbc: false, r2dbc: false };

/** Problema del driver de cada conexión, o `null` si sirve o no se usa. */
export interface DriverIssues {
  /** Base de desarrollo. */
  readonly database: string | null;
  /** Base de pruebas. */
  readonly testDatabase: string | null;
}

/** Ninguna conexión con problemas. */
export const NO_DRIVER_ISSUES: DriverIssues = { database: null, testDatabase: null };

/**
 * Calcula lo que permite un grupo de driver.
 * @param group grupo de driver del catálogo
 * @returns JDBC si alguna dependencia no es reactiva; R2DBC si alguna lo es
 */
export function driverSupportOf(group: DependencyGroup): DriverSupport {
  const dependencies = [...group.standardDependencies, ...group.reactiveDependencies];
  return {
    jdbc: dependencies.some((dependency) => !dependency.reactive),
    r2dbc: dependencies.some((dependency) => dependency.reactive),
  };
}

/**
 * Calcula lo que permite el driver de cada motor.
 * @param engines motores registrados
 * @param groups grupos del catálogo
 * @returns soporte por id de motor; un motor cuyo grupo no está en el catálogo no tiene ninguno
 */
export function driverSupports(
  engines: readonly DatabaseEngine[],
  groups: readonly DependencyGroup[],
): ReadonlyMap<string, DriverSupport> {
  const byId = new Map(groups.map((group) => [group.id, group]));
  return new Map(
    engines.map((engine) => {
      const group = byId.get(engine.driverGroupId);
      return [engine.id, group ? driverSupportOf(group) : NO_DRIVER];
    }),
  );
}

/**
 * Drivers que faltan para un tipo de proyecto.
 * @param support lo que permite el driver
 * @param reactive si el proyecto es reactivo
 * @returns `JDBC` y `R2DBC`, solo los que faltan; vacía si sirve
 */
export function missingDrivers(support: DriverSupport, reactive: boolean): readonly string[] {
  return [...(support.jdbc ? [] : ['JDBC']), ...(reactive && !support.r2dbc ? ['R2DBC'] : [])];
}

/**
 * Explica por qué el driver de un motor no sirve para el proyecto.
 * @param engine motor elegido
 * @param support lo que permite su driver
 * @param reactive si el proyecto es reactivo
 * @returns el problema y cómo resolverlo, o `null` si sirve
 */
export function driverIssue(engine: DatabaseEngine, support: DriverSupport, reactive: boolean): string | null {
  const missing = missingDrivers(support, reactive);
  if (missing.length === 0) {
    return null;
  }
  const what = missing.length === 1 ? `la dependencia ${missing[0]}` : 'las dependencias JDBC y R2DBC';
  const why = reactive ? ', que necesita un proyecto reactivo' : '';
  const fixes = ['elige otro motor'];
  if (reactive && support.jdbc) {
    fixes.push('quita «Reactivo» en el paso Proyecto');
  }
  fixes.push(`agrega el driver ${missing.join(' y ')} al motor en «Bases de datos» del menú superior`);
  const last = fixes.pop() ?? '';
  return `El driver de ${engine.label} no tiene ${what}${why}. Para continuar, ${fixes.join(', ')} o ${last}.`;
}