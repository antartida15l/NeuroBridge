/** Marca de NeuroBridge: un puente (arco) que une al niño con quienes lo acompañan, y una chispa de progreso. */
export function Emblema({ tam = 40 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 64 64" role="img" aria-label="NeuroBridge" focusable="false">
      <defs>
        <linearGradient id="nb-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2F5BEA" />
          <stop offset="1" stopColor="#12B5A6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#nb-g)" />
      <path d="M11 47 Q32 6 53 47" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M21 34.5 V47 M32 26 V47 M43 34.5 V47" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".9" />
      <path d="M8 49.5 H56" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" />
      <path d="M32 7.5 L34.2 13.3 L40 15.5 L34.2 17.7 L32 23.5 L29.8 17.7 L24 15.5 L29.8 13.3 Z" fill="#FFB020" />
    </svg>
  );
}

interface Props {
  /** "claro" = texto blanco, para fondos de color. */
  tono?: "oscuro" | "claro";
  tam?: number;
  lema?: boolean;
}

export default function Logo({ tono = "oscuro", tam = 40, lema = false }: Props) {
  return (
    <span className={`logo logo-${tono}`} style={{ ["--logo-tam" as string]: `${tam}px` }}>
      <Emblema tam={tam} />
      <span className="logo-texto">
        <span className="logo-nombre">
          <b>Neuro</b>Bridge
        </span>
        {lema && <span className="logo-lema">Aprender a tu ritmo, con apoyo</span>}
      </span>
    </span>
  );
}
