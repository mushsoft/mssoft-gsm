'use client';

import { useEffect, useRef } from 'react';
import { FESTIVE_ENABLED } from '@/lib/season';

// A light, slow snow effect drawn on a full-viewport canvas behind the content.
// Kept cheap (few dozen flakes, capped device-pixel-ratio) and switched off for
// visitors who prefer reduced motion.
export default function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!FESTIVE_ENABLED) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Fewer flakes on small screens so phones stay smooth.
    const count = Math.min(60, Math.round(window.innerWidth / 22));
    const flakes = Array.from({ length: count }, () => newFlake());

    function newFlake(fromTop = false) {
      return {
        x: Math.random() * window.innerWidth,
        y: fromTop ? -10 : Math.random() * window.innerHeight,
        r: 1 + Math.random() * 2.5,
        speed: 0.3 + Math.random() * 0.9,
        drift: -0.3 + Math.random() * 0.6,
        opacity: 0.3 + Math.random() * 0.5,
      };
    }

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas!.width = width * dpr;
      canvas!.height = height * dpr;
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    function frame() {
      ctx!.clearRect(0, 0, width, height);
      ctx!.fillStyle = '#ffffff';
      for (const f of flakes) {
        f.y += f.speed;
        f.x += f.drift;
        if (f.y > height + 5) Object.assign(f, newFlake(true));
        if (f.x < -5) f.x = width + 5;
        if (f.x > width + 5) f.x = -5;
        ctx!.globalAlpha = f.opacity;
        ctx!.beginPath();
        ctx!.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx!.fill();
      }
      ctx!.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }
    frame();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  if (!FESTIVE_ENABLED) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[5]"
    />
  );
}
