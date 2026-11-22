import { useEffect, useRef } from "react";

interface Props {
  /** Puntos por cada 10 000 px² (más = más denso). */
  densidad?: number;
  colores?: string[];
  /** Color de las líneas que los unen (rgb sin alfa: "159,182,255"). */
  linea?: string;
  distancia?: number;
  /** Los puntos cercanos al dedo o al mouse se conectan con él. */
  interactivo?: boolean;
  velocidad?: number;
  /** Impulsos de luz que viajan de un punto a otro (como señales entre neuronas). */
  impulsos?: boolean;
  className?: string;
}

/**
 * Red de partículas (como neuronas que se conectan): la idea de NeuroBridge.
 * - Se detiene sola si la pestaña no se ve (no gasta batería).
 * - Si el sistema pide «reducir movimiento», queda quieta (un solo cuadro).
 * - Se adapta a cualquier pantalla y a pantallas de alta densidad.
 */
export default function Particulas({ densidad = 0.9, colores = ["#9fb6ff", "#5ee6d6", "#ffffff", "#ffc54d"], linea = "159,182,255", distancia = 130, interactivo = true, velocidad = 0.35, impulsos = true, className }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = lienzo.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const quieto = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let w = 0, h = 0, raf = 0;
    let puntos: { x: number; y: number; vx: number; vy: number; r: number; col: string; fase: number; brillo: number }[] = [];
    let senales: { a: number; b: number; t0: number; dur: number }[] = [];
    let ultimoImpulso = 0;
    const dedo = { x: -9999, y: -9999 };

    const crear = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const caja = c.getBoundingClientRect();
      w = caja.width;
      h = caja.height;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(140, Math.round(((w * h) / 10000) * densidad));
      puntos = Array.from({ length: n }, (_, i) => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * velocidad, vy: (Math.random() - 0.5) * velocidad,
        r: 1 + Math.random() * 2.2, col: colores[i % colores.length], fase: Math.random() * Math.PI * 2, brillo: 0,
      }));
      senales = [];
    };

    const dibujar = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const d2 = distancia * distancia;
      for (let i = 0; i < puntos.length; i++) {
        const a = puntos[i];
        for (let j = i + 1; j < puntos.length; j++) {
          const b = puntos[j], dx = a.x - b.x, dy = a.y - b.y, d = dx * dx + dy * dy;
          if (d < d2) {
            ctx.strokeStyle = `rgba(${linea},${(1 - d / d2) * 0.28})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        if (interactivo) {
          const dx = a.x - dedo.x, dy = a.y - dedo.y, d = dx * dx + dy * dy;
          if (d < d2 * 1.6) {
            ctx.strokeStyle = `rgba(255,197,77,${(1 - d / (d2 * 1.6)) * 0.55})`;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(dedo.x, dedo.y); ctx.stroke();
          }
        }
      }
      // Impulsos: un punto de luz recorre la conexión y al llegar el punto destino destella
      if (impulsos && !quieto) {
        if (t - ultimoImpulso > 140 && senales.length < 14 && puntos.length > 1) {
          ultimoImpulso = t;
          const a = Math.floor(Math.random() * puntos.length);
          let mejor = -1, md = d2;
          for (let j = 0; j < puntos.length; j++) {
            if (j === a) continue;
            const dx = puntos[a].x - puntos[j].x, dy = puntos[a].y - puntos[j].y, d = dx * dx + dy * dy;
            if (d < md && Math.random() < 0.6) { md = d; mejor = j; }
          }
          if (mejor >= 0) senales.push({ a, b: mejor, t0: t, dur: 500 + Math.random() * 500 });
        }
        senales = senales.filter((s) => {
          const k = (t - s.t0) / s.dur, A = puntos[s.a], Bp = puntos[s.b];
          if (!A || !Bp) return false;
          if (k >= 1) { Bp.brillo = 1; return false; }
          const x = A.x + (Bp.x - A.x) * k, y = A.y + (Bp.y - A.y) * k;
          ctx.strokeStyle = `rgba(255,214,120,${0.5 * (1 - k)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(x, y); ctx.stroke();
          const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
          g.addColorStop(0, "rgba(255,230,160,0.95)"); g.addColorStop(1, "rgba(255,197,77,0)");
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
          return true;
        });
      }
      for (const p of puntos) {
        if (p.brillo > 0) {
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 16 * p.brillo + 4);
          g.addColorStop(0, "rgba(255,214,120,0.7)"); g.addColorStop(1, "rgba(255,214,120,0)");
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(p.x, p.y, 16 * p.brillo + 4, 0, Math.PI * 2); ctx.fill();
          p.brillo = Math.max(0, p.brillo - 0.03);
        }
        ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t / 900 + p.fase);
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + p.brillo * 0.8), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const paso = (t: number) => {
      for (const p of puntos) {
        if (interactivo && dedo.x > -9000) {
          const dx = dedo.x - p.x, dy = dedo.y - p.y, d = Math.hypot(dx, dy);
          if (d < distancia * 1.4 && d > 30) { p.x += (dx / d) * 0.35; p.y += (dy / d) * 0.35; }
        }
        p.x += p.vx; p.y += p.vy;
        if (p.x < -10) p.x = w + 10; else if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10; else if (p.y > h + 10) p.y = -10;
      }
      dibujar(t);
      raf = requestAnimationFrame(paso);
    };

    const arrancar = () => {
      cancelAnimationFrame(raf);
      if (quieto) dibujar(0);
      else if (document.visibilityState === "visible") raf = requestAnimationFrame(paso);
    };
    const mover = (e: PointerEvent) => {
      const caja = c.getBoundingClientRect();
      dedo.x = e.clientX - caja.left;
      dedo.y = e.clientY - caja.top;
    };
    const salir = () => { dedo.x = dedo.y = -9999; };

    crear();
    arrancar();
    const obs = new ResizeObserver(() => { crear(); if (quieto) dibujar(0); });
    obs.observe(c);
    document.addEventListener("visibilitychange", arrancar);
    const padre = c.parentElement;
    if (interactivo && padre) {
      padre.addEventListener("pointermove", mover);
      padre.addEventListener("pointerleave", salir);
    }
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
      document.removeEventListener("visibilitychange", arrancar);
      padre?.removeEventListener("pointermove", mover);
      padre?.removeEventListener("pointerleave", salir);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={lienzo} className={`particulas ${className ?? ""}`} aria-hidden="true" />;
}
