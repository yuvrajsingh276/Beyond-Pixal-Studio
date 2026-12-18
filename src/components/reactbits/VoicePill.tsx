"use client";

import React, { useState } from "react";
import { Mic, Square } from "lucide-react";

interface VoicePillProps {
  label?: string;
  onToggle?: (listening: boolean) => void;
  className?: string;
}

export function VoicePill({
  label = "Voice Note",
  onToggle,
  className = "",
}: VoicePillProps) {
  const [listening, setListening] = useState(false);

  const toggle = () => {
    const next = !listening;
    setListening(next);
    onToggle?.(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className={`relative inline-flex min-h-[44px] items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
        listening
          ? "border-[#DC2626]/50 bg-[#DC2626]/10 text-[#DC2626]"
          : "border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[#2563EB]/50"
      } ${className}`}
    >
      {listening && (
        <span className="absolute -inset-0.5 rounded-full border border-[#DC2626]/40 animate-ping" />
      )}
      {listening ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-3.5 w-3.5 text-[#2563EB]" />}
      <span>{listening ? "Listening..." : label}</span>
      {listening && (
        <span className="flex items-end gap-0.5 h-3.5">
          {[0.4, 0.9, 0.6, 1, 0.5].map((h, i) => (
            <span
              key={i}
              className="w-0.5 rounded-full bg-[#DC2626] animate-pulse"
              style={{ height: `${h * 100}%`, animationDelay: `${i * 90}ms` }}
            />
          ))}
        </span>
      )}
    </button>
  );
}
