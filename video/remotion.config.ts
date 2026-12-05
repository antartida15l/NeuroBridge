/**
 * Configuración del Studio y del CLI. El script de render (render.mjs) usa la misma sobrescritura.
 * All configuration options: https://remotion.dev/docs/config
 */
import { Config } from "@remotion/cli/config";
import { webpackOverride } from "./webpack-override";

Config.setRspack(true);
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);
Config.overrideBundlerConfig(webpackOverride); // vale para Rspack y Webpack
