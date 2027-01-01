import type { Habit, HabitLog } from "@/types";
import { addDays, parseLocalDateKey, toLocalDateKey } from "@/lib/dates";

export function isHabitScheduledForDate(habit: Habit, dateKey: string): boolean {
  const dayOfWeek = parseLocalDateKey(dateKey).getDay(); // 0=Sun..6=Sat
  return habit.frequency_days.includes(dayOfWeek);
}

export function getHabitCountForDate(
  habitId: string,
  dateKey: string,
  logs: HabitLog[]
): number {
  const found = logs.find((l) => l.habit_id === habitId && l.log_date === dateKey);
  return found ? found.count : 0;
}

export function isHabitCompletedForDate(
  habit: Habit,
  dateKey: string,
  logs: HabitLog[]
): boolean {
  return getHabitCountForDate(habit.id, dateKey, logs) >= habit.target_count;
}

export interface HabitStats {
  currentStreak: number;
  bestStreak: number;
  totalCompletions: number;
  completionRate30d: number;
}

export function calculateHabitStats(
  habit: Habit,
  logs: HabitLog[],
  referenceDateKey: string = toLocalDateKey()
): HabitStats {
  const completedDates = new Set<string>();
  for (const log of logs) {
    if (log.habit_id === habit.id && log.count >= habit.target_count) {
      completedDates.add(log.log_date);
    }
  }

  // Current streak: walk backwards from today (or yesterday if today isn't completed yet)
  let currentStreak = 0;
  let cursor = referenceDateKey;

  // If scheduled today and not completed yet, allow streak to continue from yesterday
  if (
    isHabitScheduledForDate(habit, cursor) &&
    !completedDates.has(cursor)
  ) {
    cursor = addDays(cursor, -1);
  }

  for (let i = 0; i < 365; i++) {
    if (!isHabitScheduledForDate(habit, cursor)) {
      cursor = addDays(cursor, -1);
      continue;
    }
    if (completedDates.has(cursor)) {
      currentStreak++;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  // Best streak over the last 365 days
  let bestStreak = 0;
  let running = 0;
  for (let i = 364; i >= 0; i--) {
    const day = addDays(referenceDateKey, -i);
    if (!isHabitScheduledForDate(habit, day)) continue;
    if (completedDates.has(day)) {
      running++;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 0;
    }
  }

  // 30-day completion rate
  let scheduled30 = 0;
  let completed30 = 0;
  for (let i = 0; i < 30; i++) {
    const day = addDays(referenceDateKey, -i);
    if (isHabitScheduledForDate(habit, day)) {
      scheduled30++;
      if (completedDates.has(day)) completed30++;
    }
  }

  return {
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    totalCompletions: completedDates.size,
    completionRate30d:
      scheduled30 > 0 ? Math.round((completed30 / scheduled30) * 100) : 0,
  };
}

export const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

export const HABIT_COLORS = [
  "#6366f1", // Indigo
  "#10b981", // Emerald
  "#f59e0b", // Amber
  "#ec4899", // Pink
  "#06b6d4", // Cyan
  "#8b5cf6", // Violet
  "#f97316", // Orange
  "#ef4444", // Rose
];

export const HABIT_ICONS = [
  "🏃",
  "💧",
  "📚",
  "🧘",
  "💻",
  "🥗",
  "💊",
  "✍️",
  "🎸",
  "😴",
  "🚶",
  "✨",
];

export const TASK_CATEGORIES = [
  "Personal",
  "Work",
  "Health",
  "Errands",
  "Learning",
];
