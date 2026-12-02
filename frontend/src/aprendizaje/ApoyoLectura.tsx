import { useState, type FormEvent, type ReactNode } from "react";
import { Icono } from "../marca/Iconos";
import { COLORES, enPalabras } from "./escenas";
import "./aprendizaje.css";

const sinTilde = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const CLAVE = new RegExp(`(\\d+|«[^»]+»|\\b(?:Primero|Luego|Después|${Object.keys(COLORES).join("|")})\\b)`, "g");

/** Resalta números, palabras entre comillas, colores y los pasos de una historia. */
function resaltar(texto: string): ReactNode[] {
  return texto.split(CLAVE).map((parte, i) => (i % 2 === 1 ? <mark key={i}>{parte}</mark> : parte));
}

/**
 * Estilo «lectura y escritura»: la pregunta escrita en palabras con lo importante resaltado,
 * y un campo para escribir la respuesta (se compara con las opciones en el navegador).
 */
export default function ApoyoLectura({ enunciado, opciones, bloqueado, onRespuesta }: {
  enunciado: string;
  opciones: string[];
  bloqueado: boolean;
  onRespuesta: (indice: number) => void;
}) {
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const palabras = enPalabras(enunciado);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const t = sinTilde(texto);
    if (!t) return;
    const i = opciones.findIndex((o) => sinTilde(o) === t);
    if (i < 0) {
      setAviso("Esa respuesta no está entre las opciones. Revisa cómo la escribiste o elige una abajo.");
      return;
    }
    setAviso(null);
    setTexto("");
    onRespuesta(i);
  };

  return (
    <div className="lectura-apoyo" data-testid="apoyo-lectura">
      <p className="lectura-frase">{resaltar(palabras ?? enunciado)}</p>
      <form className="lectura-escribe" onSubmit={enviar}>
        <label>
          <span>Escribe tu respuesta</span>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} disabled={bloqueado} autoComplete="off" maxLength={40} aria-describedby={aviso ? "lectura-aviso" : undefined} />
        </label>
        <button className="boton" type="submit" disabled={bloqueado || !texto.trim()}><Icono nombre="check" tam={18} /> Responder</button>
      </form>
      {aviso && <p className="suave" id="lectura-aviso" role="status" style={{ textAlign: "center", margin: 0 }}>{aviso}</p>}
    </div>
  );
}
