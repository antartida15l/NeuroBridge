/**
 * Política de contraseñas: la MISMA que aplica el servidor (backend/app/core/claves.py).
 * Aquí solo sirve para guiar mientras se escribe; quien decide es el servidor.
 */
export const MINIMO = 10;
export const MAXIMO = 128;

const COMUNES = ["password", "contrasena", "contraseña", "qwerty", "abc123", "123456", "1234567890", "iloveyou", "admin",
  "bienvenido", "neurobridge", "teamo", "futbol", "superman", "dragon", "monkey", "letmein", "welcome"];

export interface Regla {
  id: string;
  texto: string;
  cumple: boolean;
}

/** Cada requisito con si se cumple o no (en el orden en que se muestran). */
export function reglasClave(clave: string, email = ""): Regla[] {
  const base = clave.toLowerCase().replace(/[^a-zñ]/g, "");
  const usuario = email.split("@")[0]?.toLowerCase() ?? "";
  const conocida = COMUNES.includes(base) || COMUNES.some((c) => c.length >= 6 && base.startsWith(c) && base.length - c.length <= 2);
  return [
    { id: "largo", texto: `${MINIMO} caracteres o más`, cumple: clave.length >= MINIMO && clave.length <= MAXIMO },
    { id: "minuscula", texto: "Una minúscula (a-z)", cumple: /[a-zñáéíóúü]/.test(clave) },
    { id: "mayuscula", texto: "Una mayúscula (A-Z)", cumple: /[A-ZÑÁÉÍÓÚÜ]/.test(clave) },
    { id: "numero", texto: "Un número (0-9)", cumple: /\d/.test(clave) },
    { id: "simbolo", texto: "Un símbolo (- . ! @ #)", cumple: /[^\p{L}\p{N}\s]|_/u.test(clave) },
    { id: "repeticion", texto: "Sin 4 caracteres iguales seguidos", cumple: clave.length > 0 && !/(.)\1{3,}/.test(clave) },
    { id: "conocida", texto: "Que no sea una contraseña conocida", cumple: clave.length > 0 && !conocida },
    { id: "correo", texto: "Que no incluya tu correo", cumple: clave.length > 0 && !(usuario.length >= 4 && clave.toLowerCase().includes(usuario)) },
  ];
}

export const claveValida = (clave: string, email = "") => reglasClave(clave, email).every((r) => r.cumple);

/** 0 (vacía) a 4 (muy segura): para la barra de color. */
export function nivelClave(clave: string, email = ""): 0 | 1 | 2 | 3 | 4 {
  if (!clave) return 0;
  const ok = reglasClave(clave, email).filter((r) => r.cumple).length;
  if (ok < 6) return 1;
  if (!claveValida(clave, email)) return 2;
  return clave.length >= 14 ? 4 : 3;
}
