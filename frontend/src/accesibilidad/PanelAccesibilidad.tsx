import { useEffect, useRef, useState } from "react";
import { Icono } from "../marca/Iconos";
import { aplicar, cargar, guardar, type Preferencias, type Tamano } from "./preferencias";
import { callar, hablar, vozDisponible } from "./voz";

const TAMANOS: { id: Tamano; texto: string }[] = [
  { id: "normal", texto: "A" },
  { id: "grande", texto: "A+" },
  { id: "muy_grande", texto: "A++" },
];

/** Estado compartido por toda la aplicación (un solo origen de verdad: <html> + localStorage). */
export function usePreferencias(): [Preferencias, (p: Partial<Preferencias>) => void] {
  const [p, setP] = useState<Preferencias>(cargar);
  useEffect(() => {
    const alCambiar = () => setP(cargar());
    window.addEventListener("nb-accesibilidad", alCambiar);
    return () => window.removeEventListener("nb-accesibilidad", alCambiar);
  }, []);
  const cambiar = (parte: Partial<Preferencias>) => {
    const nuevo = { ...cargar(), ...parte };
    guardar(nuevo);
    aplicar(nuevo);
    setP(nuevo);
    window.dispatchEvent(new Event("nb-accesibilidad"));
  };
  return [p, cambiar];
}

/** Botón "Aa" con un panel de ajustes: tamaño de letra, alto contraste, letra espaciada y lectura en voz alta. */
export default function PanelAccesibilidad() {
  const [abierto, setAbierto] = useState(false);
  const [p, cambiar] = usePreferencias();
  const [hayVoz, setHayVoz] = useState<boolean | null>(null);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (abierto && hayVoz === null) void vozDisponible().then(setHayVoz);
  }, [abierto, hayVoz]);

  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [abierto]);

  return (
    <>
      <button
        ref={boton}
        className="boton secundario pequeno"
        aria-label="Accesibilidad: tamaño de letra, contraste y voz"
        aria-expanded={abierto}
        aria-controls="panel-accesibilidad"
        onClick={() => setAbierto((a) => !a)}
        data-testid="abrir-accesibilidad"
      >
        Aa
      </button>
      {abierto && (
        <div id="panel-accesibilidad" className="panel-accesibilidad tarjeta" role="dialog" aria-label="Accesibilidad" data-testid="panel-accesibilidad">
          <h2 style={{ marginTop: 0 }}>Accesibilidad</h2>
          <p className="suave">Estos ajustes se guardan solo en este dispositivo.</p>

          <div role="group" aria-label="Tamaño de letra" className="fila">
            {TAMANOS.map((t) => (
              <button
                key={t.id}
                className={`boton pequeno ${p.tamano === t.id ? "" : "secundario"}`}
                aria-pressed={p.tamano === t.id}
                onClick={() => cambiar({ tamano: t.id })}
              >
                {t.texto}
              </button>
            ))}
          </div>

          <label className="fila">
            <input type="checkbox" checked={p.altoContraste} onChange={(e) => cambiar({ altoContraste: e.target.checked })} />
            <span>Alto contraste</span>
          </label>
          <label className="fila">
            <input type="checkbox" checked={p.letraEspaciada} onChange={(e) => cambiar({ letraEspaciada: e.target.checked })} />
            <span>Letra más separada (ayuda a leer)</span>
          </label>
          <label className="fila">
            <input
              type="checkbox"
              checked={p.leerAutomatico}
              disabled={hayVoz === false}
              onChange={(e) => {
                cambiar({ leerAutomatico: e.target.checked });
                if (!e.target.checked) callar();
              }}
            />
            <span>Leer las preguntas en voz alta</span>
          </label>
            <label className="fila">
             <input type="checkbox" checked={p.avisosDeVoz} onChange={(e) => cambiar({ avisosDeVoz: e.target.checked })} />
             <span>Avisos con voz si me distraigo</span>
           </label>
          {hayVoz === false && (
            <p className="suave" role="note">
              Este dispositivo no tiene una voz en español instalada, así que la lectura en voz alta no está disponible.
              (Solo usamos voces del propio dispositivo para que el texto no salga a internet.)
            </p>
          )}
          {hayVoz && (
            <button className="boton secundario pequeno" onClick={() => void hablar(["Hola. Así suena la lectura en voz alta."])}>
              <Icono nombre="audio" tam={16} /> Probar la voz
            </button>
          )}
          <p>
            <button className="boton" onClick={() => setAbierto(false)}>Listo</button>
          </p>
        </div>
      )}
    </>
  );
}