"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  CalendarDays,
  CheckSquare,
  Cloud,
  CloudOff,
  Flame,
  LayoutDashboard,
  Loader2,
  Mic,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
} from "lucide-react";
import type { AppTab } from "@/types";
import { useAppData } from "@/hooks/useAppData";
import { useNotifications } from "@/hooks/useNotifications";
import { AuthScreen } from "./AuthScreen";
import { TodayDashboard } from "./TodayDashboard";
import { CalendarView } from "./CalendarView";
import { TasksView } from "./TasksView";
import { RemindersView } from "./RemindersView";
import { HabitsView } from "./HabitsView";
import { VoiceAssistantModal } from "./VoiceAssistantModal";
import { AddItemModal } from "./AddItemModal";
import { SettingsModal } from "./SettingsModal";

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "today", label: "Today", icon: LayoutDashboard },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "tasks", label: "Tasks", icon: CheckSquare },
  { id: "reminders", label: "Reminders", icon: Bell },
  { id: "habits", label: "Habits", icon: Flame },
];

export function AppShell() {
  const data = useAppData();
  const notifications = useNotifications(
    data.tasks,
    data.habits,
    data.habitLogs
  );

  const [activeTab, setActiveTab] = useState<AppTab>("today");
  const [darkMode, setDarkMode] = useState(false);

  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voicePrefill, setVoicePrefill] = useState<string | undefined>(undefined);

  const [addOpen, setAddOpen] = useState(false);
  const [addMode, setAddMode] = useState<"task" | "reminder" | "habit">("task");
  const [addDate, setAddDate] = useState<string | undefined>(undefined);

  const [settingsOpen, setSettingsOpen] = useState(false);

  // Initialize theme from localStorage / OS preference
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem("dayflow_theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = saved ? saved === "dark" : prefersDark;
    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("dayflow_theme", next ? "dark" : "light");
  };

  // Keyboard shortcuts on macOS / tablet keyboards: Cmd+K or Ctrl+K -> Gemini Voice
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setVoicePrefill(undefined);
        setVoiceOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openVoice = (prefill?: string) => {
    setVoicePrefill(prefill);
    setVoiceOpen(true);
  };

  const openAdd = (mode: "task" | "reminder" | "habit", dateKey?: string) => {
    setAddMode(mode);
    setAddDate(dateKey);
    setAddOpen(true);
  };

  if (data.authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Loading Dayflow...
          </p>
        </div>
      </div>
    );
  }

  if (!data.user) {
    return (
      <AuthScreen
        onSignInWithEmail={data.signInWithEmail}
        onSignUpWithEmail={data.signUpWithEmail}
        onSignInWithGoogle={data.signInWithGoogle}
        onContinueLocal={data.enterLocalDemoMode}
      />
    );
  }

  const openTaskCount = data.tasks.filter((t) => !t.completed).length;
  const openReminderCount = data.tasks.filter(
    (t) => !t.completed && (t.is_reminder || Boolean(t.remind_at))
  ).length;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white p-4 md:flex dark:border-slate-800/80 dark:bg-slate-900/70">
        {/* Brand */}
        <div className="flex items-center justify-between px-2 py-1">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white shadow">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight">Dayflow</span>
              <div className="flex items-center gap-1 text-[10px] font-medium text-slate-400">
                {data.user.isLocalDemo ? (
                  <>
                    <CloudOff className="h-3 w-3 text-amber-500" />
                    <span>Local Mode</span>
                  </>
                ) : (
                  <>
                    <Cloud className="h-3 w-3 text-emerald-500" />
                    <span className="capitalize">{data.syncStatus}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleDarkMode}
            title="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        {/* Gemini Voice CTA */}
        <button
          type="button"
          onClick={() => openVoice()}
          className="mt-5 flex items-center justify-between rounded-2xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:brightness-110 active:scale-[0.98]"
        >
          <span className="flex items-center gap-2">
            <Mic className="h-4 w-4" />
            Gemini Voice
          </span>
          <kbd className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-medium">
            ⌘K
          </kbd>
        </button>

        {/* Navigation */}
        <nav className="mt-5 flex-1 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            const badge =
              id === "tasks"
                ? openTaskCount
                : id === "reminders"
                  ? openReminderCount
                  : null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/70"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {label}
                </span>
                {badge !== null && badge > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      active
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Actions */}
        <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => openAdd(activeTab === "habits" ? "habit" : "task")}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            New Task / Habit
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <Settings className="h-4 w-4" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-slate-800 dark:text-slate-200">
                {data.user.name}
              </p>
              <p className="truncate text-[10px] text-slate-400">
                Sync & Gemini Settings
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur-md md:hidden dark:border-slate-800/80 dark:bg-slate-900/85">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-bold">Dayflow</span>
              <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                {data.user.isLocalDemo ? "Local" : data.syncStatus}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => openAdd(activeTab === "habits" ? "habit" : "task")}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Add new item"
            >
              <Plus className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Open settings"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Scrollable View Area */}
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 sm:px-6 md:pb-10 md:pt-8">
          {activeTab === "today" && (
            <TodayDashboard
              userName={data.user.name}
              tasks={data.tasks}
              habits={data.habits}
              habitLogs={data.habitLogs}
              onToggleTask={data.toggleTask}
              onToggleHabit={data.toggleHabitForDate}
              onIncrementHabit={data.incrementHabit}
              onDeleteHabit={data.deleteHabit}
              onOpenVoice={openVoice}
              onOpenAddModal={(m) => openAdd(m)}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === "calendar" && (
            <CalendarView
              tasks={data.tasks}
              habits={data.habits}
              habitLogs={data.habitLogs}
              onToggleTask={data.toggleTask}
              onDeleteTask={data.deleteTask}
              onToggleHabit={data.toggleHabitForDate}
              onIncrementHabit={data.incrementHabit}
              onDeleteHabit={data.deleteHabit}
              onOpenAddForDate={(mode, dateKey) => openAdd(mode, dateKey)}
            />
          )}

          {activeTab === "tasks" && (
            <TasksView
              tasks={data.tasks}
              onAddTask={data.addTask}
              onToggleTask={data.toggleTask}
              onDeleteTask={data.deleteTask}
              onOpenAddTask={() => openAdd("task")}
            />
          )}

          {activeTab === "reminders" && (
            <RemindersView
              tasks={data.tasks}
              notificationPermission={notifications.permission}
              onRequestNotifications={notifications.requestPermission}
              onToggleTask={data.toggleTask}
              onUpdateTask={data.updateTask}
              onDeleteTask={data.deleteTask}
              onOpenAddReminder={() => openAdd("reminder")}
            />
          )}

          {activeTab === "habits" && (
            <HabitsView
              habits={data.habits}
              habitLogs={data.habitLogs}
              onToggleHabit={data.toggleHabitForDate}
              onIncrementHabit={data.incrementHabit}
              onDeleteHabit={data.deleteHabit}
              onOpenAddHabit={() => openAdd("habit")}
            />
          )}
        </main>
      </div>

      {/* Floating Mobile Gemini Mic FAB */}
      <button
        type="button"
        onClick={() => openVoice()}
        aria-label="Open Gemini Voice Assistant"
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white shadow-xl shadow-indigo-500/35 transition hover:scale-105 active:scale-95 md:hidden"
      >
        <Mic className="h-6 w-6" />
      </button>

      {/* Mobile Bottom Tab Navigation (Android Phone friendly) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200/80 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur-md md:hidden dark:border-slate-800/80 dark:bg-slate-900/95">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                active
                  ? "text-indigo-600 dark:text-indigo-400"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <VoiceAssistantModal
        isOpen={voiceOpen}
        initialPrompt={voicePrefill}
        tasks={data.tasks}
        habits={data.habits}
        habitLogs={data.habitLogs}
        onClose={() => setVoiceOpen(false)}
        onExecuteActions={data.executeGeminiActions}
      />

      <AddItemModal
        isOpen={addOpen}
        initialMode={addMode}
        initialDate={addDate}
        onClose={() => setAddOpen(false)}
        onAddTask={data.addTask}
        onAddHabit={data.addHabit}
      />

      <SettingsModal
        isOpen={settingsOpen}
        user={data.user}
        supabaseReady={data.supabaseReady}
        syncStatus={data.syncStatus}
        syncError={data.syncError}
        notificationPermission={notifications.permission}
        onClose={() => setSettingsOpen(false)}
        onGoToSignIn={data.leaveLocalDemoMode}
        onSignOut={data.signOut}
        onRefreshSync={data.refreshSync}
        onTestNotification={notifications.sendTestNotification}
        onResetDemoData={data.resetDemoData}
      />
    </div>
  );
}
