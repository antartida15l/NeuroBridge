import type { ReactNode } from "react";

/** Markdown mínimo de la guía: **negrita**, *cursiva*, viñetas («- », «* », «• ») y listas «1. ».
 * Arma elementos de React (nunca HTML crudo), así que un texto de la IA no puede inyectar nada. */

type Bloque =
  | { tipo: "p"; texto: string }
  | { tipo: "ul"; items: string[] }
  | { tipo: "ol"; items: string[] };

const VINETA = /^\s*[-*•·]\s+(.*)$/;
const NUMERO = /^\s*\d{1,2}[.)]\s+(.*)$/;
const TITULO = /^\s{0,3}#{1,6}\s+(.*?)\s*#*$/;

export function bloques(texto: string): Bloque[] {
  const salida: Bloque[] = [];
  for (const cruda of texto.replace(/\r\n/g, "\n").split("\n")) {
    const linea = cruda.trimEnd();
    if (!linea.trim()) continue;
    const v = VINETA.exec(linea);
    const n = v ? null : NUMERO.exec(linea);
    const ultimo = salida[salida.length - 1];
    if (v) {
      if (ultimo?.tipo === "ul") ultimo.items.push(v[1]);
      else salida.push({ tipo: "ul", items: [v[1]] });
    } else if (n) {
      if (ultimo?.tipo === "ol") ultimo.items.push(n[1]);
      else salida.push({ tipo: "ol", items: [n[1]] });
    } else {
      const t = TITULO.exec(linea);
      salida.push({ tipo: "p", texto: t ? `**${t[1]}**` : linea.trim() });
    }
  }
  return salida;
}

/** **negrita** y *cursiva* dentro de una línea. Lo que no cierra se muestra tal cual. */
export function enLinea(texto: string): ReactNode[] {
  const partes: ReactNode[] = [];
  const patron = /\*\*(.+?)\*\*|\*([^*\s][^*]*?)\*|_([^_\s][^_]*?)_/g;
  let desde = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = patron.exec(texto))) {
    if (m.index > desde) partes.push(texto.slice(desde, m.index));
    if (m[1] !== undefined) partes.push(<strong key={k++}>{m[1]}</strong>);
    else partes.push(<em key={k++}>{m[2] ?? m[3]}</em>);
    desde = m.index + m[0].length;
  }
  if (desde < texto.length) partes.push(texto.slice(desde));
  return partes;
}

export default function TextoGuia({ texto }: { texto: string }) {
  return (
    <div className="gc-texto">
      {bloques(texto).map((b, i) => {
        if (b.tipo === "p") return <p key={i}>{enLinea(b.texto)}</p>;
        const items = b.items.map((it, j) => <li key={j}>{enLinea(it)}</li>);
        return b.tipo === "ul" ? <ul key={i}>{items}</ul> : <ol key={i}>{items}</ol>;
      })}
    </div>
  );
}
