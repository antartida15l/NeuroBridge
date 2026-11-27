/** Desplazamiento suave solo si la persona no pidió reducir el movimiento en su sistema. */
export const desplazamiento = (): ScrollBehavior =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
