import path from "node:path";
import type { BundlerOverrideFn as WebpackOverrideFn } from "@remotion/bundler";

/**
 * Los videos reutilizan componentes del frontend (mascotas, decoraciones, cuentos). El frontend usa
 * React 18 y este proyecto React 19: todo debe usar UNA sola copia de React (la de aquí).
 */
const aqui = (m: string) => path.resolve(process.cwd(), "node_modules", m);

export const webpackOverride: WebpackOverrideFn = (config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    alias: {
      ...(config.resolve?.alias as Record<string, string> | undefined),
      react: aqui("react"),
      "react-dom": aqui("react-dom"),
    },
  },
});
