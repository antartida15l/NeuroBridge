import { useCallback, useEffect, useState } from "react";
import { api } from "../api/cliente";
import { useAuth } from "../auth/AuthContext";
import VistaAprendizaje, { type Historial } from "../aprendizaje/VistaAprendizaje";
import Cargando from "../marca/Cargando";

/** El especialista ve el historial de aprendizaje (según el alcance que dio la familia) y deja sus conclusiones. */
export default function AprendizajeEspecialista({ ninoId, dias }: { ninoId: string; dias: number }) {
  const { usuario } = useAuth();
  const [h, setH] = useState<Historial | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(() => {
    setError(null);
    setCargando(true);
    api<Historial>(`/especialista/aprendizaje/ninos/${ninoId}?dias=${Math.min(90, dias)}`)
      .then(setH, (e) => setError(e.status === 404 ? "Ya no tienes acceso: la familia lo quitó o venció." : e.message))
      .finally(() => setCargando(false));
  }, [ninoId, dias]);
  useEffect(cargar, [cargar]);

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!h) return cargando ? <Cargando variante="tarjetas" cuantas={4} texto="Preparando el historial…" /> : null;
  return (
    <div className={cargando ? "anim cargando-suave" : "anim"} aria-busy={cargando}>
      <VistaAprendizaje
        h={h}
        rol="especialista"
        idPropio={(n) => n.autor_rol === "especialista" && n.autor === usuario?.email}
        onNota={async (n) => {
          await api(`/especialista/aprendizaje/ninos/${ninoId}/notas`, { cuerpo: n });
          cargar();
        }}
        onBorrar={async (id) => {
          await api(`/especialista/aprendizaje/ninos/${ninoId}/notas/${id}`, { metodo: "DELETE" });
          cargar();
        }}
      />
    </div>
  );
}
