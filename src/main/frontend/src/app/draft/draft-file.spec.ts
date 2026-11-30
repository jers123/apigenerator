import { DRAFT_SCHEMA_VERSION, DraftFileError, draftFileName, parseDraftFile, toDraftFileJson } from "./draft-file";
import { projectForm, toProjectRequest } from "../project/project-form";


describe('draft-file', () => {
  const request = toProjectRequest(projectForm());

  it('exporta un JSON indentado con versión, nombre, fecha y contenido', () => {
    const json = toDraftFileJson('API Clientes', request, new Date('2026-11-20T17:00:00Z'));

    expect(json).toContain('\n  "schemaVersion": 1');
    expect(JSON.parse(json)).toEqual({
      schemaVersion: DRAFT_SCHEMA_VERSION,
      name: 'API Clientes',
      exportedAt: '2026-11-20T17:00:00.000Z',
      request,
    });
  });

  it('lo exportado se vuelve a importar igual', () => {
    expect(parseDraftFile(toDraftFileJson('API Clientes', request))).toEqual({ name: 'API Clientes', request });
  });

  it('acepta el archivo que guarda el servidor, con id y fechas', () => {
    const serverFile = JSON.stringify({
      schemaVersion: 1,
      id: '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
      name: '  Guardado  ',
      createdAt: '2026-11-20T10:00:00Z',
      updatedAt: '2026-11-20T10:00:00Z',
      request: {},
    });

    expect(parseDraftFile(serverFile).name).toBe('Guardado');
  });

  it('el nombre del archivo va en minúsculas, sin tildes y con guiones', () => {
    expect(draftFileName('API Clientes')).toBe('api-clientes.apigen.json');
    expect(draftFileName('  Gestión de Pedidos (copia) ')).toBe('gestion-de-pedidos-copia.apigen.json');
    expect(draftFileName('¡¡!!')).toBe('proyecto.apigen.json');
  });

  it('rechaza lo que no es JSON', () => {
    expect(() => parseDraftFile('{ no json')).toThrow(DraftFileError);
    expect(() => parseDraftFile('{ no json')).toThrow('no es un JSON válido');
  });

  it('rechaza un JSON que no es un objeto o no tiene versión', () => {
    expect(() => parseDraftFile('[1, 2]')).toThrow('formato de un proyecto');
    expect(() => parseDraftFile('{"name": "API", "request": {}}')).toThrow('schemaVersion');
  });

  it('rechaza un archivo de una versión más nueva', () => {
    const newer = JSON.stringify({ schemaVersion: DRAFT_SCHEMA_VERSION + 1, name: 'API', request: {} });

    expect(() => parseDraftFile(newer)).toThrow('versión más nueva');
  });

  it('exige el nombre y el contenido', () => {
    expect(() => parseDraftFile('{"schemaVersion": 1, "name": " ", "request": {}}')).toThrow('nombre');
    expect(() => parseDraftFile('{"schemaVersion": 1, "name": "API", "request": []}')).toThrow('contenido');
  });
});