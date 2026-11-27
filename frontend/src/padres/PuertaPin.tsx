import { useState,useEffect, type FormEvent } from "react";
import { ApiError, api, guardarZona } from "../api/cliente";
import { useAuth } from "../auth/AuthContext";
import type { Usuario } from "../api/tipos";
import { Icono } from "../marca/Iconos";

interface Props {
  onAbierta: () => void;
}

export default function PuertaPin({ onAbierta }: Props) {
  const { usuario } = useAuth();
  // Las cuentas creadas con Google no tienen contraseña: no se les pide para crear el PIN
  const pideContraseña = usuario?.tiene_password !== false;
  const [modo, setModo] = useState<"verificar" | "crear">("verificar");
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  
    // Familia nueva: se le pide crear el PIN desde el primer momento, en vez de fallar y pedirlo de nuevo.
  useEffect(() => {
    let vivo = true;
    api<Usuario>("/auth/yo").then((u) => vivo && u.tiene_pin === false && setModo("crear"), () => undefined);
    return () => {
      vivo = false;
    };
  }, []);
  async function verificar(): Promise<boolean> {
    try {
      const r = await api<{ zona_token: string; expira_en_min: number }>("/auth/pin/verificar", { cuerpo: { pin } });
      guardarZona(r.zona_token, r.expira_en_min);
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setModo("crear");
        setError("Aún no tienes un PIN. Créalo para proteger esta zona.");
      } else if (e instanceof ApiError && e.status === 403) setError("PIN incorrecto.");
      else if (e instanceof ApiError && e.status === 423) setError("Demasiados intentos. Espera unos minutos y vuelve a probar.");
      else setError(e instanceof Error ? e.message : "No se pudo verificar el PIN");
      return false;
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setOcupado(true);
    try {
      if (modo === "crear") {
        try {
          await api("/auth/pin", { metodo: "PUT", cuerpo: { pin, password: pideContraseña ? password : undefined } });
        } catch (err) {
          setError(err instanceof ApiError && err.status === 403 ? "La contraseña no es correcta." : err instanceof Error ? err.message : "No se pudo guardar el PIN");
          return;
        }
      }
      if (await verificar()) onAbierta();
    } finally {
      setOcupado(false);
      setPin("");
    }
  }

  return (
    <main className="contenedor estrecho puerta-pin">
      <span className="puerta-pin-ico" aria-hidden="true"><Icono nombre="candado" tam={26} /></span>
      <h1>Zona de padres</h1>
      <p className="suave">
        {modo === "verificar"
          ? "Escribe tu PIN para continuar. Así los niños no pueden entrar aquí."
          : pideContraseña
            ? "Elige un PIN de 4 a 6 números y confirma con tu contraseña."
            : "Elige un PIN de 4 a 6 números. Lo pediremos cada vez que se entre a esta zona."}
      </p>
      <form className="tarjeta" onSubmit={enviar}>
        <label htmlFor="pin">PIN</label>
        <input id="pin" className="puerta-pin-campo" type="password" inputMode="numeric" pattern="\d{4,6}" maxLength={6} autoComplete="off" required value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
        {modo === "crear" && pideContraseña && (
          <>
            <label htmlFor="pw">Contraseña de la cuenta</label>
            <input id="pw" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton puerta-pin-entrar" type="submit" disabled={ocupado || pin.length < 4}>
          {modo === "crear" ? "Crear PIN y entrar" : "Entrar"}
        </button>
      </form>
      <p className="puerta-pin-nota"><Icono nombre="permisos" tam={14} /> Se cierra sola tras unos minutos sin uso.</p>
    </main>
  );
}