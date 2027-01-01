"use client";

import { useMemo, useState } from "react";
import { Plus, Sparkles, Sun, Sunrise, Moon, Clock3 } from "lucide-react";
import type { Habit, HabitLog, TimeOfDay } from "@/types";
import { getLastNDays, parseLocalDateKey, toLocalDateKey } from "@/lib/dates";
import { isHabitCompletedForDate, isHabitScheduledForDate } from "@/lib/habits";
import { HabitCard } from "./HabitCard";
import { HabitHeatmap } from "./HabitHeatmap";

interface HabitsViewProps {
  habits: Habit[];
  habitLogs: HabitLog[];
  onToggleHabit: (habitId: string, dateKey: string) => void;
  onIncrementHabit: (habitId: string, dateKey: string, delta: number) => void;
  onDeleteHabit: (habitId: string) => void;
  onOpenAddHabit: () => void;
}

const TIME_SECTIONS: {
  key: TimeOfDay;
  label: string;
  icon: typeof Sunrise;
}[] = [
  { key: "morning", label: "Morning", icon: Sunrise },
  { key: "afternoon", label: "Afternoon", icon: Sun },
  { key: "evening", label: "Evening", icon: Moon },
  { key: "anytime", label: "Anytime", icon: Clock3 },
];

export function HabitsView({
  habits,
  habitLogs,
  onToggleHabit,
  onIncrementHabit,
  onDeleteHabit,
  onOpenAddHabit,
}: HabitsViewProps) {
  const today = toLocalDateKey();
  const [selectedDate, setSelectedDate] = useState(today);
  const weekDays = useMemo(() => getLastNDays(7, today), [today]);

  const scheduledForDate = useMemo(
    () => habits.filter((h) => isHabitScheduledForDate(h, selectedDate)),
    [habits, selectedDate]
  );

  const completedCount = useMemo(
    () =>
      scheduledForDate.filter((h) =>
        isHabitCompletedForDate(h, selectedDate, habitLogs)
      ).length,
    [scheduledForDate, selectedDate, habitLogs]
  );

  const progressPct =
    scheduledForDate.length > 0
      ? Math.round((completedCount / scheduledForDate.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header + Progress Ring Summary */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex items-center gap-4">
          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                className="text-slate-100 dark:text-slate-800"
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="#10b981"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 26}`}
                strokeDashoffset={`${2 * Math.PI * 26 * (1 - progressPct / 100)}`}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute text-sm font-bold text-slate-900 dark:text-slate-100">
              {progressPct}%
            </span>
          </div>

          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Habit Journal
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {completedCount} of {scheduledForDate.length} habits done{" "}
              {selectedDate === today ? "today" : `on ${selectedDate}`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAddHabit}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          New Habit
        </button>
      </div>

      {/* 7-Day Date Strip */}
      <div className="grid grid-cols-7 gap-2">
        {weekDays.map((dateKey) => {
          const dt = parseLocalDateKey(dateKey);
          const dayShort = dt.toLocaleDateString(undefined, { weekday: "short" });
          const dayNum = dt.getDate();
          const isSelected = dateKey === selectedDate;
          const isToday = dateKey === today;
          const sched = habits.filter((h) => isHabitScheduledForDate(h, dateKey));
          const done = sched.filter((h) =>
            isHabitCompletedForDate(h, dateKey, habitLogs)
          );
          const allDone = sched.length > 0 && done.length === sched.length;

          return (
            <button
              key={dateKey}
              type="button"
              onClick={() => setSelectedDate(dateKey)}
              className={`flex flex-col items-center rounded-2xl border py-2.5 transition ${
                isSelected
                  ? "border-indigo-500 bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                  : "border-slate-200/80 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:border-slate-700"
              }`}
            >
              <span
                className={`text-[11px] font-medium ${
                  isSelected
                    ? "text-indigo-100"
                    : "text-slate-400 dark:text-slate-500"
                }`}
              >
                {dayShort}
              </span>
              <span className="mt-0.5 text-base font-bold">{dayNum}</span>
              <span
                className={`mt-1 h-1.5 w-1.5 rounded-full ${
                  allDone
                    ? isSelected
                      ? "bg-emerald-300"
                      : "bg-emerald-500"
                    : isToday
                      ? isSelected
                        ? "bg-white/70"
                        : "bg-indigo-500"
                      : "bg-transparent"
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Time-of-Day Habit Groups (Habitify style) */}
      {scheduledForDate.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/40">
          <Sparkles className="mb-3 h-8 w-8 text-indigo-500" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            No habits scheduled for this day
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Build daily momentum with morning, afternoon, and evening routines — or just tell Gemini to add one.
          </p>
          <button
            type="button"
            onClick={onOpenAddHabit}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Create Your First Habit
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {TIME_SECTIONS.map(({ key, label, icon: Icon }) => {
            const items = scheduledForDate.filter((h) => h.time_of_day === key);
            if (items.length === 0) return null;
            return (
              <section key={key}>
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Icon className="h-4 w-4 text-indigo-500" />
                  <span>{label}</span>
                  <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] dark:bg-slate-800">
                    {
                      items.filter((h) =>
                        isHabitCompletedForDate(h, selectedDate, habitLogs)
                      ).length
                    }
                    /{items.length}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {items.map((habit) => (
                    <HabitCard
                      key={habit.id}
                      habit={habit}
                      habitLogs={habitLogs}
                      selectedDate={selectedDate}
                      onToggle={onToggleHabit}
                      onIncrement={onIncrementHabit}
                      onDelete={onDeleteHabit}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* 70-day Consistency Heatmap */}
      <HabitHeatmap habits={habits} habitLogs={habitLogs} days={70} />
    </div>
  );
}
