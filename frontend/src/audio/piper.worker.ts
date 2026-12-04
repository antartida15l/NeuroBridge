/**
 * Voz natural (Piper) en un hilo aparte, para que la pantalla nunca se trabe mientras habla.
 * Todo es local: el modelo, el fonetizador y onnxruntime se sirven desde la app. El texto (que puede
 * llevar el nombre del niño) nunca sale del navegador.
 *
 * 1. El texto pasa a fonemas con espeak-ng (WASM).
 * 2. El modelo VITS de Piper (ONNX) los convierte en audio PCM de 22 050 Hz.
 */
import * as ort from "onnxruntime-web/wasm";
import createPiperPhonemize from "@diffusionstudio/piper-wasm/build/piper_phonemize.js";

export type EntradaPiper =
  | { tipo: "cargar"; voz: string; modelo: string; config: string; ortWasm: string; piperWasm: string; piperData: string }
  | { tipo: "sintetizar"; id: number; texto: string; velocidad: number };

export type SalidaPiper =
  | { tipo: "listo"; voz: string; ms: number }
  | { tipo: "audio"; id: number; pcm: Float32Array; frecuencia: number; ms: number }
  | { tipo: "error"; id?: number; mensaje: string };

type Config = {
  espeak: { voice: string };
  audio: { sample_rate: number };
  inference: { noise_scale: number; length_scale: number; noise_w: number };
  phoneme_id_map: Record<string, number[]>;
  speaker_id_map: Record<string, number>;
};

interface Contexto {
  postMessage(m: SalidaPiper, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent<EntradaPiper>) => void) | null;
}
const ctx = self as unknown as Contexto;

let sesion: ort.InferenceSession | null = null;
let config: Config | null = null;
let vozActual = "";
// El fonetizador se crea una vez por frase (así lo exige su main de Emscripten), pero sus archivos
// se descargan UNA sola vez y se reutilizan desde memoria.
let wasmBinario: ArrayBuffer | null = null;
let datos: ArrayBuffer | null = null;

async function fonemas(texto: string, vozEspeak: string): Promise<number[]> {
  return new Promise((resolver, rechazar) => {
    let listo = false;
    void createPiperPhonemize({
      wasmBinary: wasmBinario,
      getPreloadedPackage: () => datos,
      locateFile: (f: string) => f,
      print: (linea: string) => {
        if (listo) return;
        try {
          listo = true;
          resolver(JSON.parse(linea).phoneme_ids as number[]);
        } catch (e) {
          rechazar(e);
        }
      },
      printErr: () => undefined,
    }).then((m) => {
      m.callMain(["-l", vozEspeak, "--input", JSON.stringify([{ text: texto }]), "--espeak_data", "/espeak-ng-data"]);
      if (!listo) rechazar(new Error("El fonetizador no devolvió fonemas"));
    }, rechazar);
  });
}

ctx.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.tipo === "cargar") {
      if (m.voz === vozActual && sesion) {
        ctx.postMessage({ tipo: "listo", voz: m.voz, ms: 0 });
        return;
      }
      const inicio = performance.now();
      ort.env.wasm.wasmPaths = m.ortWasm;
      ort.env.wasm.numThreads = 1; // sin COOP/COEP no hay hilos; igual que el modelo de emociones
      ort.env.wasm.proxy = false;
      const [cfg, wasm, data] = await Promise.all([
        fetch(m.config).then((r) => { if (!r.ok) throw new Error(`config ${r.status}`); return r.json() as Promise<Config>; }),
        wasmBinario ? Promise.resolve(wasmBinario) : fetch(m.piperWasm).then((r) => r.arrayBuffer()),
        datos ? Promise.resolve(datos) : fetch(m.piperData).then((r) => r.arrayBuffer()),
      ]);
      wasmBinario = wasm;
      datos = data;
      sesion = await ort.InferenceSession.create(m.modelo, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
      config = cfg;
      vozActual = m.voz;
      ctx.postMessage({ tipo: "listo", voz: m.voz, ms: Math.round(performance.now() - inicio) });
      return;
    }

    if (!sesion || !config) throw new Error("La voz aún no está cargada");
    const inicio = performance.now();
    const ids = await fonemas(m.texto, config.espeak.voice);
    const inf = config.inference;
    const feeds: Record<string, ort.Tensor> = {
      input: new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
      input_lengths: new ort.Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
      // length_scale > 1 = más lento. La velocidad del adulto (0,8 · 1 · 1,15) se aplica aquí.
      scales: new ort.Tensor("float32", Float32Array.from([inf.noise_scale, inf.length_scale / m.velocidad, inf.noise_w]), [3]),
    };
    if (Object.keys(config.speaker_id_map ?? {}).length) feeds.sid = new ort.Tensor("int64", BigInt64Array.from([0n]), [1]);
    const salida = await sesion.run(feeds);
    const pcm = (salida[sesion.outputNames[0]].data as Float32Array).slice();
    ctx.postMessage({ tipo: "audio", id: m.id, pcm, frecuencia: config.audio.sample_rate, ms: Math.round(performance.now() - inicio) }, [pcm.buffer]);
  } catch (err) {
    ctx.postMessage({ tipo: "error", id: m.tipo === "sintetizar" ? m.id : undefined, mensaje: err instanceof Error ? err.message : String(err) });
  }
};
