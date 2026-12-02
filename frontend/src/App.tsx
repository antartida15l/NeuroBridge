import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import Cabecera from "./Cabecera";
import ElegirActividad from "./ninos/ElegirActividad";
import SeleccionNino from "./ninos/SeleccionNino";
import ErrorBoundary from "./ErrorBoundary";
import Entrada from "./auth/Entrada";
import ExigirPermisos from "./padres/ExigirPermisos";
import Cargando from "./marca/Cargando";
import { AvisoAlEntrar } from "./marca/AvisoDemo";
import { Confirmaciones } from "./marca/Confirmar";

// Vistas pesadas: se descargan solo cuando se abren (la primera pantalla aparece antes).
// La sesión trae la cámara y la IA; las zonas de adultos traen gráficos, chat y supervisión.
const CuentaAdmin = lazy(() => import("./auth/CuentaAdmin"));
const PortalEspecialista = lazy(() => import("./especialista/PortalEspecialista"));
const Laboratorio = lazy(() => import("./laboratorio/Laboratorio"));
const ZonaPadres = lazy(() => import("./padres/ZonaPadres"));
const PantallaSesion = lazy(() => import("./sesion/PantallaSesion"));
const AlbumNino = lazy(() => import("./aprendizaje/AlbumNino"));

/** Pantallas de padres e hijos. Cada rol tiene su sitio: no se muestra "Sin permiso" a quien entra por la puerta equivocada. */
function RutaPadre() {
  const { estado, usuario } = useAuth();
  if (estado === "cargando") return <Cargando variante="pantalla" />;
  if (estado === "anonimo") return <Navigate to="/entrar" replace />;
  if (usuario?.rol === "especialista") return <Navigate to="/especialista" replace />;
  if (usuario?.rol === "admin") return <CuentaAdmin />;
  return <ExigirPermisos><Outlet /></ExigirPermisos>;
}

function RutaEspecialista() {
  const { estado, usuario } = useAuth();
  if (estado === "cargando") return <Cargando variante="pantalla" />;
  if (estado === "anonimo") return <Navigate to="/entrar" replace />;
  if (usuario?.rol !== "especialista") return <Navigate to="/" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <ErrorBoundary>
        <Suspense fallback={<Cargando variante="pantalla" />}>
        <Routes>
          <Route path="/entrar" element={<Entrada />} />
          <Route path="/laboratorio" element={<Laboratorio />} />
          <Route element={<RutaEspecialista />}>
            <Route path="/especialista" element={<PortalEspecialista />} />
          </Route>
          <Route element={<RutaPadre />}>
            <Route path="/sesion/:ninoId" element={<PantallaSesion />} />
            <Route path="/album/:ninoId" element={<AlbumNino />} />
            <Route element={<Cabecera />}>
              <Route path="/" element={<SeleccionNino />} />
              <Route path="/jugar/:ninoId" element={<ElegirActividad />} />
              <Route path="/padres" element={<ZonaPadres />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
        {/* Aviso preventivo de la demo: aparece al entrar a una cuenta (una vez por sesión) */}
        <AvisoAlEntrar />
        <Confirmaciones />
        </ErrorBoundary>
      </AuthProvider>
    </BrowserRouter>
  );
}
