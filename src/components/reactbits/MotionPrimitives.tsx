"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import gsap from "gsap";

export function BlurText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <motion.span
      initial={{ opacity: 0, filter: "blur(8px)", y: 6 }}
      animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className={`inline-block ${className}`}
    >
      {text}
    </motion.span>
  );
}

export function SplitText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const words = ref.current.querySelectorAll("[data-split-word]");
    gsap.fromTo(
      words,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.4, stagger: 0.04, ease: "power2.out" }
    );
  }, [text]);

  return (
    <span ref={ref} className={`inline-flex flex-wrap gap-x-1.5 ${className}`}>
      {text.split(" ").map((word, idx) => (
        <span key={idx} data-split-word className="inline-block">
          {word}
        </span>
      ))}
    </span>
  );
}

export function SpotlightCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [pos, setPos] = useState({ x: -200, y: -200 });

  return (
    <div
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }}
      onMouseLeave={() => setPos({ x: -200, y: -200 })}
      className={`relative overflow-hidden rounded-[20px] border border-[var(--border-card)] bg-[var(--bg-card)] transition ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          background: `radial-gradient(280px circle at ${pos.x}px ${pos.y}px, rgba(37,99,235,0.12), transparent 70%)`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

export function ClickSpark({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [spark, setSpark] = useState<{ x: number; y: number; key: number } | null>(null);

  return (
    <div
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setSpark({ x: e.clientX - rect.left, y: e.clientY - rect.top, key: Date.now() });
      }}
      className={`relative ${className}`}
    >
      {children}
      {spark && (
        <span
          key={spark.key}
          aria-hidden="true"
          className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#2563EB] animate-ping"
          style={{ left: spark.x, top: spark.y }}
        />
      )}
    </div>
  );
}

export function PillNav({
  items,
  activeKey,
  onSelect,
  className = "",
}: {
  items: { key: string; label: string }[];
  activeKey: string;
  onSelect: (key: string) => void;
  className?: string;
}) {
  return (
    <div className={`inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-[var(--border-card)] bg-[var(--bg-elevated)] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}>
      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onSelect(item.key)}
            className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition ${
              active
                ? "bg-[#2563EB] text-white shadow-sm"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function Dock({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border border-[var(--border-card)] bg-[var(--bg-card)]/90 px-3 py-1.5 shadow-md backdrop-blur-md ${className}`}
    >
      {children}
    </div>
  );
}

export function HoldButton({
  label = "Hold to Confirm",
  onComplete,
  className = "",
}: {
  label?: string;
  onComplete: () => void;
  className?: string;
}) {
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startHold = () => {
    setHolding(true);
    timerRef.current = setTimeout(() => {
      setHolding(false);
      onComplete();
    }, 900);
  };

  const cancelHold = () => {
    setHolding(false);
    if (timerRef.current) clearTimeout(timerRef.current);
  };

  return (
    <button
      type="button"
      onMouseDown={startHold}
      onMouseUp={cancelHold}
      onMouseLeave={cancelHold}
      onTouchStart={startHold}
      onTouchEnd={cancelHold}
      className={`relative min-h-[44px] overflow-hidden rounded-full border border-[#DC2626]/40 bg-[#DC2626]/10 px-4 py-2 text-xs font-semibold text-[#DC2626] ${className}`}
    >
      <span
        className={`absolute inset-y-0 left-0 bg-[#DC2626]/20 transition-all duration-[900ms] ease-linear ${
          holding ? "w-full" : "w-0"
        }`}
      />
      <span className="relative z-10">{holding ? "Keep holding..." : label}</span>
    </button>
  );
}
