"use client";

import React from "react";

interface BorderGlowProps {
  children: React.ReactNode;
  className?: string;
}

export function BorderGlow({ children, className = "" }: BorderGlowProps) {
  return (
    <div
      className={`group relative rounded-[22px] p-[1.5px] bg-[linear-gradient(135deg,rgba(37,99,235,0.55),rgba(30,58,138,0.25),rgba(22,163,74,0.35))] shadow-lg shadow-blue-950/15 transition ${className}`}
    >
      <div className="relative h-full w-full rounded-[20.5px] bg-[var(--bg-card)]">
        {children}
      </div>
    </div>
  );
}
