import { useEffect, useState } from "react";
import { useAjustesAudio, type AjustesAudio } from "../audio/ajustes";
import { sonido } from "../audio/efectos";
import { decir, precargarVoz, vocesEspanol } from "../audio/voz";
import { PREFIJO, VOCES_NATURALES, vozDisponible } from "../audio/piper";
import { hayPremium } from "../audio/premium";
import { Icono } from "../marca/Iconos";

function Interruptor({ valor, onCambio, etiqueta }: { valor: boolean; onCambio: (v: boolean) => void; etiqueta: string }) {
  return <button type="button" role="switch" aria-checked={valor} aria-label={etiqueta} className="interruptor" onClick={() => onCambio(!valor)} />;
}

/** El adulto decide cómo suena NeuroBridge en este equipo: si lee en voz alta, a qué velocidad, con qué voz y qué sonidos. */
export default function AudioPadres() {
  const [a, cambiar] = useAjustesAudio();
  const [voces, setVoces] = useState<SpeechSynthesisVoice[] | null>(null);
  // Voces naturales (Piper) presentes en la app: gratuitas y generadas en este navegador
  const [naturales, setNaturales] = useState<string[]>([]);
  const [premium, setPremium] = useState(false);
  const [probando, setProbando] = useState(false);
  const probar = async () => {
    setProbando(true);
    await precargarVoz();
    setProbando(false);
    await decir("Hola. Así sonará la voz de NeuroBridge. ¡Tú puedes!", true);
  };
  useEffect(() => {
    void vocesEspanol().then(setVoces);
    void hayPremium().then(setPremium);
    void Promise.all(VOCES_NATURALES.map((v) => vozDisponible(v.id))).then((ok) => setNaturales(VOCES_NATURALES.filter((_, i) => ok[i]).map((v) => v.id)));
  }, []);

  const fila = (titulo: string, detalle: string, control: React.ReactNode) => (
    <div className="ajuste">
      <div className="ajuste-texto"><strong>{titulo}</strong><small>{detalle}</small></div>
      <div className="ajuste-control">{control}</div>
    </div>
  );
  const interruptor = (k: keyof AjustesAudio, titulo: string, detalle: string) =>
    fila(titulo, detalle, <Interruptor etiqueta={titulo} valor={a[k] as boolean} onCambio={(v) => cambiar({ [k]: v } as Partial<AjustesAudio>)} />);

  return (
    <section data-testid="audio">
      <div className="pagina-cab">
        <h2>Audio</h2>
        <p>Así suena NeuroBridge en este equipo, el que usa tu hijo o hija. Los cambios se aplican al instante, incluso en medio de una sesión.</p>
      </div>

      {voces !== null && voces.length === 0 && naturales.length === 0 && (
        <p className="error" role="alert">
          Este equipo no tiene una voz en español instalada, así que solo se oirán sonidos. En Windows: Configuración → Hora e idioma → Voz → Agregar voces → Español.
        </p>
      )}

      <div className="lista-filas" style={{ marginBottom: 20 }}>
        {interruptor("silencio", "Silenciar todo", "Apaga la voz y los sonidos de inmediato.")}
        {interruptor("leerAutomatico", "Leer cada pregunta en voz alta al aparecer", "Apagado: no lee nada al entrar; el niño toca el altavoz cuando quiere escuchar. Encendido: lee sola cada pregunta y saluda al elegir actividad.")}
        {interruptor("felicitarVoz", "Felicitar con la voz", "Dice «¡Muy bien!» o «Casi, inténtalo otra vez» después de cada respuesta.")}
        {interruptor("avisosVoz", "Recordatorios con voz", "Si se distrae, una voz amable le pide volver a mirar la pantalla (necesita la cámara).")}
        {interruptor("sonidos", "Sonidos", "Sonidos suaves al acertar, al intentarlo de nuevo y al ganar estrellas.")}
      </div>

      <div className="lista-filas" style={{ marginBottom: 20 }}>
        {fila("Velocidad de la voz", "Más lenta ayuda a quienes están aprendiendo a leer.",
          <select value={a.velocidad} onChange={(e) => cambiar({ velocidad: e.target.value as AjustesAudio["velocidad"] })} aria-label="Velocidad de la voz" style={{ width: 180 }}>
            <option value="lenta">Lenta</option>
            <option value="normal">Normal</option>
            <option value="rapida">Rápida</option>
          </select>)}
        {fila("Volumen de la voz", `${Math.round(a.volumenVoz * 100)} %`,
          <input type="range" min={0} max={1} step={0.05} value={a.volumenVoz} onChange={(e) => cambiar({ volumenVoz: Number(e.target.value) })} aria-label="Volumen de la voz" style={{ width: 180 }} />)}
        {fila("Volumen de los sonidos", `${Math.round(a.volumenSonidos * 100)} %`,
          <input type="range" min={0} max={1} step={0.05} value={a.volumenSonidos} onChange={(e) => cambiar({ volumenSonidos: Number(e.target.value) })} aria-label="Volumen de los sonidos" style={{ width: 180 }} />)}
        {fila("Voz", "Las voces naturales son gratuitas y se generan en este equipo: el texto nunca sale a internet.",
          <select value={a.voz} onChange={(e) => cambiar({ voz: e.target.value })} aria-label="Voz" style={{ width: 240 }} data-testid="elegir-voz">
            <option value="">{premium ? "Premium: la más natural (recomendada)" : naturales.length ? "Automática (natural)" : "Automática"}</option>
            {naturales.length > 0 && (
              <optgroup label="Naturales (recomendadas)">
                {VOCES_NATURALES.filter((v) => naturales.includes(v.id)).map((v) => <option key={v.id} value={`${PREFIJO}${v.id}`}>{v.nombre} · {v.detalle}</option>)}
              </optgroup>
            )}
            {!!voces?.length && (
              <optgroup label="Del equipo">
                {voces.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
              </optgroup>
            )}
          </select>)}
      </div>

      <div className="seccion-titulo">Avisos</div>
      <div className="lista-filas" style={{ marginBottom: 20 }}>
        {fila("Si se distrae", "Lo que dice la voz cuando la cámara nota que mira hacia otro lado.",
          <span className="fila" style={{ gap: 8, flexWrap: "nowrap" }}>
            <input type="text" maxLength={120} value={a.fraseDistraccion} onChange={(e) => cambiar({ fraseDistraccion: e.target.value })} aria-label="Frase si se distrae" style={{ width: 260 }} />
            <button className="boton secundario pequeno icono-solo" title="Probar" aria-label="Probar frase" onClick={() => void decir(a.fraseDistraccion, true)}><Icono nombre="reproducir" tam={15} /></button>
          </span>)}
        {fila("Si no está frente a la pantalla", "Lo que dice la voz cuando la cámara no ve su rostro.",
          <span className="fila" style={{ gap: 8, flexWrap: "nowrap" }}>
            <input type="text" maxLength={120} value={a.fraseAusente} onChange={(e) => cambiar({ fraseAusente: e.target.value })} aria-label="Frase si no está" style={{ width: 260 }} />
            <button className="boton secundario pequeno icono-solo" title="Probar" aria-label="Probar frase" onClick={() => void decir(a.fraseAusente, true)}><Icono nombre="reproducir" tam={15} /></button>
          </span>)}
        {interruptor("ayudaInactividad", "Ofrecer ayuda si no responde", "Si pasa un rato sin responder, le ofrece leer la pregunta; si sigue igual, un descanso. Funciona sin cámara.")}
        {fila("Tiempo antes de ofrecer ayuda", "Cuánto esperar sin respuesta.",
          <select value={a.segundosInactividad} onChange={(e) => cambiar({ segundosInactividad: Number(e.target.value) })} aria-label="Tiempo antes de ofrecer ayuda" style={{ width: 180 }} disabled={!a.ayudaInactividad}>
            {[20, 30, 45, 60, 90].map((n) => <option key={n} value={n}>{n} segundos</option>)}
          </select>)}
      </div>

      <div className="fila">
        <button className="boton" onClick={() => void probar()} disabled={probando} data-testid="probar-voz">
          <Icono nombre="reproducir" tam={16} /> {probando ? "Preparando la voz…" : "Probar voz"}
        </button>
        <button className="boton secundario" onClick={() => sonido("acierto", true)}><Icono nombre="audio" tam={16} /> Probar sonido</button>
      </div>
      <p className="suave" style={{ fontSize: "0.88rem", marginTop: 14 }}>
        Durante una sesión también puedes hablarle desde su pantalla: toca el candado, escribe tu PIN y usa los botones de audio.
      </p>
    </section>
  );
}
