"use client";

import { useState } from "react";
import { CheckCircle2, Flame, Lock, Mail, Mic, Sparkles, User } from "lucide-react";

interface AuthScreenProps {
  onSignInWithEmail: (email: string, password: string) => Promise<{ error: string | null }>;
  onSignUpWithEmail: (
    email: string,
    password: string,
    name?: string
  ) => Promise<{ error: string | null; needsEmailConfirm: boolean }>;
  onSignInWithGoogle: () => Promise<{ error: string | null }>;
  onContinueLocal: () => void;
}

export function AuthScreen({
  onSignInWithEmail,
  onSignUpWithEmail,
  onSignInWithGoogle,
  onContinueLocal,
}: AuthScreenProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setLoading(true);
    setError(null);
    setInfoMessage(null);

    if (mode === "signin") {
      const res = await onSignInWithEmail(email, password);
      if (res.error) {
        setError(res.error);
      }
      setLoading(false);
    } else {
      if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        setLoading(false);
        return;
      }
      const res = await onSignUpWithEmail(email, password, name);
      if (res.error) {
        setError(res.error);
      } else if (res.needsEmailConfirm) {
        setInfoMessage(
          "Account created! Check your email inbox for the confirmation link (or turn off 'Confirm email' in Supabase → Authentication → Providers → Email for instant login)."
        );
      }
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    setError(null);
    const res = await onSignInWithGoogle();
    if (res.error) {
      setError(res.error);
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/25">
          <Sparkles className="h-6 w-6" />
        </div>

        <h1 className="mt-4 text-center text-2xl font-bold text-slate-900 dark:text-white">
          Welcome to Dayflow
        </h1>
        <p className="mt-1.5 text-center text-xs text-slate-500 dark:text-slate-400">
          To-Do, Reminders & Habitify-style tracker synced in real time across macOS, Android phone & tablet.
        </p>

        {/* Sign In / Create Account Switcher */}
        <div className="mt-5 grid grid-cols-2 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
              setInfoMessage(null);
            }}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              mode === "signin"
                ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
              setInfoMessage(null);
            }}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              mode === "signup"
                ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {mode === "signup" && (
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-slate-800"
              />
            </div>
          )}

          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-slate-800"
            />
          </div>

          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="password"
              required
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "signup" ? "Create password (6+ chars)" : "Password"}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-slate-800"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 p-3 text-xs text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </p>
          )}

          {infoMessage && (
            <p className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              {infoMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {loading
              ? "Please wait..."
              : mode === "signin"
                ? "Sign In & Sync"
                : "Create Free Account"}
          </button>
        </form>

        <div className="mt-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span className="text-[11px] text-slate-400">or</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.48-1.66 4.35-5.51 4.35-3.32 0-6.02-2.75-6.02-6.18s2.7-6.18 6.02-6.18c1.89 0 3.15.8 3.88 1.5l2.64-2.54C16.99 3.16 14.78 2.2 12.17 2.2 6.66 2.2 2.2 6.66 2.2 12.17s4.46 9.97 9.97 9.97c5.75 0 9.57-4.04 9.57-9.74 0-.65-.07-1.15-.39-1.3z"
              />
            </svg>
            Google
          </button>

          <button
            type="button"
            onClick={onContinueLocal}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Local Demo
          </button>
        </div>

        <div className="mt-5 flex items-center justify-center gap-4 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-indigo-500" /> Tasks
          </span>
          <span className="inline-flex items-center gap-1">
            <Flame className="h-3.5 w-3.5 text-amber-500" /> Habits
          </span>
          <span className="inline-flex items-center gap-1">
            <Mic className="h-3.5 w-3.5 text-fuchsia-500" /> Gemini Voice
          </span>
        </div>
      </div>
    </div>
  );
}
