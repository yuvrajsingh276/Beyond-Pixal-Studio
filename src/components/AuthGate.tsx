"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { Eye, EyeOff, Lock, Sparkles, UserCheck } from "lucide-react";
import { AnimatedThemeToggler } from "@/components/magicui/AnimatedThemeToggler";
import { inputClass, labelClass, primaryBtnClass } from "@/components/ui/StudioUI";

const AUTH_KEY = "bps_auth_user_v2";

function rememberUser(username?: string) {
  try {
    if (username) window.localStorage.setItem(AUTH_KEY, username);
    else window.localStorage.removeItem(AUTH_KEY);
  } catch { /* The signed server session is authoritative even if storage is blocked. */ }
}

const FIXED_USERS = [
  { id: "Yuvraj", label: "Yuvraj", badge: "Admin" },
  { id: "Shuvashish", label: "Shuvashish", badge: "Team" },
  { id: "Advit", label: "Advit", badge: "Team" },
] as const;

interface AuthContextValue {
  user: string | null;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  logout: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const [selectedUser, setSelectedUser] = useState<string>("Yuvraj");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const restoreSession = async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        if (!res.ok) {
          rememberUser();
          return;
        }
        const data = await res.json();
        if (!cancelled && data?.authenticated && typeof data.username === "string") {
          rememberUser(data.username);
          setUser(data.username);
        } else {
          rememberUser();
        }
      } catch {
        // Fail closed: localStorage alone must never authenticate a user.
        rememberUser();
      } finally {
        if (!cancelled) setReady(true);
      }
    };
    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: selectedUser, password }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        rememberUser(data.username);
        if (window.location.pathname !== "/") {
          window.location.replace("/");
          return;
        }
        setUser(data.username);
        setPassword("");
      } else {
        setError(data?.error || "Incorrect password.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
        cache: "no-store",
      });
      if (!res.ok) return;
      rememberUser();
      setUser(null);
    } catch {
      // Keep the authenticated UI in place if the server could not clear the HttpOnly cookie.
    }
  };

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)]">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center bg-[var(--bg-page)] px-4 py-10">
        <div className="absolute right-5 top-5">
          <AnimatedThemeToggler />
        </div>

        <div className="w-full max-w-md rounded-[24px] border border-[var(--border-card)] bg-[var(--bg-card)] p-6 shadow-xl sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#1E3A8A] shadow-md shadow-[#2563EB]/25">
              <Sparkles className="h-6 w-6 text-white" />
            </div>
            <h1 className="mt-4 font-heading text-2xl font-bold text-[var(--text-primary)]">
              Beyond Pixels Studio
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Select your name and enter your password
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-5">
            <div>
              <p id="select-user-label" className={labelClass}>Select User</p>
              <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="select-user-label">
                {FIXED_USERS.map((u) => {
                  const active = selectedUser === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedUser(u.id);
                        setError(null);
                      }}
                      className={`flex flex-col items-center justify-center rounded-2xl border px-2 py-3 text-center transition ${
                        active
                          ? "border-[#2563EB] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD] ring-2 ring-[#2563EB]/25"
                          : "border-[var(--border-card)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[#2563EB]/40"
                      }`}
                    >
                      <UserCheck className={`h-4 w-4 mb-1 ${active ? "text-[#2563EB]" : "text-[var(--text-muted)]"}`} />
                      <span className="font-heading text-xs font-bold">{u.label}</span>
                      <span className="mt-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                        {u.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="studio-password" className={labelClass}>Password for {selectedUser}</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  id="studio-password"
                  name="password"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "login-error" : undefined}
                  type={showPass ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  className={inputClass + " pl-10 pr-14"}
                  placeholder={`Enter ${selectedUser}'s password`}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label={showPass ? "Hide password" : "Show password"}
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div id="login-error" role="alert" className="rounded-xl border border-[#DC2626]/30 bg-[#DC2626]/10 px-3.5 py-2.5 text-sm font-medium text-[#B91C1C] dark:text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={primaryBtnClass + " w-full justify-center"}
            >
              {loading ? "Signing in..." : `Sign In as ${selectedUser}`}
            </button>
          </form>

          <p className="mt-5 text-center text-[11px] text-[var(--text-muted)]">
            Contact your workspace admin if you need password assistance.
          </p>
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
