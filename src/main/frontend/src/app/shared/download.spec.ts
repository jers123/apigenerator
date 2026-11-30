import { downloadTextFile } from "./download";

describe('downloadTextFile', () => {
  const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };

  afterEach(() => {
    Object.assign(URL, { createObjectURL: original.create, revokeObjectURL: original.revoke });
    vi.restoreAllMocks();
  });

  it('crea un enlace con el nombre del archivo, lo pulsa y libera la URL', async () => {
    const create = vi.fn((blob: Blob) => (blob.size > 0 ? 'blob:archivo' : ''));
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const clicked: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(`${this.download}|${this.href}`);
    });

    downloadTextFile('api.apigen.json', '{"a":1}');
    await new Promise((resolve) => setTimeout(resolve));

    expect(clicked).toEqual(['api.apigen.json|blob:archivo']);
    expect((create.mock.calls[0][0]).type).toBe('application/json');
    expect(revoke).toHaveBeenCalledWith('blob:archivo');
  });
});