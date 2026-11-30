/**
 * Descarga un texto como archivo desde el navegador.
 * @param fileName nombre con el que se guarda
 * @param text contenido
 * @param type tipo MIME
 */
export function downloadTextFile(fileName: string, text: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
}