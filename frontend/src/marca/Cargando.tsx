import { Emblema } from "./Logo";

interface Props {
  /** «linea»: indicador pequeño junto a un texto. «pantalla»: toda la pantalla con la marca.
   *  «tarjetas» / «filas»: esqueletos con la forma de lo que viene. */
  variante?: "linea" | "pantalla" | "tarjetas" | "filas";
  texto?: string;
  /** Cuántas tarjetas o filas de esqueleto. */
  cuantas?: number;
}

/**
 * Estado de carga que se nota vivo (nunca un texto quieto que parezca congelado).
 * Siempre anuncia el texto a los lectores de pantalla; los esqueletos se ocultan para ellos.
 * Con «reducir movimiento» el brillo se detiene, pero la forma sigue visible.
 */
export default function Cargando({ variante = "linea", texto = "Cargando…", cuantas = 3 }: Props) {
  if (variante === "pantalla") {
    return (
      <div className="carga-pantalla" role="status" aria-live="polite">
        <div className="carga-emblema"><Emblema tam={64} /></div>
        <div className="carga-barra" aria-hidden="true"><span /></div>
        <p className="carga-texto">{texto}</p>
      </div>
    );
  }
  if (variante === "tarjetas" || variante === "filas") {
    return (
      <div className={`esq esq-${variante}`} role="status" aria-live="polite">
        <span className="sr-only">{texto}</span>
        {Array.from({ length: cuantas }, (_, i) => (
          <div key={i} className="esq-item" aria-hidden="true" style={{ animationDelay: `${i * 80}ms` }}>
            <span className="esq-bloque esq-ico" />
            <span className="esq-lineas">
              <span className="esq-bloque esq-l1" />
              <span className="esq-bloque esq-l2" />
            </span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <p className="carga-linea" role="status" aria-live="polite">
      <span className="carga-puntos" aria-hidden="true"><i /><i /><i /></span>
      {texto}
    </p>
  );
}
