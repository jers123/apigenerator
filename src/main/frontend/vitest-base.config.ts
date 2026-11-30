import { defineConfig } from 'vitest/config';

/**
 * Ajustes de Vitest que se suman a los del builder de Angular. El límite de
 * tiempo es mayor que el de 5 s por defecto porque la primera prueba de cada
 * archivo arranca Angular Material y, con muchos archivos en paralelo, puede
 * pasar de ese límite.
 */
export default defineConfig({
  test: {
    testTimeout: 20_000,
  },
});