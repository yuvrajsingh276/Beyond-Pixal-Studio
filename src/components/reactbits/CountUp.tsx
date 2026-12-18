"use client";

import React, { useEffect, useState } from "react";

interface CountUpProps {
  to: number;
  from?: number;
  durationMs?: number;
  className?: string;
}

export function CountUp({
  to,
  from = 0,
  durationMs = 650,
  className = "",
}: CountUpProps) {
  const [val, setVal] = useState(from);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(from + (to - from) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [to, from, durationMs]);

  return <span className={`font-mono tabular-nums ${className}`}>{val}</span>;
}
