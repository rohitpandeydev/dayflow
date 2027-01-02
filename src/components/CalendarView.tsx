"use client";

import { useMemo, useState } from "react";
import {
  Bell,
  Calendar as CalendarIcon,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Plus,
  Trash2,
} from "lucide-react";
import type { Habit, HabitLog, Task } from "@/types";
import {
  addDays,
  formatTime12h,
  getMonthCalendarGrid,
  getWeekCalendarGrid,
  parseLocalDateKey,
  toLocalDateKey,
} from "@/lib/dates";
import {
  isHabitCompletedForDate,
  isHabitScheduledForDate,
} from "@/lib/habits";
import { HabitCard } from "./HabitCard";

interface CalendarViewProps {
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onToggleHabit: (habitId: string, dateKey: string) => void;
  onIncrementHabit: (habitId: string, dateKey: string, delta: number) => void;
  onDeleteHabit: (habitId: string) => void;
  onOpenAddForDate: (mode: "task" | "reminder" | "habit", dateKey: string) => void;
}

type AgendaFilter = "all" | "reminders" | "tasks" | "habits";

const WEEKDAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getTaskDateKey(task: Task): string | null {
  if (task.due_date) return task.due_date;
  if (task.remind_at) {
    const dt = new Date(task.remind_at);
    if (!Number.isNaN(dt.getTime())) return toLocalDateKey(dt);
  }
  return null;
}

export function CalendarView({
  tasks,
  habits,
  habitLogs,
  onToggleTask,
  onDeleteTask,
  onToggleHabit,
  onIncrementHabit,
  onDeleteHabit,
  onOpenAddForDate,
}: CalendarViewProps) {
  const today = toLocalDateKey();
  const initialDate = parseLocalDateKey(today);

  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [selectedDate, setSelectedDate] = useState(today);
  const [cursorYear, setCursorYear] = useState(initialDate.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(initialDate.getMonth());
  const [agendaFilter, setAgendaFilter] = useState<AgendaFilter>("all");

  // Index tasks by dateKey for fast calendar cell rendering
  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks) {
      const key = getTaskDateKey(task);
      if (!key) continue;
      const list = map.get(key) || [];
      list.push(task);
      map.set(key, list);
    }
    return map;
  }, [tasks]);

  const cells = useMemo(() => {
    if (viewMode === "week") {
      return getWeekCalendarGrid(selectedDate);
    }
    return getMonthCalendarGrid(cursorYear, cursorMonth);
  }, [viewMode, cursorYear, cursorMonth, selectedDate]);

  const monthTitle = useMemo(() => {
    const ref =
      viewMode === "week"
        ? parseLocalDateKey(selectedDate)
        : new Date(cursorYear, cursorMonth, 1);
    return ref.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });
  }, [viewMode, selectedDate, cursorYear, cursorMonth]);

  const handlePrev = () => {
    if (viewMode === "week") {
      const next = addDays(selectedDate, -7);
      const dt = parseLocalDateKey(next);
      setSelectedDate(next);
      setCursorYear(dt.getFullYear());
      setCursorMonth(dt.getMonth());
    } else {
      const dt = new Date(cursorYear, cursorMonth - 1, 1);
      setCursorYear(dt.getFullYear());
      setCursorMonth(dt.getMonth());
    }
  };

  const handleNext = () => {
    if (viewMode === "week") {
      const next = addDays(selectedDate, 7);
      const dt = parseLocalDateKey(next);
      setSelectedDate(next);
      setCursorYear(dt.getFullYear());
      setCursorMonth(dt.getMonth());
    } else {
      const dt = new Date(cursorYear, cursorMonth + 1, 1);
      setCursorYear(dt.getFullYear());
      setCursorMonth(dt.getMonth());
    }
  };

  const jumpToToday = () => {
    const dt = parseLocalDateKey(today);
    setSelectedDate(today);
    setCursorYear(dt.getFullYear());
    setCursorMonth(dt.getMonth());
  };

  // Selected day unified items
  const selectedDayTasks = useMemo(() => {
    const items = tasksByDate.get(selectedDate) || [];
    return [...items].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return (a.due_time || "99:99").localeCompare(b.due_time || "99:99");
    });
  }, [tasksByDate, selectedDate]);

  const selectedDayReminders = useMemo(
    () => selectedDayTasks.filter((t) => t.is_reminder || Boolean(t.remind_at)),
    [selectedDayTasks]
  );

  const selectedDayTodos = useMemo(
    () => selectedDayTasks.filter((t) => !t.is_reminder && !t.remind_at),
    [selectedDayTasks]
  );

  const selectedDayHabits = useMemo(
    () => habits.filter((h) => isHabitScheduledForDate(h, selectedDate)),
    [habits, selectedDate]
  );

  const selectedDayHabitsDone = useMemo(
    () =>
      selectedDayHabits.filter((h) =>
        isHabitCompletedForDate(h, selectedDate, habitLogs)
      ).length,
    [selectedDayHabits, selectedDate, habitLogs]
  );

  const selectedDateHeading = useMemo(() => {
    const dt = parseLocalDateKey(selectedDate);
    const label = dt.toLocaleDateString(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric",
    });
    return selectedDate === today ? `${label} · Today` : label;
  }, [selectedDate, today]);

  const showReminders = agendaFilter === "all" || agendaFilter === "reminders";
  const showTodos = agendaFilter === "all" || agendaFilter === "tasks";
  const showHabits = agendaFilter === "all" || agendaFilter === "habits";

  const hasVisibleItems =
    (showReminders && selectedDayReminders.length > 0) ||
    (showTodos && selectedDayTodos.length > 0) ||
    (showHabits && selectedDayHabits.length > 0);

  return (
    <div className="space-y-5">
      {/* Top Bar: Month Navigation & View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
            <CalendarIcon className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
              {monthTitle}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Reminders, tasks & habits in one view
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === "month"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === "week"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Week
            </button>
          </div>

          <button
            type="button"
            onClick={jumpToToday}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Today
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Split: Calendar Grid + Unified Day Agenda */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Calendar Grid */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/70">
          {/* Legend */}
          <div className="mb-3 flex flex-wrap items-center justify-end gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Reminders
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-indigo-500" />
              Tasks
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Habits
            </span>
          </div>

          {/* Weekday Headers */}
          <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {WEEKDAY_HEADERS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {cells.map((cell) => {
              const dayTasks = tasksByDate.get(cell.dateKey) || [];
              const reminderCount = dayTasks.filter(
                (t) => !t.completed && (t.is_reminder || Boolean(t.remind_at))
              ).length;
              const todoCount = dayTasks.filter(
                (t) => !t.completed && !t.is_reminder && !t.remind_at
              ).length;
              const scheduledHabits = habits.filter((h) =>
                isHabitScheduledForDate(h, cell.dateKey)
              );
              const doneHabits = scheduledHabits.filter((h) =>
                isHabitCompletedForDate(h, cell.dateKey, habitLogs)
              ).length;

              const isSelected = cell.dateKey === selectedDate;
              const isToday = cell.dateKey === today;
              const allHabitsDone =
                scheduledHabits.length > 0 && doneHabits === scheduledHabits.length;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => {
                    setSelectedDate(cell.dateKey);
                    const dt = parseLocalDateKey(cell.dateKey);
                    setCursorYear(dt.getFullYear());
                    setCursorMonth(dt.getMonth());
                  }}
                  className={`flex min-h-[58px] flex-col items-center justify-between rounded-xl border p-1.5 text-left transition sm:min-h-[76px] sm:items-stretch sm:p-2 ${
                    isSelected
                      ? "border-indigo-500 bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                      : isToday
                        ? "border-indigo-300 bg-indigo-50/70 text-slate-900 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-white"
                        : cell.inCurrentMonth
                          ? "border-slate-100 bg-slate-50/50 text-slate-800 hover:border-slate-300 dark:border-slate-800/80 dark:bg-slate-800/30 dark:text-slate-200 dark:hover:border-slate-700"
                          : "border-transparent bg-transparent text-slate-400 opacity-50 hover:opacity-80 dark:text-slate-600"
                  }`}
                >
                  <div className="flex w-full items-center justify-center sm:justify-between">
                    <span
                      className={`text-xs font-bold sm:text-sm ${
                        isToday && !isSelected
                          ? "text-indigo-600 dark:text-indigo-400"
                          : ""
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {allHabitsDone && (
                      <span
                        className={`hidden h-2 w-2 rounded-full sm:inline-block ${
                          isSelected ? "bg-emerald-300" : "bg-emerald-500"
                        }`}
                        title="All habits done!"
                      />
                    )}
                  </div>

                  {/* Mobile compact dots */}
                  <div className="mt-1 flex items-center justify-center gap-1 sm:hidden">
                    {reminderCount > 0 && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isSelected ? "bg-rose-200" : "bg-rose-500"
                        }`}
                      />
                    )}
                    {todoCount > 0 && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isSelected ? "bg-white" : "bg-indigo-500"
                        }`}
                      />
                    )}
                    {scheduledHabits.length > 0 && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          allHabitsDone
                            ? isSelected
                              ? "bg-emerald-300"
                              : "bg-emerald-500"
                            : doneHabits > 0
                              ? isSelected
                                ? "bg-emerald-200/80"
                                : "bg-emerald-400/70"
                              : isSelected
                                ? "bg-white/40"
                                : "bg-slate-300 dark:bg-slate-600"
                        }`}
                      />
                    )}
                  </div>

                  {/* Desktop / Tablet compact counts */}
                  <div className="mt-1 hidden flex-col gap-0.5 sm:flex">
                    {reminderCount > 0 && (
                      <span
                        className={`truncate rounded px-1 py-0.5 text-[10px] font-semibold leading-none ${
                          isSelected
                            ? "bg-white/20 text-white"
                            : "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
                        }`}
                      >
                        {reminderCount} alert{reminderCount > 1 ? "s" : ""}
                      </span>
                    )}
                    {todoCount > 0 && (
                      <span
                        className={`truncate rounded px-1 py-0.5 text-[10px] font-semibold leading-none ${
                          isSelected
                            ? "bg-white/20 text-white"
                            : "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                        }`}
                      >
                        {todoCount} task{todoCount > 1 ? "s" : ""}
                      </span>
                    )}
                    {scheduledHabits.length > 0 && (
                      <span
                        className={`truncate text-[10px] font-medium leading-tight ${
                          isSelected
                            ? "text-indigo-100"
                            : allHabitsDone
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-slate-400 dark:text-slate-500"
                        }`}
                      >
                        {doneHabits}/{scheduledHabits.length} habits
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Unified Agenda Panel */}
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                {selectedDateHeading}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {selectedDayReminders.length} reminder
                {selectedDayReminders.length === 1 ? "" : "s"} ·{" "}
                {selectedDayTodos.length} task
                {selectedDayTodos.length === 1 ? "" : "s"} ·{" "}
                {selectedDayHabitsDone}/{selectedDayHabits.length} habits
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenAddForDate("task", selectedDate)}
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Task
              </button>
              <button
                type="button"
                onClick={() => onOpenAddForDate("reminder", selectedDate)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Bell className="h-3 w-3 text-rose-500" />
                Alert
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", "All"],
                ["reminders", "Reminders"],
                ["tasks", "Tasks"],
                ["habits", "Habits"],
              ] as [AgendaFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setAgendaFilter(key)}
                className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
                  agendaFilter === key
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {!hasVisibleItems ? (
            <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center dark:border-slate-800">
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                Nothing scheduled for this filter.
              </p>
              <button
                type="button"
                onClick={() => onOpenAddForDate("task", selectedDate)}
                className="mt-3 inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
              >
                <Plus className="h-3.5 w-3.5" />
                Add item for {selectedDate}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Reminders Section */}
              {showReminders && selectedDayReminders.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    <Bell className="h-3.5 w-3.5" />
                    Reminders ({selectedDayReminders.length})
                  </div>
                  {selectedDayReminders.map((task) => (
                    <div
                      key={task.id}
                      className="group flex items-center gap-2.5 rounded-xl border border-rose-200/70 bg-rose-50/40 p-3 dark:border-rose-900/50 dark:bg-rose-950/20"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                          task.completed
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950"
                        }`}
                      >
                        {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-sm font-medium ${
                            task.completed
                              ? "text-slate-400 line-through"
                              : "text-slate-900 dark:text-slate-100"
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.due_time && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                            <Clock className="h-3 w-3" />
                            {formatTime12h(task.due_time)}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                        aria-label="Delete reminder"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Tasks Section */}
              {showTodos && selectedDayTodos.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    <CheckSquare className="h-3.5 w-3.5" />
                    Tasks ({selectedDayTodos.length})
                  </div>
                  {selectedDayTodos.map((task) => (
                    <div
                      key={task.id}
                      className="group flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                          task.completed
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950"
                        }`}
                      >
                        {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-sm font-medium ${
                            task.completed
                              ? "text-slate-400 line-through"
                              : "text-slate-900 dark:text-slate-100"
                          }`}
                        >
                          {task.title}
                        </p>
                        <span className="text-[11px] text-slate-400">
                          {task.category} · {task.priority}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                        aria-label="Delete task"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Habits Section */}
              {showHabits && selectedDayHabits.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    <Flame className="h-3.5 w-3.5" />
                    Habits ({selectedDayHabitsDone}/{selectedDayHabits.length})
                  </div>
                  <div className="space-y-2">
                    {selectedDayHabits.map((habit) => (
                      <HabitCard
                        key={habit.id}
                        habit={habit}
                        habitLogs={habitLogs}
                        selectedDate={selectedDate}
                        onToggle={onToggleHabit}
                        onIncrement={onIncrementHabit}
                        onDelete={onDeleteHabit}
                        compact
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
