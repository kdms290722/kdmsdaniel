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
  twinkleSpeed: number;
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

    let width = 0;
    let height = 0;
    let stars: Star[] = [];
    let rafId: number | null = null;
    let lastTime = 0;

    const createStar = (w: number, h: number): Star => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 18 + Math.random() * 36; // px per second — clearly visible gentle drift
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 3 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 1.4, // rad per second
        alpha: 0.34 + Math.random() * 0.52,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 1.5 + Math.random() * 2.2,
      };
    };

    const createStars = () => {
      const count = Math.min(110, Math.max(45, Math.round((width * height) / 16000)));
      stars = Array.from({ length: count }, () => createStar(width, height));
    };

    const drawStar = (s: Star) => {
      const [r, g, b] = rgbRef.current;
      const a = (0.35 + 0.65 * ((Math.sin(s.phase) + 1) * 0.5)) * s.alpha;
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

    const renderFrame = (dtSec: number) => {
      ctx.clearRect(0, 0, width, height);
      const margin = 16;
      const spanW = width + margin * 2;
      const spanH = height + margin * 2;

      for (const s of stars) {
        if (dtSec > 0) {
          s.x += s.vx * dtSec;
          s.y += s.vy * dtSec;
          if (s.x < -margin) s.x += spanW;
          else if (s.x > width + margin) s.x -= spanW;
          if (s.y < -margin) s.y += spanH;
          else if (s.y > height + margin) s.y -= spanH;
          s.rot += s.vRot * dtSec;
          s.phase += s.twinkleSpeed * dtSec;
        }
        drawStar(s);
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextWidth = window.innerWidth;
      const nextHeight = window.innerHeight;
      const widthChanged = Math.abs(nextWidth - width) > 2;
      const heightChangedBig = Math.abs(nextHeight - height) > 120;

      width = nextWidth;
      height = nextHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (stars.length === 0 || widthChanged || heightChangedBig) {
        createStars();
      }
      renderFrame(0);
    };

    const loop = (now: number) => {
      if (lastTime === 0) lastTime = now;
      const dtSec = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      renderFrame(dtSec);
      rafId = window.requestAnimationFrame(loop);
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        rafId = null;
        lastTime = 0;
      } else if (rafId === null) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(loop);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    rafId = window.requestAnimationFrame(loop);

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

