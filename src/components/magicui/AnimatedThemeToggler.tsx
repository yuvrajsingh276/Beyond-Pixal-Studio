"use client";

import React, { useEffect, useRef, useState } from "react";
import { Sun, Moon } from "lucide-react";

const THEME_KEY = "bps_theme_mode";

export function AnimatedThemeToggler({ className = "" }: { className?: string }) {
  const [isDark, setIsDark] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const saved = window.localStorage.getItem(THEME_KEY);
      const prefersDark = saved ? saved === "dark" : false;
      document.documentElement.classList.toggle("dark", prefersDark);
      setIsDark(prefersDark);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;

    const applyTheme = () => {
      document.documentElement.classList.toggle("dark", nextDark);
      window.localStorage.setItem(THEME_KEY, nextDark ? "dark" : "light");
      setIsDark(nextDark);
    };

    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };

    if (!doc.startViewTransition || !btnRef.current) {
      applyTheme();
      return;
    }

    const rect = btnRef.current.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = doc.startViewTransition(applyTheme);
    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 420,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {
        // Ignore if view transition animation is interrupted
      });
  };

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm transition hover:border-[#2563EB]/50 hover:scale-105 active:scale-95 ${className}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-amber-400" />
      ) : (
        <Moon className="h-4 w-4 text-[#2563EB]" />
      )}
    </button>
  );
}
