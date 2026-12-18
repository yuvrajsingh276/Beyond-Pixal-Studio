"use client";

import React, { useEffect, useRef } from "react";

interface PixelBackgroundProps {
  className?: string;
  color?: string;
  speed?: number;
  drift?: number;
  gap?: number;
}

export function PixelBackground({
  className = "",
  color = "rgba(147, 197, 253, 0.22)",
  speed = 0.00035,
  drift = 0.0025,
  gap = 18,
}: PixelBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let time = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const render = () => {
      time += speed * 60;
      ctx.clearRect(0, 0, width, height);

      const cols = Math.ceil(width / gap);
      const rows = Math.ceil(height / gap);

      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const wave =
            Math.sin(c * 0.35 + time) * Math.cos(r * 0.35 - time * 0.8) +
            Math.sin((c + r) * drift * 120 + time * 1.2);
          const alpha = Math.max(0, (wave + 1) * 0.22);
          if (alpha < 0.05) continue;

          ctx.fillStyle = color;
          ctx.globalAlpha = Math.min(alpha, 0.55);
          ctx.fillRect(c * gap, r * gap, 2.2, 2.2);
        }
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [color, speed, drift, gap]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
