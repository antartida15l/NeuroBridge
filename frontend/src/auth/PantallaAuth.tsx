import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { ApiError } from "../api/cliente";
import { GOOGLE_CLIENT_ID } from "../config";
import { Icono, type NombreIcono } from "../marca/Iconos";
import { useAuth } from "./AuthContext";
import BotonGoogle from "./BotonGoogle";
import { claveValida, MINIMO, nivelClave, reglasClave } from "./reglasClave";

type Vista = "entrar" | "registro" | "verificar" | "olvide" | "restablecer";

const ESPERA_REENVIO_S = 60;
// Limpia el aviso que dejaba oculto el botón de Google en versiones anteriores
try {
  sessionStorage.removeItem("nb-google-no-disponible");
} catch {
  /* sin almacenamiento */
}

/** Contraseña con botón para mostrarla u ocultarla (útil en celular). */
function CampoClave({ id, etiqueta, valor, cambiar, nueva, minimo }: { id: string; etiqueta: string; valor: string; cambiar: (v: string) => void; nueva?: boolean; minimo?: number }) {
  const [ver, setVer] = useState(false);
  return (
    <>
      <label htmlFor={id}>{etiqueta}</label>
      <div className="campo-clave">
        <input id={id} type={ver ? "text" : "password"} autoComplete={nueva ? "new-password" : "current-password"} required minLength={minimo} value={valor} onChange={(e) => cambiar(e.target.value)} />
        <button type="button" className="campo-clave-ver" onClick={() => setVer((v) => !v)} aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={ver}>
          <Icono nombre={ver ? "ocultar" : "ojo"} tam={18} />
        </button>
      </div>
    </>
  );
}

/**
 * Requisitos de la contraseña en vivo (la misma regla que aplica el servidor):
 * barra de 4 tramos + lista con ✓ en cada requisito cumplido.
 */
function Fuerza({ clave, email }: { clave: string; email: string }) {
  const nivel = nivelClave(clave, email);
  const reglas = reglasClave(clave, email);
  const texto = ["Elige una contraseña segura", "Débil", "Casi lista", "Segura", "Muy segura"][nivel];
  return (
    <div className={`fuerza fuerza-n${nivel}`}>
      <div className="fuerza-cab">
        <span className="fuerza-barra" aria-hidden="true"><i /><i /><i /><i /></span>
        <span className="fuerza-texto" aria-live="polite">{texto}</span>
      </div>
      <ul className="fuerza-reglas" aria-label="Requisitos de la contraseña">
        {reglas.map((r) => (
          <li key={r.id} className={r.cumple ? "ok" : ""}>
            <span className="fuerza-marca" aria-hidden="true">{r.cumple ? <Icono nombre="check" tam={12} grosor={3} /> : null}</span>
            {r.texto}
            <span className="sr-only">{r.cumple ? ": cumplido" : ": falta"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Código de 6 dígitos: un solo campo (funciona con el autocompletar del celular) que se ve como 6 casillas. */
function CampoCodigo({ id, valor, cambiar }: { id: string; valor: string; cambiar: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <label htmlFor={id}>Código de 6 dígitos</label>
      <div className="codigo" onClick={() => ref.current?.focus()}>
        <input ref={ref} id={id} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={valor} onChange={(e) => cambiar(e.target.value.replace(/\D/g, ""))} />
        <div className="codigo-cajas" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className={i === Math.min(valor.length, 5) ? "actual" : valor[i] ? "lleno" : ""}>{valor[i] ?? ""}</span>
          ))}
        </div>
      </div>
    </>
  );
}

function Cabeza({ ico, titulo, children }: { ico: NombreIcono; titulo: string; children?: ReactNode }) {
  return (
    <div className="auth-cabeza">
      <span className="auth-cabeza-ico"><Icono nombre={ico} tam={24} /></span>
      <h2>{titulo}</h2>
      {children && <p className="suave">{children}</p>}
    </div>
  );
}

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
        // El servidor no tiene configurado Google (error 501): el botón sigue visible, solo se explica
        if (err instanceof ApiError && (err.status === 501 || err.status === 503)) {
          setError("El ingreso con Google no está disponible ahora. Entra con tu correo y contraseña.");
          return;
        }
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
      <div className="campo-ico">
        <Icono nombre="sobre" tam={18} />
        <input id="email" type="email" autoComplete="email" required placeholder="tu@correo.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
    </>
  );
  const mensajes = (
    <>
      {info && <p className="msg-auth ok" role="status"><Icono nombre="check" tam={16} /> {info}</p>}
      {error && <p className="msg-auth mal" role="alert"><Icono nombre="info" tam={16} /> {error}</p>}
    </>
  );
  const volver = (
    <button type="button" className="auth-volver" onClick={() => ir("entrar")}>
      <Icono nombre="atras" tam={16} /> Volver a entrar
    </button>
  );
  const google = GOOGLE_CLIENT_ID && (
    <>
      <p className="auth-o"><span>o</span></p>
      <div className="auth-google"><BotonGoogle onCredential={conGoogle} /></div>
    </>
  );

  return (
    <div className="auth" data-vista={vista}>
      {(vista === "entrar" || vista === "registro") && (
        <>
          <div className="pestanas auth-pestanas" role="tablist" data-activa={vista}>
            <span className="auth-pestanas-marca" aria-hidden="true" />
            <button role="tab" aria-selected={vista === "entrar"} className="pestana" onClick={() => ir("entrar")}>Entrar</button>
            <button role="tab" aria-selected={vista === "registro"} className="pestana" onClick={() => ir("registro")}>Crear cuenta</button>
          </div>
          <form className="auth-form" onSubmit={vista === "entrar" ? enviarEntrar : enviarRegistro} key={vista}>
            {campoCorreo}
            <CampoClave id="password" etiqueta="Contraseña" valor={password} cambiar={setPassword} nueva={vista === "registro"} minimo={vista === "registro" ? MINIMO : undefined} />
            {vista === "entrar" && (
              <div className="auth-olvide">
                <button type="button" className="enlace" onClick={() => ir("olvide")}>Olvidé mi contraseña</button>
              </div>
            )}
            {vista === "registro" && (
              <>
                <Fuerza clave={password} email={email} />
                <label className={`auth-acepto ${acepta ? "si" : ""}`}>
                  <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
                  <span className="auth-acepto-caja" aria-hidden="true"><Icono nombre="check" tam={14} grosor={3} /></span>
                  <span>Acepto los términos de uso y el tratamiento de datos personales de mi hijo o hija.<small>Textos legales pendientes de validación por un abogado.</small></span>
                </label>
              </>
            )}
            {mensajes}
            <button className="boton auth-principal" type="submit" disabled={ocupado || (vista === "registro" && (!acepta || !claveValida(password, email)))}>
              {ocupado ? <><span className="girando" aria-hidden="true" /> Un momento…</> : vista === "entrar" ? "Entrar" : "Crear cuenta"}
            </button>
            {vista === "registro" && <p className="ayuda-campo" style={{ textAlign: "center" }}>Te enviaremos un código para confirmar tu correo.</p>}
            {google}
          </form>
        </>
      )}

      {vista === "verificar" && (
        <form className="auth-form" onSubmit={enviarCodigo}>
          <Cabeza ico="sobre" titulo="Confirma tu correo">Revisa tu bandeja de entrada (y la carpeta de spam).</Cabeza>
          {campoCorreo}
          <CampoCodigo id="codigo" valor={codigo} cambiar={setCodigo} />
          {mensajes}
          <button className="boton auth-principal" type="submit" disabled={ocupado || codigo.length !== 6}>Confirmar</button>
          <button type="button" className="boton secundario auth-secundario" disabled={ocupado || espera > 0 || !email} onClick={reenviar}>
            {espera > 0 ? `Reenviar código (${espera} s)` : "Enviarme un código"}
          </button>
          {volver}
        </form>
      )}

      {vista === "olvide" && (
        <form className="auth-form" onSubmit={enviarOlvide}>
          <Cabeza ico="candado" titulo="Recuperar contraseña">Escribe tu correo y te enviaremos un código para elegir una contraseña nueva.</Cabeza>
          {campoCorreo}
          {mensajes}
          <button className="boton auth-principal" type="submit" disabled={ocupado}>Enviar código</button>
          {volver}
        </form>
      )}

      {vista === "restablecer" && (
        <form className="auth-form" onSubmit={enviarRestablecer}>
          <Cabeza ico="candado" titulo="Elige una contraseña nueva" />
          {campoCorreo}
          <CampoCodigo id="codigo-r" valor={codigo} cambiar={setCodigo} />
          <CampoClave id="nueva" etiqueta="Contraseña nueva" valor={nueva} cambiar={setNueva} nueva minimo={MINIMO} />
          <Fuerza clave={nueva} email={email} />
          {mensajes}
          <button className="boton auth-principal" type="submit" disabled={ocupado || codigo.length !== 6 || !claveValida(nueva, email)}>Cambiar contraseña</button>
          <button type="button" className="boton secundario auth-secundario" disabled={ocupado || espera > 0 || !email} onClick={pedirOtroCodigo}>
            {espera > 0 ? `Pedir otro código (${espera} s)` : "Pedir otro código"}
          </button>
          {volver}
        </form>
      )}
    </div>
  );
}
