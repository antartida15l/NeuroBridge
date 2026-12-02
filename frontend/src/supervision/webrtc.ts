import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { api } from "../api/cliente";

/** Cámara en vivo: el servidor solo pasa los datos de conexión; el video va directo entre navegadores (WebRTC). */

export interface EstadoVideo {
  id: string;
  estado: "solicitado" | "ofrecido" | "conectado" | "terminado";
  oferta: string | null;
  respuesta: string | null;
}
export interface LecturaVivo {
  t: "lectura";
  atencion: number | null;
  emocion: string | null;
  rostro: boolean;
  puntos: number;
  hechos: number;
  total: number;
}
/** Ayudas que el adulto (familia o especialista con permiso) puede mandar además de la voz. */
export const TIPOS_AYUDA = ["pista", "dibujo", "pausa", "respirar", "estrella"] as const;
export type TipoAyuda = (typeof TIPOS_AYUDA)[number];
export type MensajeAlNino = { t: "frase"; texto: string } | { t: TipoAyuda };
const esAyuda = (t: unknown): t is TipoAyuda => (TIPOS_AYUDA as readonly unknown[]).includes(t);

export const dormir = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

/** Espera a que el navegador junte sus rutas de conexión (en la misma red tarda menos de 1 s). */
export function esperarIce(pc: RTCPeerConnection, maxMs = 3000): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((ok) => {
    const fin = () => {
      pc.removeEventListener("icegatheringstatechange", revisar);
      ok();
    };
    const revisar = () => pc.iceGatheringState === "complete" && fin();
    pc.addEventListener("icegatheringstatechange", revisar);
    window.setTimeout(fin, maxMs);
  });
}

export const webrtcDisponible = () => typeof window !== "undefined" && "RTCPeerConnection" in window;

/**
 * Lado del NIÑO. Mientras juega con la cámara activada, pregunta cada 3 s si su familia pidió verlo.
 * Si es así, comparte SOLO la imagen (sin micrófono) y abre un canal para recibir frases de ánimo.
 */
export function useTransmision(o: {
  ninoId: string | undefined;
  activo: boolean;
  videoRef: RefObject<HTMLVideoElement>;
  onFrase: (texto: string) => void;
  onAyuda?: (tipo: TipoAyuda) => void;
}) {
  const { ninoId, activo, videoRef } = o;
  const [mirando, setMirando] = useState(false);
  const canal = useRef<RTCDataChannel | null>(null);
  const onFrase = useRef(o.onFrase);
  onFrase.current = o.onFrase;
  const onAyuda = useRef(o.onAyuda);
  onAyuda.current = o.onAyuda;

  const enviar = useCallback((dato: LecturaVivo) => {
    const c = canal.current;
    if (c && c.readyState === "open") c.send(JSON.stringify(dato));
  }, []);

  useEffect(() => {
    if (!activo || !ninoId || !webrtcDisponible()) return;
    let vivo = true;
    let ocupado = false;
    let actual: string | null = null;
    let pc: RTCPeerConnection | null = null;
    let propio: MediaStream | null = null; // solo si hubo que abrir la cámara aparte

    const cerrar = () => {
      pc?.close();
      pc = null;
      canal.current = null;
      propio?.getTracks().forEach((t) => t.stop());
      propio = null;
      actual = null;
      if (vivo) setMirando(false);
    };

    async function imagen(): Promise<MediaStream | null> {
      const s = videoRef.current?.srcObject;
      if (s instanceof MediaStream && s.getVideoTracks().some((t) => t.readyState === "live")) return s;
      try {
        propio = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
        return propio;
      } catch {
        return null;
      }
    }

    async function conectar(id: string, ice: RTCIceServer[]) {
      ocupado = true;
      try {
        const stream = await imagen();
        if (!stream || !vivo) return;
        pc = new RTCPeerConnection({ iceServers: ice });
        const esta = pc;
        stream.getVideoTracks().forEach((t) => esta.addTrack(t, stream));
        const c = esta.createDataChannel("nb");
        canal.current = c;
        c.onmessage = (e) => {
          try {
            const m = JSON.parse(String(e.data)) as MensajeAlNino;
            if (m.t === "frase" && typeof m.texto === "string" && m.texto.trim()) onFrase.current(m.texto.trim().slice(0, 160));
            else if (esAyuda(m.t)) onAyuda.current?.(m.t);
          } catch {
            /* mensaje raro: se ignora */
          }
        };
        esta.onconnectionstatechange = () => {
          if (esta.connectionState === "connected") setMirando(true);
          if (esta.connectionState === "failed" || esta.connectionState === "closed") cerrar();
        };
        await esta.setLocalDescription(await esta.createOffer());
        await esperarIce(esta);
        await api(`/video-vivo/${id}/oferta`, { cuerpo: { sdp: esta.localDescription?.sdp ?? "" } });
        actual = id;
        for (let i = 0; i < 45 && vivo && pc === esta; i++) {
          await dormir(1000);
          const e = await api<EstadoVideo>(`/video-vivo/${id}`);
          if (e.estado === "terminado") return cerrar();
          if (e.respuesta) {
            await esta.setRemoteDescription({ type: "answer", sdp: e.respuesta });
            return;
          }
        }
        cerrar();
      } catch {
        cerrar();
      } finally {
        ocupado = false;
      }
    }

    const revisar = async () => {
      if (ocupado || !vivo) return;
      try {
        if (actual) {
          // Ya conectado: si la familia terminó o retiró el permiso, se corta aquí
          const e = await api<EstadoVideo>(`/video-vivo/${actual}`);
          if (e.estado === "terminado") cerrar();
          return;
        }
        const p = await api<{ id: string | null; ice_servers: RTCIceServer[] }>(`/video-vivo/pendiente?nino_id=${ninoId}`);
        if (p.id && vivo) void conectar(p.id, p.ice_servers);
      } catch {
        /* sin red un momento: se reintenta */
      }
    };
    const h = window.setInterval(revisar, 3000);
    void revisar();
    return () => {
      vivo = false;
      window.clearInterval(h);
      if (actual) void api(`/video-vivo/${actual}/terminar`, { cuerpo: {} }).catch(() => undefined);
      cerrar();
      setMirando(false);
    };
  }, [activo, ninoId, videoRef]);

  return { mirando, enviar };
}
