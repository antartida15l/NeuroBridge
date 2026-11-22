import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App";
import "./styles.css";
import "./tema.css";
import { aplicar, cargar } from "./accesibilidad/preferencias"; 
import Intro from "./marca/Intro"; 

registerSW({ immediate: true });
aplicar(cargar());

createRoot(document.getElementById("raiz")!).render(
  <StrictMode><Intro /><App /></StrictMode>
);
