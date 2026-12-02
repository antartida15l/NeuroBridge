import { useState, type ChangeEvent } from "react";
import { Icono } from "../marca/Iconos";
import { guardarMiMundo, leerMiMundo, MAX_FOTOS, prepararFoto, type FotoPropia } from "../aprendizaje/miMundo";

/**
 * La familia arma «Mi casa» con fotos propias (mascota, juguetes, objetos). Se guardan SOLO en este
 * dispositivo y se rechazan las fotos donde aparece una persona.
 */
export default function MiMundoEditor({ ninoId, nombre }: { ninoId: string; nombre: string }) {
  const [fotos, setFotos] = useState<FotoPropia[]>(() => leerMiMundo(ninoId));
  const [nueva, setNueva] = useState<string | null>(null);
  const [singular, setSingular] = useState("");
  const [plural, setPlural] = useState("");
  const [estado, setEstado] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const elegir = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setOcupado(true);
    setEstado("Revisando la foto en este dispositivo…");
    try {
      setNueva(await prepararFoto(f));
      setEstado(null);
    } catch (err) {
      setEstado(err instanceof Error ? err.message : "No se pudo usar la foto.");
    } finally {
      setOcupado(false);
    }
  };

  const agregar = () => {
    if (!nueva || !singular.trim()) return;
    const s = singular.trim().toLowerCase();
    const lista = [...fotos, { clave: `propia${Date.now()}`, singular: s, plural: plural.trim().toLowerCase() || `${s}s`, datos: nueva }];
    try {
      guardarMiMundo(ninoId, lista);
      setFotos(lista);
      setNueva(null);
      setSingular("");
      setPlural("");
      setEstado(`Listo: ${nombre} verá «Mi casa» al elegir su mundo en este dispositivo.`);
    } catch {
      setEstado("No hay espacio en este navegador para más fotos.");
    }
  };

  const quitar = (clave: string) => {
    const lista = fotos.filter((f) => f.clave !== clave);
    guardarMiMundo(ninoId, lista);
    setFotos(lista);
  };

  return (
    <div className="mimundo" data-testid="mi-mundo">
      <h4>Mi casa: fotos propias</h4>
      <p className="suave">Su mascota, sus juguetes o su pelota, para contar con cosas que conoce. <strong>Las fotos no salen de este dispositivo</strong> y no se aceptan fotos con personas.</p>
      {fotos.length > 0 && (
        <ul className="mimundo-lista">
          {fotos.map((f) => (
            <li key={f.clave}>
              <img src={f.datos} alt="" />
              <span>{f.singular}</span>
              <button type="button" className="boton fantasma pequeno icono-solo" aria-label={`Quitar ${f.singular}`} onClick={() => quitar(f.clave)}><Icono nombre="basura" tam={15} /></button>
            </li>
          ))}
        </ul>
      )}
      {nueva ? (
        <div className="mimundo-nueva">
          <img src={nueva} alt="Foto elegida" />
          <label>¿Qué es? (una)
            <input value={singular} maxLength={24} placeholder="Ej.: pelota" onChange={(e) => setSingular(e.target.value.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]/g, ""))} />
          </label>
          <label>Varias
            <input value={plural} maxLength={26} placeholder="Ej.: pelotas" onChange={(e) => setPlural(e.target.value.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]/g, ""))} />
          </label>
          <button className="boton" type="button" disabled={!singular.trim()} onClick={agregar}><Icono nombre="check" tam={16} /> Agregar</button>
          <button className="boton secundario" type="button" onClick={() => setNueva(null)}>Cancelar</button>
        </div>
      ) : (
        fotos.length < MAX_FOTOS && (
          <label className="boton secundario mimundo-subir">
            <Icono nombre="camara" tam={16} /> {ocupado ? "Revisando…" : "Elegir una foto"}
            <input type="file" accept="image/*" onChange={(e) => void elegir(e)} disabled={ocupado} className="sr-only" />
          </label>
        )
      )}
      {estado && <p className="suave" role="status">{estado}</p>}
    </div>
  );
}
