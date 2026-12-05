import { groupDocs, matchesQuery, normalizeText, OTHER_CATEGORY } from "./docs-index";
import { DocEntry } from "./docs.models";

describe('docs-index', () => {
  const doc = (name: string, title: string, category: string | null = null, summary: string | null = null): DocEntry =>
    ({ name, title, summary, category });

  const SECURITY = doc('seguridad-spring-boot', 'Seguridad en Spring Boot 4', 'Spring Boot', 'Métodos de autenticación');
  const SQL = doc('tipos-datos-sql-java', 'Tipos de datos SQL → Java', 'Bases de datos');
  const LOOSE = doc('notas', 'Notas sueltas');

  it('quita tildes y mayúsculas', () => {
    expect(normalizeText('Métodos de AUTENTICACIÓN')).toBe('metodos de autenticacion');
  });

  it('busca cada palabra en el título, el resumen, la categoría y el nombre, sin importar tildes', () => {
    expect(matchesQuery(SECURITY, '')).toBe(true);
    expect(matchesQuery(SECURITY, 'metodos spring')).toBe(true);
    expect(matchesQuery(SECURITY, 'autenticación')).toBe(true);
    expect(matchesQuery(SQL, 'bases')).toBe(true);
    expect(matchesQuery(SQL, 'sql-java')).toBe(true);
    expect(matchesQuery(SECURITY, 'spring soap')).toBe(false);
  });

  it('agrupa por categoría en orden alfabético, con los que no tienen al final en «Otros»', () => {
    const groups = groupDocs([LOOSE, SECURITY, SQL]);

    expect(groups.map((group) => group.category)).toEqual(['Bases de datos', 'Spring Boot', OTHER_CATEGORY]);
    expect(groups[2].docs).toEqual([LOOSE]);
  });

  it('mantiene el orden del índice dentro de cada categoría', () => {
    const tests = doc('pruebas-unitarias-java-spring-boot', 'Pruebas', 'Spring Boot');

    expect(groupDocs([tests, SECURITY])[0].docs.map((entry) => entry.name))
      .toEqual(['pruebas-unitarias-java-spring-boot', 'seguridad-spring-boot']);
  });

  it('sin documentos no hay grupos', () => {
    expect(groupDocs([])).toEqual([]);
  });
});