import { useEffect, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { ApiError } from "../api/cliente";
import { GOOGLE_CLIENT_ID } from "../config";
import { useAuth } from "./AuthContext";
import BotonGoogle from "./BotonGoogle";

type Vista = "entrar" | "registro" | "verificar" | "olvide" | "restablecer";

const ESPERA_REENVIO_S = 60;

export default function PantallaAuth() {
  const auth = useAuth();
  const [vista, setVista] = useState<Vista>("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [nueva, setNueva] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [espera, setEspera] = useState(0); // segundos que faltan para poder pedir otro código

  useEffect(() => {
    if (espera <= 0) return;
    const id = window.setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [espera]);

  if (auth.estado === "autenticado") return <Navigate to="/" replace />;

  function ir(v: Vista, aviso: string | null = null) {
    setVista(v);
    setError(null);
    setInfo(aviso);
    setCodigo("");
  }

  async function ejecutar(accion: () => Promise<void>) {
    setError(null);
    setOcupado(true);
    try {
      await accion();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo completar la operación");
    } finally {
      setOcupado(false);
    }
  }

  const enviarEntrar = (e: FormEvent) => {
    e.preventDefault();
    void ejecutar(async () => {
      try {
        await auth.entrar(email, password);
      } catch (err) {
        if (err instanceof ApiError && err.codigo === "email_no_verificado") {
          ir("verificar", "Falta confirmar tu correo. Si no tienes el código, pide uno nuevo.");
          setEspera(0);
          return;
        }
        throw err;
      }
    });
  };

  const enviarRegistro = (e: FormEvent) => {
    e.preventDefault();
    void ejecutar(async () => {
      const r = await auth.registrar(email, password, acepta);
      if (r.necesitaVerificacion) {
        ir("verificar", `Te enviamos un código de 6 dígitos a ${email}. Escríbelo aquí para confirmar tu correo.`);
        setEspera(ESPERA_REENVIO_S);
      }
    });
  };

  const enviarCodigo = (e: FormEvent) => {
    e.preventDefault();
    void ejecutar(() => auth.verificarEmail(email, codigo));
  };

  const reenviar = () =>
    void ejecutar(async () => {
      await auth.reenviarCodigo(email);
      setInfo("Si falta confirmar ese correo, te enviamos un código nuevo.");
      setEspera(ESPERA_REENVIO_S);
    });

  const enviarOlvide = (e: FormEvent) => {
    e.preventDefault();
    void ejecutar(async () => {
      await auth.olvidePassword(email);
      ir("restablecer", "Si el correo está registrado, te enviamos un código. Escríbelo abajo con tu nueva contraseña.");
      setEspera(ESPERA_REENVIO_S);
    });
  };

  const pedirOtroCodigo = () =>
    void ejecutar(async () => {
      await auth.olvidePassword(email);
      setInfo("Si el correo está registrado, te enviamos un código nuevo.");
      setEspera(ESPERA_REENVIO_S);
    });

  const enviarRestablecer = (e: FormEvent) => {
    e.preventDefault();
    void ejecutar(async () => {
      await auth.restablecerPassword(email, codigo, nueva);
      setPassword("");
      setNueva("");
      ir("entrar", "Listo: cambiaste tu contraseña. Ya puedes entrar con la nueva.");
    });
  };

  const conGoogle = (credential: string) =>
    void ejecutar(async () => {
      try {
        await auth.entrarConGoogle(credential, acepta);
      } catch (err) {
        if (err instanceof ApiError && err.codigo === "terminos_requeridos") {
          setVista("registro");
          setError("Para crear tu cuenta con Google, acepta los términos de abajo y vuelve a pulsar el botón de Google.");
          return;
        }
        throw err;
      }
    });

  const campoCorreo = (
    <>
      <label htmlFor="email">Correo</label>
      <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
    </>
  );
  const mensajes = (
    <>
      {info && <p className="exito" role="status">{info}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
  const enlace = (texto: string, destino: Vista) => (
    <button type="button" className="boton secundario pequeno" onClick={() => ir(destino)}>{texto}</button>
  );
  const google = GOOGLE_CLIENT_ID && (
    <>
      <p className="suave" style={{ textAlign: "center" }}>o</p>
      <BotonGoogle onCredential={conGoogle} />
    </>
  );

  return (
    <main className="contenedor estrecho">
      <h1>NeuroBridge</h1>
      <p className="suave">Aprender a tu ritmo, con apoyo.</p>

      {(vista === "entrar" || vista === "registro") && (
        <>
          <div className="pestanas" role="tablist">
            <button role="tab" aria-selected={vista === "entrar"} className={`boton pestana ${vista === "entrar" ? "" : "secundario"}`} onClick={() => ir("entrar")}>
              Entrar
            </button>
            <button role="tab" aria-selected={vista === "registro"} className={`boton pestana ${vista === "registro" ? "" : "secundario"}`} onClick={() => ir("registro")}>
              Crear cuenta
            </button>
          </div>
          <form className="tarjeta" onSubmit={vista === "entrar" ? enviarEntrar : enviarRegistro}>
            {campoCorreo}
            <label htmlFor="password">Contraseña</label>
            <input
              id="password"
              type="password"
              autoComplete={vista === "entrar" ? "current-password" : "new-password"}
              required
              minLength={vista === "registro" ? 10 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {vista === "registro" && (
              <>
                <p className="suave">Mínimo 10 caracteres. Te enviaremos un código para confirmar tu correo.</p>
                <label className="fila">
                  <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
                  <span>Acepto los términos de uso y el tratamiento de datos personales de mi hijo o hija.</span>
                </label>
                <p className="suave">(Textos legales pendientes de validación por un abogado.)</p>
              </>
            )}
            {mensajes}
            <p>
              <button className="boton" type="submit" disabled={ocupado || (vista === "registro" && !acepta)}>
                {ocupado ? "Un momento…" : vista === "entrar" ? "Entrar" : "Crear cuenta"}
              </button>
            </p>
            {vista === "entrar" && <p>{enlace("Olvidé mi contraseña", "olvide")}</p>}
            {google}
          </form>
        </>
      )}

      {vista === "verificar" && (
        <form className="tarjeta" onSubmit={enviarCodigo}>
          <h2>Confirma tu correo</h2>
          {campoCorreo}
          <label htmlFor="codigo">Código de 6 dígitos</label>
          <input id="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} />
          {mensajes}
          <p className="fila">
            <button className="boton" type="submit" disabled={ocupado || codigo.length !== 6}>Confirmar</button>
            <button type="button" className="boton secundario" disabled={ocupado || espera > 0 || !email} onClick={reenviar}>
              {espera > 0 ? `Reenviar código (${espera} s)` : "Enviarme un código"}
            </button>
          </p>
          <p>{enlace("Volver", "entrar")}</p>
        </form>
      )}

      {vista === "olvide" && (
        <form className="tarjeta" onSubmit={enviarOlvide}>
          <h2>Recuperar contraseña</h2>
          <p className="suave">Escribe tu correo y te enviaremos un código para elegir una contraseña nueva.</p>
          {campoCorreo}
          {mensajes}
          <p className="fila">
            <button className="boton" type="submit" disabled={ocupado}>Enviar código</button>
            {enlace("Volver", "entrar")}
          </p>
        </form>
      )}

      {vista === "restablecer" && (
        <form className="tarjeta" onSubmit={enviarRestablecer}>
          <h2>Elige una contraseña nueva</h2>
          {campoCorreo}
          <label htmlFor="codigo-r">Código de 6 dígitos</label>
          <input id="codigo-r" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} />
          <label htmlFor="nueva">Contraseña nueva (mínimo 10 caracteres)</label>
          <input id="nueva" type="password" autoComplete="new-password" required minLength={10} value={nueva} onChange={(e) => setNueva(e.target.value)} />
          {mensajes}
          <p className="fila">
            <button className="boton" type="submit" disabled={ocupado || codigo.length !== 6}>Cambiar contraseña</button>
            <button type="button" className="boton secundario" disabled={ocupado || espera > 0 || !email} onClick={pedirOtroCodigo}>
              {espera > 0 ? `Pedir otro código (${espera} s)` : "Pedir otro código"}
            </button>
          </p>
          <p>{enlace("Volver", "entrar")}</p>
        </form>
      )}
    </main>
  );
}