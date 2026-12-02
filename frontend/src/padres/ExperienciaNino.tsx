import type { AjusteNino, MundoPref } from "../avisos/preferencias";
import { MUNDO_IDS, MUNDO_INFO, portada, urlFoto, useCatalogo } from "../aprendizaje/mundos";
import MiMundoEditor from "./MiMundoEditor";

/**
 * La familia decide cómo vive el niño sus sesiones: qué mundos de fotos puede elegir (o uno fijo),
 * si tiene compañero, si las animaciones son calmadas y si la dificultad cambia durante la sesión.
 */
export default function ExperienciaNino({ ninoId, nombre, actual, listo, guardar }: {
  ninoId: string;
  nombre: string;
  actual: AjusteNino;
  listo: boolean;
  guardar: (cambio: Partial<AjusteNino>, ok: string) => void;
}) {
  const cat = useCatalogo();
  const permitidos = actual.mundos?.length ? actual.mundos : MUNDO_IDS;

  const alternar = (m: MundoPref) => {
    const sigue = permitidos.includes(m);
    if (sigue && permitidos.length === 1) return; // siempre queda al menos uno
    const nuevos = sigue ? permitidos.filter((x) => x !== m) : [...permitidos, m];
    const fijo = actual.mundo_fijo && !nuevos.includes(actual.mundo_fijo) ? null : actual.mundo_fijo;
    guardar({ mundos: nuevos, mundo_fijo: fijo }, sigue ? `Listo: quitaste el mundo ${MUNDO_INFO[m].nombre}.` : `Listo: ${nombre} puede elegir ${MUNDO_INFO[m].nombre}.`);
  };

  return (
    <div className="exp" data-testid="experiencia-nino">
      <h3 className="av-titulo">Experiencia de {nombre}</h3>
      <p className="suave" style={{ marginTop: -6 }}>Fotos reales de dominio público. {nombre} elige su mundo al empezar, entre los que marques.</p>

      <fieldset className="exp-mundos" disabled={!listo}>
        <legend>Mundos permitidos</legend>
        {MUNDO_IDS.map((m) => {
          const p = portada(cat, m);
          const si = permitidos.includes(m);
          return (
            <button key={m} type="button" className={`exp-mundo ${si ? "si" : ""}`} aria-pressed={si} onClick={() => alternar(m)} data-testid={`exp-mundo-${m}`}>
              {p ? <img src={urlFoto(p.src)} alt="" loading="lazy" /> : <span className="exp-sinfoto" />}
              <span>{MUNDO_INFO[m].nombre}</span>
            </button>
          );
        })}
      </fieldset>
      <MiMundoEditor ninoId={ninoId} nombre={nombre} />

      <label className="exp-fila">
        <span><strong>Mundo fijo</strong><small>Si lo eliges, no se le pregunta: siempre ese (útil si los cambios le inquietan).</small></span>
        <select value={actual.mundo_fijo ?? ""} disabled={!listo}
          onChange={(e) => guardar({ mundo_fijo: (e.target.value || null) as MundoPref | null }, e.target.value ? `Listo: siempre jugará en ${MUNDO_INFO[e.target.value as MundoPref].nombre}.` : `Listo: ${nombre} elegirá su mundo.`)}>
          <option value="">Que elija cada vez</option>
          {permitidos.map((m) => <option key={m} value={m}>{MUNDO_INFO[m].nombre}</option>)}
        </select>
      </label>

      <label className="exp-fila">
        <span><strong>Compañero que crece</strong><small>Una cría de animal que elige y nombra; crece con cada sesión y nunca pierde lo ganado.</small></span>
        <input type="checkbox" checked={actual.companero} disabled={!listo} data-testid="exp-companero"
          onChange={(e) => guardar({ companero: e.target.checked }, e.target.checked ? "Listo: tendrá su compañero." : "Listo: sin compañero.")} />
      </label>

      <label className="exp-fila">
        <span><strong>Animaciones calmadas</strong><small>Sin saltos, confeti ni movimientos rápidos. Recomendado si se sobreestimula.</small></span>
        <input type="checkbox" checked={actual.animaciones === "calmadas"} disabled={!listo} data-testid="exp-calmadas"
          onChange={(e) => guardar({ animaciones: e.target.checked ? "calmadas" : "normales" }, e.target.checked ? "Listo: animaciones calmadas." : "Listo: animaciones normales.")} />
      </label>

      <label className="exp-fila">
        <span><strong>Ajustar la dificultad durante la sesión</strong><small>Si le cuestan 2 seguidas o se frustra, las preguntas que faltan son más sencillas; si acierta 4 seguidas, más retadoras. Verás cada cambio y su motivo en el historial.</small></span>
        <input type="checkbox" checked={actual.adaptar_en_sesion} disabled={!listo} data-testid="exp-adaptar"
          onChange={(e) => guardar({ adaptar_en_sesion: e.target.checked }, e.target.checked ? "Listo: la dificultad se adapta en la sesión." : "Listo: la dificultad solo cambia entre sesiones.")} />
      </label>
    </div>
  );
}
