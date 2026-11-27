import { useEffect, useRef } from "react";

interface Props {
  /** Puntos por cada 10 000 px² (más = más denso). */
  densidad?: number;
  colores?: string[];
  /** Color de las líneas que los unen (rgb sin alfa: "159,182,255"). */
  linea?: string;
  /** Opacidad máxima de las líneas (0 = sin líneas). */
  opacidadLinea?: number;
  distancia?: number;
  /** Los puntos cercanos al dedo o al mouse se conectan con él. */
  interactivo?: boolean;
  velocidad?: number;
  /** Impulsos de luz que viajan de un punto a otro (como señales entre neuronas). */
  impulsos?: boolean;
  /** Capas a distintas profundidades que se desplazan con el mouse (paralaje). */
  profundidad?: boolean;
  /** Al tocar o hacer clic sale una onda y se encienden los puntos cercanos. */
  ondas?: boolean;
  /** Escucha el mouse en toda la ventana (para fondos que quedan detrás del contenido). */
  ventana?: boolean;
  className?: string;
}

type Punto = { x: number; y: number; vx: number; vy: number; r: number; z: number; col: string; fase: number; brillo: number };

/**
 * Red de partículas (como neuronas que se conectan): la idea de NeuroBridge.
 * - Tres profundidades: los puntos cercanos son más grandes, más rápidos y se mueven más con el mouse.
 * - Se detiene sola si la pestaña no se ve (no gasta batería).
 * - Si el sistema pide «reducir movimiento», queda quieta (un solo cuadro).
 * - Se adapta a cualquier pantalla y a pantallas de alta densidad.
 */
export default function Particulas({
  densidad = 0.9,
  colores = ["#9fb6ff", "#5ee6d6", "#ffffff", "#ffc54d"],
  linea = "159,182,255",
  opacidadLinea = 0.28,
  distancia = 130,
  interactivo = true,
  velocidad = 0.35,
  impulsos = true,
  profundidad = true,
  ondas = true,
  ventana = false,
  className,
}: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = lienzo.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const quieto = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let w = 0, h = 0, raf = 0;
    let puntos: Punto[] = [];
    let senales: { a: number; b: number; t0: number; dur: number }[] = [];
    let anillos: { x: number; y: number; t0: number }[] = [];
    let ultimoImpulso = 0;
    const dedo = { x: -9999, y: -9999 };
    // Paralaje suavizado: el desplazamiento sigue al mouse con retraso (se siente «líquido»)
    const par = { x: 0, y: 0, ox: 0, oy: 0 };
    const pos = (p: Punto) => ({ x: p.x + par.x * p.z, y: p.y + par.y * p.z });

    const crear = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const caja = c.getBoundingClientRect();
      w = caja.width;
      h = caja.height;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(150, Math.round(((w * h) / 10000) * densidad));
      puntos = Array.from({ length: n }, (_, i) => {
        const z = profundidad ? [0.45, 0.75, 1.1][i % 3] : 1;
        return {
          x: Math.random() * w, y: Math.random() * h,
          vx: (Math.random() - 0.5) * velocidad * z, vy: (Math.random() - 0.5) * velocidad * z,
          r: (0.8 + Math.random() * 1.8) * (0.6 + z * 0.6), z,
          col: colores[i % colores.length], fase: Math.random() * Math.PI * 2, brillo: 0,
        };
      });
      senales = [];
      anillos = [];
    };

    const halo = (x: number, y: number, r: number, rgb: string, a: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${rgb},${a})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    };

    const dibujar = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const d2 = distancia * distancia;
      const P = puntos.map(pos);

      if (opacidadLinea > 0) {
        ctx.lineWidth = 1;
        for (let i = 0; i < puntos.length; i++) {
          const a = P[i];
          for (let j = i + 1; j < puntos.length; j++) {
            // Solo se unen puntos de la misma profundidad o vecinas: da sensación de capas
            if (Math.abs(puntos[i].z - puntos[j].z) > 0.4) continue;
            const b = P[j], dx = a.x - b.x, dy = a.y - b.y, d = dx * dx + dy * dy;
            if (d < d2) {
              ctx.strokeStyle = `rgba(${linea},${(1 - d / d2) * opacidadLinea * Math.min(1, puntos[i].z + 0.2)})`;
              ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
            }
          }
          if (interactivo && dedo.x > -9000) {
            const dx = a.x - dedo.x, dy = a.y - dedo.y, d = dx * dx + dy * dy;
            if (d < d2 * 1.6) {
              ctx.strokeStyle = `rgba(255,197,77,${(1 - d / (d2 * 1.6)) * 0.55})`;
              ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(dedo.x, dedo.y); ctx.stroke();
            }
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
            if (j === a || Math.abs(puntos[a].z - puntos[j].z) > 0.4) continue;
            const dx = P[a].x - P[j].x, dy = P[a].y - P[j].y, d = dx * dx + dy * dy;
            if (d < md && Math.random() < 0.6) { md = d; mejor = j; }
          }
          if (mejor >= 0) senales.push({ a, b: mejor, t0: t, dur: 500 + Math.random() * 500 });
        }
        senales = senales.filter((s) => {
          const k = (t - s.t0) / s.dur, A = P[s.a], B = P[s.b];
          if (!A || !B) return false;
          if (k >= 1) { puntos[s.b].brillo = 1; return false; }
          const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; // suave al salir y al llegar
          const x = A.x + (B.x - A.x) * e, y = A.y + (B.y - A.y) * e;
          ctx.strokeStyle = `rgba(255,214,120,${0.5 * (1 - k)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(x, y); ctx.stroke();
          halo(x, y, 9, "255,220,140", 0.95);
          return true;
        });
      }

      // Ondas al tocar
      anillos = anillos.filter((o) => {
        const k = (t - o.t0) / 900;
        if (k >= 1) return false;
        ctx.strokeStyle = `rgba(255,214,120,${0.45 * (1 - k)})`;
        ctx.lineWidth = 2 * (1 - k) + 0.5;
        ctx.beginPath(); ctx.arc(o.x, o.y, 12 + k * distancia * 1.3, 0, Math.PI * 2); ctx.stroke();
        return true;
      });

      for (let i = 0; i < puntos.length; i++) {
        const p = puntos[i], q = P[i];
        if (p.brillo > 0) {
          halo(q.x, q.y, 16 * p.brillo + 4, "255,214,120", 0.7);
          p.brillo = Math.max(0, p.brillo - 0.03);
        }
        // Los puntos del frente llevan un halo muy suave (profundidad de campo)
        if (p.z > 1) halo(q.x, q.y, p.r * 4, "180,200,255", 0.12);
        ctx.globalAlpha = (0.45 + 0.45 * Math.sin(t / 900 + p.fase)) * Math.min(1, 0.45 + p.z * 0.55);
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(q.x, q.y, p.r * (1 + p.brillo * 0.8), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const paso = (t: number) => {
      par.x += (par.ox - par.x) * 0.05;
      par.y += (par.oy - par.y) * 0.05;
      for (const p of puntos) {
        if (interactivo && dedo.x > -9000) {
          const dx = dedo.x - p.x, dy = dedo.y - p.y, d = Math.hypot(dx, dy);
          if (d < distancia * 1.4 && d > 30) { p.x += (dx / d) * 0.35 * p.z; p.y += (dy / d) * 0.35 * p.z; }
        }
        p.x += p.vx; p.y += p.vy;
        if (p.x < -20) p.x = w + 20; else if (p.x > w + 20) p.x = -20;
        if (p.y < -20) p.y = h + 20; else if (p.y > h + 20) p.y = -20;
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
      if (profundidad) {
        par.ox = -((dedo.x / w) - 0.5) * 28;
        par.oy = -((dedo.y / h) - 0.5) * 28;
      }
    };
    const salir = () => { dedo.x = dedo.y = -9999; par.ox = par.oy = 0; };
    const tocar = (e: PointerEvent) => {
      if (quieto) return;
      const caja = c.getBoundingClientRect();
      const x = e.clientX - caja.left, y = e.clientY - caja.top;
      anillos.push({ x, y, t0: performance.now() });
      if (anillos.length > 4) anillos.shift();
      for (const p of puntos) {
        const q = pos(p), d = Math.hypot(q.x - x, q.y - y);
        if (d < distancia * 1.2) p.brillo = Math.max(p.brillo, 1 - d / (distancia * 1.2));
      }
    };

    crear();
    arrancar();
    const obs = new ResizeObserver(() => { crear(); if (quieto) dibujar(0); });
    obs.observe(c);
    document.addEventListener("visibilitychange", arrancar);
    // En modo «ventana» se escucha todo el documento: el lienzo está detrás del contenido y no recibe eventos
    const objetivo: HTMLElement | Document | null = ventana ? document : c.parentElement;
    const mov = mover as EventListener, sal = salir as EventListener, toc = tocar as EventListener;
    if (interactivo && objetivo) {
      objetivo.addEventListener("pointermove", mov, { passive: true });
      if (ventana) document.documentElement.addEventListener("pointerleave", sal);
      else objetivo.addEventListener("pointerleave", sal);
      if (ondas) objetivo.addEventListener("pointerdown", toc, { passive: true });
    }
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
      document.removeEventListener("visibilitychange", arrancar);
      objetivo?.removeEventListener("pointermove", mov);
      objetivo?.removeEventListener("pointerleave", sal);
      document.documentElement.removeEventListener("pointerleave", sal);
      objetivo?.removeEventListener("pointerdown", toc);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={lienzo} className={`particulas ${className ?? ""}`} aria-hidden="true" />;
}
