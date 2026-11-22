/** Línea pequeña de atención (0 a 1) de los últimos minutos. */
export default function Linea({ valores, alto = 44, etiqueta }: { valores: (number | null)[]; alto?: number; etiqueta: string }) {
  const ancho = 240;
  const pts = valores.map((v, i) => (v === null ? null : [valores.length < 2 ? 0 : (i / (valores.length - 1)) * ancho, alto - 4 - v * (alto - 8)]));
  const tramos: string[] = [];
  let actual: string[] = [];
  for (const p of pts) {
    if (p) actual.push(`${p[0].toFixed(1)},${p[1].toFixed(1)}`);
    else if (actual.length) {
      tramos.push(actual.join(" "));
      actual = [];
    }
  }
  if (actual.length) tramos.push(actual.join(" "));
  const ultimo = [...pts].reverse().find(Boolean);
  return (
    <svg className="linea-atencion" viewBox={`0 0 ${ancho} ${alto}`} preserveAspectRatio="none" style={{ height: alto }} role="img" aria-label={etiqueta}>
      <line x1="0" x2={ancho} y1={alto - 4 - 0.5 * (alto - 8)} y2={alto - 4 - 0.5 * (alto - 8)} className="linea-guia" />
      {tramos.map((t, i) => (
        <polyline key={i} points={t} className="linea-trazo" vectorEffect="non-scaling-stroke" />
      ))}
      
    </svg>
  );
}
