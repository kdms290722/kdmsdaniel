import { useEffect, useRef } from 'react';

interface StarfieldBackgroundProps {
  enabled: boolean;
  rgb: [number, number, number];
}

interface Star {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  vRot: number;
  alpha: number;
  phase: number;
}

export function StarfieldBackground({ enabled, rgb }: StarfieldBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rgbRef = useRef<[number, number, number]>(rgb);
  rgbRef.current = rgb;

  useEffect(() => {
    if (!enabled) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    );

    let width = 0;
    let height = 0;
    let stars: Star[] = [];
    let rafId: number | null = null;

    const createStars = () => {
      const count = Math.min(110, Math.max(45, Math.round((width * height) / 16000)));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.26,
        vy: (Math.random() - 0.5) * 0.2,
        r: 3 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.012,
        alpha: 0.28 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    const drawStar = (s: Star) => {
      const [r, g, b] = rgbRef.current;
      const a = (0.38 + 0.62 * ((Math.sin(s.phase) + 1) * 0.5)) * s.alpha;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? s.r : s.r * 0.44;
        const ang = (i * Math.PI) / 5;
        if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
      ctx.fill();
      ctx.restore();
    };

    const renderFrame = (advance: boolean) => {
      ctx.clearRect(0, 0, width, height);
      for (const s of stars) {
        if (advance) {
          s.x = (s.x + s.vx + width) % width;
          s.y = (s.y + s.vy + height) % height;
          s.rot += s.vRot;
          s.phase += 0.02;
        }
        drawStar(s);
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createStars();
      if (prefersReduced) renderFrame(false);
    };

    const loop = () => {
      renderFrame(true);
      rafId = window.requestAnimationFrame(loop);
    };

    const onVisibility = () => {
      if (prefersReduced) return;
      if (document.hidden) {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        rafId = null;
      } else if (rafId === null) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);

    if (!prefersReduced) {
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full z-0 pointer-events-none"
    />
  );
}
