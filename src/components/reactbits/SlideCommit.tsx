"use client";

import React, { useState } from "react";
import { ChevronRight, Check } from "lucide-react";

interface SlideCommitProps {
  label?: string;
  confirmedLabel?: string;
  onConfirm: () => void;
  className?: string;
}

export function SlideCommit({
  label = "Slide to confirm",
  confirmedLabel = "Confirmed",
  onConfirm,
  className = "",
}: SlideCommitProps) {
  const [value, setValue] = useState(0);
  const [done, setDone] = useState(false);

  const handleRelease = () => {
    if (value >= 88) {
      setValue(100);
      setDone(true);
      onConfirm();
      setTimeout(() => {
        setDone(false);
        setValue(0);
      }, 2000);
    } else {
      setValue(0);
    }
  };

  return (
    <div
      className={`relative flex h-12 w-full max-w-xs items-center overflow-hidden rounded-full border border-[var(--border-card)] bg-[var(--bg-elevated)] p-1 select-none ${className}`}
    >
      <div
        className="absolute inset-y-0 left-0 rounded-full bg-[#16A34A]/20 transition-all"
        style={{ width: `${value}%` }}
      />
      <span className="pointer-events-none relative z-10 w-full text-center text-xs font-semibold text-[var(--text-muted)]">
        {done ? confirmedLabel : label}
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        disabled={done}
        onChange={(e) => setValue(Number(e.target.value))}
        onMouseUp={handleRelease}
        onTouchEnd={handleRelease}
        aria-label={label}
        className="absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0"
      />
      <div
        className={`pointer-events-none absolute left-1 z-10 flex h-10 w-10 items-center justify-center rounded-full text-white shadow transition-all ${
          done ? "bg-[#16A34A]" : "bg-[#2563EB]"
        }`}
        style={{ transform: `translateX(${(value / 100) * 210}px)` }}
      >
        {done ? <Check className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </div>
    </div>
  );
}
