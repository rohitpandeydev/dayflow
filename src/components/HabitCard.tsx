"use client";

import { Check, Flame, Minus, Plus, Trash2, Clock } from "lucide-react";
import type { Habit, HabitLog } from "@/types";
import { formatTime12h, getLastNDays } from "@/lib/dates";
import {
  calculateHabitStats,
  getHabitCountForDate,
  isHabitCompletedForDate,
} from "@/lib/habits";

interface HabitCardProps {
  habit: Habit;
  habitLogs: HabitLog[];
  selectedDate: string;
  onToggle: (habitId: string, dateKey: string) => void;
  onIncrement: (habitId: string, dateKey: string, delta: number) => void;
  onDelete: (habitId: string) => void;
  compact?: boolean;
}

export function HabitCard({
  habit,
  habitLogs,
  selectedDate,
  onToggle,
  onIncrement,
  onDelete,
  compact = false,
}: HabitCardProps) {
  const count = getHabitCountForDate(habit.id, selectedDate, habitLogs);
  const completed = count >= habit.target_count;
  const pct = Math.min(100, Math.round((count / habit.target_count) * 100));
  const stats = calculateHabitStats(habit, habitLogs, selectedDate);
  const last7 = getLastNDays(7, selectedDate);

  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border transition-all ${
        completed
          ? "border-emerald-300/70 bg-emerald-50/40 dark:border-emerald-800/70 dark:bg-emerald-950/20"
          : "border-slate-200/80 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-slate-700"
      } ${compact ? "p-3" : "p-4"} shadow-sm`}
    >
      {/* Subtle bottom progress bar */}
      <div className="absolute inset-x-0 bottom-0 h-1 bg-slate-100 dark:bg-slate-800/80">
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${pct}%`,
            backgroundColor: completed ? "#10b981" : habit.color,
          }}
        />
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => onToggle(habit.id, selectedDate)}
            aria-label={`Toggle ${habit.name}`}
            className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl transition-transform active:scale-95"
            style={{
              backgroundColor: completed ? "#10b98122" : `${habit.color}1a`,
              border: `1.5px solid ${completed ? "#10b981" : `${habit.color}55`}`,
            }}
          >
            <span>{habit.icon}</span>
            {completed && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                <Check className="h-2.5 w-2.5 stroke-[3]" />
              </span>
            )}
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h4
                className={`truncate text-sm font-semibold ${
                  completed
                    ? "text-emerald-900 dark:text-emerald-200"
                    : "text-slate-900 dark:text-slate-100"
                }`}
              >
                {habit.name}
              </h4>
              {stats.currentStreak > 0 && (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
                  <Flame className="h-3 w-3 fill-amber-500 text-amber-500" />
                  {stats.currentStreak}d
                </span>
              )}
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {count}/{habit.target_count} {habit.unit}
              </span>
              {habit.reminder_time && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatTime12h(habit.reminder_time)}
                </span>
              )}
              {!compact && (
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  {stats.completionRate30d}% (30d)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          {habit.target_count > 1 ? (
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => onIncrement(habit.id, selectedDate, -1)}
                disabled={count <= 0}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-white disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-700"
                aria-label="Decrease count"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onIncrement(habit.id, selectedDate, 1)}
                className="flex h-7 w-7 items-center justify-center rounded-lg font-medium text-white shadow-sm transition active:scale-95"
                style={{ backgroundColor: completed ? "#10b981" : habit.color }}
                aria-label="Increase count"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onToggle(habit.id, selectedDate)}
              className={`flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition active:scale-95 ${
                completed
                  ? "bg-emerald-500 text-white shadow-sm"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              {completed ? "Done" : "Check"}
            </button>
          )}

          {!compact && (
            <button
              type="button"
              onClick={() => onDelete(habit.id)}
              title="Delete habit"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 focus:opacity-100 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 7-day Habitify mini dots */}
      {!compact && (
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
          <div className="flex items-center gap-1.5">
            {last7.map((d) => {
              const isDone = isHabitCompletedForDate(habit, d, habitLogs);
              const isSelected = d === selectedDate;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onToggle(habit.id, d)}
                  title={`Toggle ${d}`}
                  className={`h-4 w-4 rounded-full transition-transform hover:scale-110 ${
                    isSelected ? "ring-2 ring-slate-400 ring-offset-1 dark:ring-offset-slate-900" : ""
                  }`}
                  style={{
                    backgroundColor: isDone ? habit.color : "transparent",
                    border: isDone ? "none" : "1.5px solid rgba(148,163,184,0.45)",
                  }}
                />
              );
            })}
          </div>
          <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
            Best streak: {stats.bestStreak}d
          </span>
        </div>
      )}
    </div>
  );
}
