import { useEffect, useRef } from 'react';

interface ParticleFieldProps {
  className?: string;
  density?: number;
  dark?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hue: 'blue' | 'violet' | 'slate';
}

/**
 * Lightweight 2D canvas particle field reacting gently to cursor movement.
 * Honors prefers-reduced-motion and pauses automatically when tab is hidden.
 */
export function ParticleField({
  className = '',
  density = 36,
  dark = false,
}: ParticleFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let running = !document.hidden;
    const pointer = { x: -9999, y: -9999, active: false };
    let particles: Particle[] = [];

    const initParticles = () => {
      particles = Array.from({ length: density }, (_, idx) => ({
        x: Math.random() * Math.max(1, width),
        y: Math.random() * Math.max(1, height),
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r: 1.4 + (idx % 3) * 0.85,
        hue: idx % 3 === 0 ? 'blue' : idx % 3 === 1 ? 'violet' : 'slate',
      }));
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (particles.length === 0) initParticles();
    };

    const colorFor = (hue: Particle['hue'], alpha: number) => {
      if (hue === 'blue') {
        return dark ? `rgba(96, 165, 250, ${alpha})` : `rgba(37, 99, 235, ${alpha})`;
      }
      if (hue === 'violet') {
        return dark ? `rgba(167, 139, 250, ${alpha})` : `rgba(109, 40, 217, ${alpha})`;
      }
      return dark ? `rgba(148, 163, 184, ${alpha * 0.7})` : `rgba(100, 116, 139, ${alpha * 0.65})`;
    };

    const drawFrame = (stepMotion: boolean) => {
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        if (stepMotion) {
          if (pointer.active) {
            const dx = pointer.x - p.x;
            const dy = pointer.y - p.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 25 && distSq < 18000) {
              const force = (18000 - distSq) / 18000;
              p.vx -= (dx / Math.sqrt(distSq)) * force * 0.045;
              p.vy -= (dy / Math.sqrt(distSq)) * force * 0.045;
            }
          }
          p.vx *= 0.985;
          p.vy *= 0.985;
          p.x += p.vx;
          p.y += p.vy;

          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;
        }
      }

      // Soft constellation hairlines
      ctx.lineWidth = 1;
      for (let i = 0; i < particles.length; i += 1) {
        for (let j = i + 1; j < particles.length; j += 1) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 105) {
            const alpha = (1 - dist / 105) * (dark ? 0.18 : 0.11);
            ctx.strokeStyle = dark
              ? `rgba(129, 140, 248, ${alpha})`
              : `rgba(79, 70, 229, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (const p of particles) {
        ctx.fillStyle = colorFor(p.hue, dark ? 0.55 : 0.42);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const tick = () => {
      if (!running) return;
      drawFrame(!prefersReduced);
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };

    const handleLeave = () => {
      pointer.active = false;
    };

    const handleVisibility = () => {
      running = !document.hidden;
      if (running && !prefersReduced) {
        window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(tick);
      } else {
        window.cancelAnimationFrame(rafId);
      }
    };

    resize();
    drawFrame(false);
    if (!prefersReduced) {
      rafId = window.requestAnimationFrame(tick);
    }

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    canvas.parentElement?.addEventListener('pointermove', handleMove);
    canvas.parentElement?.addEventListener('pointerleave', handleLeave);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.parentElement?.removeEventListener('pointermove', handleMove);
      canvas.parentElement?.removeEventListener('pointerleave', handleLeave);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [density, dark]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="particle-canvas"
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
