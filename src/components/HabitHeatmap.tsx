"use client";

import { useMemo } from "react";
import type { Habit, HabitLog } from "@/types";
import { getLastNDays, parseLocalDateKey, toLocalDateKey } from "@/lib/dates";
import { isHabitCompletedForDate, isHabitScheduledForDate } from "@/lib/habits";

interface HabitHeatmapProps {
  habits: Habit[];
  habitLogs: HabitLog[];
  days?: number;
}

export function HabitHeatmap({
  habits,
  habitLogs,
  days = 70,
}: HabitHeatmapProps) {
  const today = toLocalDateKey();

  const cells = useMemo(() => {
    const dateKeys = getLastNDays(days, today);
    return dateKeys.map((dateKey) => {
      if (habits.length === 0) {
        return { dateKey, ratio: 0, completed: 0, scheduled: 0 };
      }
      let scheduled = 0;
      let completed = 0;
      for (const h of habits) {
        if (isHabitScheduledForDate(h, dateKey)) {
          scheduled++;
          if (isHabitCompletedForDate(h, dateKey, habitLogs)) {
            completed++;
          }
        }
      }
      const ratio = scheduled > 0 ? completed / scheduled : 0;
      return { dateKey, ratio, completed, scheduled };
    });
  }, [habits, habitLogs, days, today]);

  const getColorClass = (ratio: number, scheduled: number) => {
    if (scheduled === 0 || ratio === 0) {
      return "bg-slate-200/80 dark:bg-slate-800/90";
    }
    if (ratio < 0.35) return "bg-indigo-200 dark:bg-indigo-900/80";
    if (ratio < 0.7) return "bg-indigo-400 dark:bg-indigo-600/90";
    if (ratio < 1) return "bg-indigo-500 dark:bg-indigo-500";
    return "bg-emerald-500 dark:bg-emerald-400";
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Consistency Heatmap
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Last {days} days across all scheduled habits
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <span>Less</span>
          <span className="h-2.5 w-2.5 rounded-[3px] bg-slate-200 dark:bg-slate-800" />
          <span className="h-2.5 w-2.5 rounded-[3px] bg-indigo-300 dark:bg-indigo-900" />
          <span className="h-2.5 w-2.5 rounded-[3px] bg-indigo-500" />
          <span className="h-2.5 w-2.5 rounded-[3px] bg-emerald-500 dark:bg-emerald-400" />
          <span>100%</span>
        </div>
      </div>

      <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-x-auto pb-1">
        {cells.map((cell) => {
          const readable = parseLocalDateKey(cell.dateKey).toLocaleDateString(
            undefined,
            { month: "short", day: "numeric" }
          );
          return (
            <div
              key={cell.dateKey}
              title={`${readable}: ${cell.completed}/${cell.scheduled} habits completed`}
              className={`h-3.5 w-3.5 rounded-[4px] transition-transform hover:scale-125 ${getColorClass(
                cell.ratio,
                cell.scheduled
              )} ${cell.dateKey === today ? "ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900" : ""}`}
            />
          );
        })}
      </div>
    </div>
  );
}
