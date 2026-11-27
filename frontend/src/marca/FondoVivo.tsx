import Particulas from "./Particulas";

/**
 * Fondo animado para las vistas de adultos (zona de padres, especialista, administración).
 * - Luces de color (aurora) que se desplazan despacio y una red de partículas que sigue al mouse;
 *   al hacer clic sale una onda.
 * - Queda fijo detrás de todo y no recibe clics.
 * - NO se usa en la zona del niño: allí el fondo es tranquilo y en la sesión, quieto.
 * - Con «reducir movimiento» queda como imagen fija.
 */
export default function FondoVivo() {
  return (
    <div className="fondo-vivo" aria-hidden="true">
      <span className="fv-luz fv-1" />
      <span className="fv-luz fv-2" />
      <span className="fv-luz fv-3" />
      <span className="fv-luz fv-4" />
      <Particulas
        ventana
        densidad={0.75}
        distancia={150}
        velocidad={0.28}
        colores={["#2f5bea", "#12b5a6", "#7c5cfa", "#ffb020"]}
        linea="47,91,234"
        opacidadLinea={0.26}
      />
      <span className="fv-grano" />
    </div>
  );
}
