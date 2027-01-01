"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  Cloud,
  CloudOff,
  KeyRound,
  LogOut,
  RefreshCw,
  RotateCcw,
  Smartphone,
  X,
} from "lucide-react";
import type { AppUser } from "@/types";
import type { SyncStatus } from "@/hooks/useAppData";

interface SettingsModalProps {
  isOpen: boolean;
  user: AppUser | null;
  supabaseReady: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  notificationPermission: NotificationPermission | "unsupported";
  onClose: () => void;
  onGoToSignIn: () => void;
  onSignOut: () => void;
  onRefreshSync: () => void;
  onTestNotification: () => void;
  onResetDemoData: () => void;
}

const LOCAL_GEMINI_KEY = "dayflow_custom_gemini_api_key";

export function SettingsModal({
  isOpen,
  user,
  supabaseReady,
  syncStatus,
  syncError,
  notificationPermission,
  onClose,
  onGoToSignIn,
  onSignOut,
  onRefreshSync,
  onTestNotification,
  onResetDemoData,
}: SettingsModalProps) {
  const [geminiKey, setGeminiKey] = useState("");
  const [savedKeyMsg, setSavedKeyMsg] = useState(false);

  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;
    setGeminiKey(window.localStorage.getItem(LOCAL_GEMINI_KEY) || "");
    setSavedKeyMsg(false);
  }, [isOpen]);

  if (!isOpen) return null;

  const saveGeminiKey = () => {
    if (typeof window === "undefined") return;
    if (geminiKey.trim()) {
      window.localStorage.setItem(LOCAL_GEMINI_KEY, geminiKey.trim());
    } else {
      window.localStorage.removeItem(LOCAL_GEMINI_KEY);
    }
    setSavedKeyMsg(true);
    setTimeout(() => setSavedKeyMsg(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Sync, Gemini AI & Device Setup
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Cloud Sync Section */}
          <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {user?.isLocalDemo ? (
                  <CloudOff className="h-5 w-5 text-amber-500" />
                ) : (
                  <Cloud className="h-5 w-5 text-emerald-500" />
                )}
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {user?.isLocalDemo
                      ? "Local Testing Mode (This Mac)"
                      : "Supabase Cloud Sync Active"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {user?.isLocalDemo
                      ? supabaseReady
                        ? "Sign in with Email/Password to sync across Android & macOS."
                        : "Add NEXT_PUBLIC_SUPABASE_URL & ANON_KEY in .env.local to enable cloud sync."
                      : `Signed in as ${user?.email} (${syncStatus})`}
                  </p>
                </div>
              </div>
            </div>

            {syncError && (
              <p className="mt-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                {syncError}
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              {user?.isLocalDemo ? (
                <>
                  {supabaseReady && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToSignIn();
                      }}
                      className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                      Sign In / Create Account
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onResetDemoData}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Sample Data
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onRefreshSync}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Sync Now
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Gemini API Key Override (Optional for quick testing) */}
          <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Google Gemini API Key (Optional Browser Override)
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Recommended: set <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">GEMINI_API_KEY</code> in{" "}
              <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">.env.local</code> or Vercel. Or paste a free key from Google AI Studio below to test voice right now:
            </p>
            <div className="mt-2.5 flex gap-2">
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIza..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="button"
                onClick={saveGeminiKey}
                className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900"
              >
                {savedKeyMsg ? "Saved!" : "Save"}
              </button>
            </div>
          </div>

          {/* Notifications */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 text-indigo-500" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Device Reminders
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Status: <span className="capitalize">{notificationPermission}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onTestNotification}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Test Alert
            </button>
          </div>

          {/* Install as App Guide */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Install as Native-Style App (PWA)
              </h3>
            </div>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <li>
                <strong>macOS (Chrome / Edge / Safari):</strong> Click the Install App icon in the address bar (or File → Add to Dock in Safari).
              </li>
              <li>
                <strong>Android Phone & Tablet (Chrome):</strong> Open your Vercel URL → tap menu (⋮) → <em>Install app</em> / <em>Add to Home screen</em>.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
