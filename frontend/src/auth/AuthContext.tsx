import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { alPerderSesion, api, fijarToken, refrescar } from "../api/cliente";
import type { Usuario } from "../api/tipos";

type Estado = "cargando" | "anonimo" | "autenticado";

interface Contexto {
  estado: Estado;
  usuario: Usuario | null;
  entrar(email: string, password: string): Promise<void>;
  /** Si el servidor exige confirmar el correo, no abre sesión todavía. */
  registrar(email: string, password: string, aceptaTerminos: boolean): Promise<{ necesitaVerificacion: boolean }>;
  verificarEmail(email: string, codigo: string): Promise<void>;
  reenviarCodigo(email: string): Promise<void>;
  olvidePassword(email: string): Promise<void>;
  restablecerPassword(email: string, codigo: string, nuevaPassword: string): Promise<void>;
  entrarConGoogle(credential: string, aceptaTerminos: boolean): Promise<void>;
  salir(): Promise<void>;
  salirDeTodo(): Promise<void>;
}

const Ctx = createContext<Contexto | null>(null);

interface RespuestaToken {
  access_token: string;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>("cargando");
  const [usuario, setUsuario] = useState<Usuario | null>(null);

  const cargarUsuario = useCallback(async () => {
    setUsuario(await api<Usuario>("/auth/yo"));
    setEstado("autenticado");
  }, []);

  // Al abrir la aplicación: si hay cookie de refresco válida, se recupera la sesión
  useEffect(() => {
    (async () => {
      try {
        if (await refrescar()) {
          await cargarUsuario();
          return;
        }
      } catch {
        /* sin sesión */
      }
      setEstado("anonimo");
    })();
  }, [cargarUsuario]);

  useEffect(
    () =>
      alPerderSesion(() => {
        setUsuario(null);
        setEstado("anonimo");
      }),
    [],
  );

  const valor = useMemo<Contexto>(() => {
    async function abrirSesion(r: RespuestaToken) {
      fijarToken(r.access_token);
      await cargarUsuario();
    }
    return {
      estado,
      usuario,
      async entrar(email, password) {
        await abrirSesion(await api<RespuestaToken>("/auth/login", { cuerpo: { email, password }, sinAuth: true }));
      },
      async registrar(email, password, aceptaTerminos) {
        const r = await api<{ access_token: string | null; necesita_verificacion: boolean }>("/auth/registro", {
          cuerpo: { email, password, acepta_terminos: aceptaTerminos },
          sinAuth: true,
        });
        if (r.necesita_verificacion || !r.access_token) return { necesitaVerificacion: true };
        await abrirSesion({ access_token: r.access_token });
        return { necesitaVerificacion: false };
      },
      async verificarEmail(email, codigo) {
        await abrirSesion(await api<RespuestaToken>("/auth/verificar-email", { cuerpo: { email, codigo }, sinAuth: true }));
      },
      async reenviarCodigo(email) {
        await api("/auth/verificar-email/reenviar", { cuerpo: { email }, sinAuth: true });
      },
      async olvidePassword(email) {
        await api("/auth/olvide-password", { cuerpo: { email }, sinAuth: true });
      },
      async restablecerPassword(email, codigo, nuevaPassword) {
        await api("/auth/restablecer-password", {
          cuerpo: { email, codigo, nueva_password: nuevaPassword },
          sinAuth: true,
        });
      },
      async entrarConGoogle(credential, aceptaTerminos) {
        await abrirSesion(
          await api<RespuestaToken>("/auth/google", {
            cuerpo: { credential, acepta_terminos: aceptaTerminos },
            sinAuth: true,
          }),
        );
      },
      async salir() {
        await api("/auth/logout", { metodo: "POST", sinAuth: true }).catch(() => undefined);
        fijarToken(null);
        setUsuario(null);
        setEstado("anonimo");
      },
      async salirDeTodo() {
        await api("/auth/logout-todo", { metodo: "POST" }).catch(() => undefined);
        fijarToken(null);
        setUsuario(null);
        setEstado("anonimo");
      },
    };
  }, [estado, usuario, cargarUsuario]);

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useAuth(): Contexto {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth fuera de AuthProvider");
  return c;
}