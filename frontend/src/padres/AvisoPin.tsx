import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/cliente";
import type { Usuario } from "../api/tipos";
import { Icono } from "../marca/Iconos";

/**
 * Aviso para la familia que aún no creó su PIN. Sin PIN, la Zona de padres queda sin candado:
 * quien use este equipo primero (también un niño) podría crearlo y quedarse con el control.
 * Se consulta /auth/yo al montar para no mostrar un estado viejo después de crear el PIN.
 */
export default function AvisoPin() {
  const [sinPin, setSinPin] = useState(false);

  useEffect(() => {
    let vivo = true;
    api<Usuario>("/auth/yo").then((u) => vivo && setSinPin(u.tiene_pin === false), () => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  if (!sinPin) return null;
  return (
    <section className="aviso-pin" role="status" aria-labelledby="aviso-pin-titulo">
      <span className="aviso-pin-ico" aria-hidden="true">
        <Icono nombre="candado" tam={22} />
      </span>
      <div className="aviso-pin-texto">
        <h2 id="aviso-pin-titulo">Falta crear el PIN de la Zona de padres</h2>
        <p>
          El PIN protege los reportes, los permisos y los perfiles. Créalo ahora: mientras no exista, quien use este
          equipo podría crearlo primero.
        </p>
      </div>
      <Link className="boton" to="/padres">
        <Icono nombre="permisos" tam={18} /> Crear PIN
      </Link>
    </section>
  );
}
