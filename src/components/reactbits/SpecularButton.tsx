"use client";

import React, { useEffect, useRef, useState } from "react";

interface SpecularButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  followMouse?: boolean;
  autoAnimate?: boolean;
}

export function SpecularButton({
  children,
  className = "",
  followMouse = true,
  autoAnimate = false,
  ...props
}: SpecularButtonProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const [hovered, setHovered] = useState(false);
  const pointerRef = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true });
    if (!gl) return;

    const vs = `#version 300 es
      in vec2 a_pos;
      out vec2 v_uv;
      void main() {
        v_uv = a_pos * 0.5 + 0.5;
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }`;
    const fs = `#version 300 es
      precision mediump float;
      in vec2 v_uv;
      uniform vec2 u_mouse;
      uniform float u_intensity;
      out vec4 outColor;
      void main() {
        float dist = distance(v_uv, u_mouse);
        float rim = smoothstep(0.55, 0.0, dist) * u_intensity;
        vec3 col = mix(vec3(0.145, 0.388, 0.922), vec3(0.75, 0.87, 1.0), rim);
        outColor = vec4(col * rim, rim * 0.65);
      }`;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };

    const vShader = compile(gl.VERTEX_SHADER, vs);
    const fShader = compile(gl.FRAGMENT_SHADER, fs);
    if (!vShader || !fShader) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vShader);
    gl.attachShader(prog, fShader);
    gl.linkProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(prog, "a_pos");
    const mouseLoc = gl.getUniformLocation(prog, "u_mouse");
    const intLoc = gl.getUniformLocation(prog, "u_intensity");

    let rafId = 0;
    let t = 0;

    const draw = () => {
      if (btnRef.current) {
        const w = btnRef.current.clientWidth || 160;
        const h = btnRef.current.clientHeight || 44;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          gl.viewport(0, 0, w, h);
        }
      }

      t += 0.02;
      const mx = autoAnimate ? 0.5 + Math.cos(t) * 0.35 : pointerRef.current.x;
      const my = autoAnimate ? 0.5 + Math.sin(t) * 0.35 : pointerRef.current.y;
      const intensity = hovered || autoAnimate ? 1.0 : 0.0;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.enableVertexAttribArray(posLoc);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(mouseLoc, mx, 1.0 - my);
      gl.uniform1f(intLoc, intensity);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (hovered || autoAnimate) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      cancelAnimationFrame(rafId);
      gl.deleteProgram(prog);
    };
  }, [hovered, autoAnimate]);

  return (
    <button
      ref={btnRef}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onMouseMove={(e) => {
        if (!followMouse || !btnRef.current) return;
        const rect = btnRef.current.getBoundingClientRect();
        pointerRef.current = {
          x: (e.clientX - rect.left) / Math.max(1, rect.width),
          y: (e.clientY - rect.top) / Math.max(1, rect.height),
        };
      }}
      className={`relative inline-flex min-h-[44px] items-center justify-center gap-2 overflow-hidden rounded-full bg-gradient-to-r from-[#2563EB] to-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#2563EB]/25 ring-1 ring-white/20 transition hover:brightness-110 active:scale-[0.985] ${className}`}
      {...props}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
