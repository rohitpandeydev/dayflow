"use client";

import { useMemo } from "react";
import {
  Bell,
  Check,
  CheckCircle2,
  Flame,
  Mic,
  Plus,
  Sparkles,
} from "lucide-react";
import type { AppTab, Habit, HabitLog, Task } from "@/types";
import {
  formatReadableDate,
  formatTime12h,
  getGreeting,
  toLocalDateKey,
} from "@/lib/dates";
import {
  calculateHabitStats,
  isHabitCompletedForDate,
  isHabitScheduledForDate,
} from "@/lib/habits";
import { HabitCard } from "./HabitCard";

interface TodayDashboardProps {
  userName: string;
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  onToggleTask: (id: string) => void;
  onToggleHabit: (habitId: string, dateKey: string) => void;
  onIncrementHabit: (habitId: string, dateKey: string, delta: number) => void;
  onDeleteHabit: (habitId: string) => void;
  onOpenVoice: (prefill?: string) => void;
  onOpenAddModal: (tab: "task" | "habit") => void;
  onNavigate: (tab: AppTab) => void;
}

export function TodayDashboard({
  userName,
  tasks,
  habits,
  habitLogs,
  onToggleTask,
  onToggleHabit,
  onIncrementHabit,
  onDeleteHabit,
  onOpenVoice,
  onOpenAddModal,
  onNavigate,
}: TodayDashboardProps) {
  const today = toLocalDateKey();

  const todayTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          !t.completed &&
          (!t.due_date || t.due_date <= today)
      ),
    [tasks, today]
  );

  const completedTodayTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.completed &&
          t.completed_at &&
          toLocalDateKey(new Date(t.completed_at)) === today
      ),
    [tasks, today]
  );

  const todayHabits = useMemo(
    () => habits.filter((h) => isHabitScheduledForDate(h, today)),
    [habits, today]
  );

  const completedTodayHabits = useMemo(
    () =>
      todayHabits.filter((h) => isHabitCompletedForDate(h, today, habitLogs)),
    [todayHabits, today, habitLogs]
  );

  const bestActiveStreak = useMemo(() => {
    let best = 0;
    for (const h of habits) {
      const s = calculateHabitStats(h, habitLogs, today).currentStreak;
      if (s > best) best = s;
    }
    return best;
  }, [habits, habitLogs, today]);

  const totalTodayItems = todayTasks.length + completedTodayTasks.length + todayHabits.length;
  const doneTodayItems = completedTodayTasks.length + completedTodayHabits.length;
  const overallPct =
    totalTodayItems > 0 ? Math.round((doneTodayItems / totalTodayItems) * 100) : 0;

  const formattedToday = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* Hero Banner with Gemini Voice Prompt */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-6 text-white shadow-lg shadow-indigo-500/20">
        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-indigo-100/90">
              {formattedToday}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              {getGreeting()}, {userName.split(" ")[0]}
            </h1>
            <p className="mt-1.5 max-w-lg text-sm text-indigo-100/90">
              {doneTodayItems} of {totalTodayItems} items completed today ({overallPct}%).
              Speak to Gemini to check off habits or add reminders hands-free.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenVoice()}
            className="inline-flex shrink-0 items-center justify-center gap-2.5 rounded-2xl bg-white px-5 py-3.5 text-sm font-bold text-indigo-700 shadow-lg transition hover:bg-indigo-50 active:scale-[0.98]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
              <Mic className="h-4 w-4" />
            </span>
            Speak to Gemini
          </button>
        </div>

        {/* Quick Voice Suggestion Pills */}
        <div className="relative z-10 mt-5 flex flex-wrap gap-2">
          {[
            "Mark morning workout done",
            "Log 2 glasses of water",
            "Remind me to pay bills tomorrow at 10am",
            "What's left for today?",
          ].map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onOpenVoice(prompt)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/25"
            >
              <Sparkles className="h-3 w-3 text-amber-200" />
              &ldquo;{prompt}&rdquo;
            </button>
          ))}
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate("tasks")}
          className="rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-sm transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-indigo-700"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Tasks Left</span>
            <CheckCircle2 className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {todayTasks.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {completedTodayTasks.length} done today
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("habits")}
          className="rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-sm transition hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-emerald-700"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Habits Today</span>
            <Sparkles className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {completedTodayHabits.length}/{todayHabits.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {todayHabits.length > 0
              ? `${Math.round((completedTodayHabits.length / todayHabits.length) * 100)}% complete`
              : "Add a habit"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("habits")}
          className="rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-sm transition hover:border-amber-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-amber-700"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Top Streak</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {bestActiveStreak}d
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">Keep it going!</p>
        </button>
      </div>

      {/* Main 2-Column Dashboard Grid (Responsive for macOS & Android Tablet) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Today's Tasks & Reminders */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Today&apos;s Focus
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenAddModal("task")}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Task
              </button>
              <button
                type="button"
                onClick={() => onNavigate("tasks")}
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                View all
              </button>
            </div>
          </div>

          {todayTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/50 p-6 text-center dark:border-slate-800 dark:bg-slate-900/40">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                You&apos;re all caught up for today! 🎉
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {todayTasks.slice(0, 6).map((task) => (
                <div
                  key={task.id}
                  className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/80"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    aria-label={`Complete ${task.title}`}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                      task.priority === "high"
                        ? "border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                        : "border-slate-300 hover:border-indigo-500 dark:border-slate-600"
                    }`}
                  >
                    {task.completed && <Check className="h-3 w-3" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {task.title}
                    </p>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {task.due_date && (
                        <span
                          className={
                            task.due_date < today
                              ? "font-semibold text-rose-500"
                              : ""
                          }
                        >
                          {formatReadableDate(task.due_date)}
                          {task.due_time ? ` · ${formatTime12h(task.due_time)}` : ""}
                        </span>
                      )}
                      {task.is_reminder && (
                        <span className="inline-flex items-center gap-0.5 text-indigo-500">
                          <Bell className="h-3 w-3" />
                          Alert
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Today's Habits */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Today&apos;s Habits
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenAddModal("habit")}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Habit
              </button>
              <button
                type="button"
                onClick={() => onNavigate("habits")}
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Journal
              </button>
            </div>
          </div>

          {todayHabits.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/50 p-6 text-center dark:border-slate-800 dark:bg-slate-900/40">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                No habits scheduled today.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {todayHabits.map((habit) => (
                <HabitCard
                  key={habit.id}
                  habit={habit}
                  habitLogs={habitLogs}
                  selectedDate={today}
                  onToggle={onToggleHabit}
                  onIncrement={onIncrementHabit}
                  onDelete={onDeleteHabit}
                  compact
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
