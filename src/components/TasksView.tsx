"use client";

import { useMemo, useState } from "react";
import {
  Bell,
  Calendar,
  Check,
  Plus,
  Repeat,
  Search,
  Trash2,
  Flag,
} from "lucide-react";
import type { NewTaskInput, Priority, Task } from "@/types";
import { formatReadableDate, formatTime12h, toLocalDateKey } from "@/lib/dates";

interface TasksViewProps {
  tasks: Task[];
  onAddTask: (input: NewTaskInput) => Promise<Task | null>;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onOpenAddTask: () => void;
}

type FilterKey = "active" | "today" | "high" | "completed" | "all";

const PRIORITY_STYLES: Record<Priority, string> = {
  high: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  medium: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  low: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

export function TasksView({
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onOpenAddTask,
}: TasksViewProps) {
  const [filter, setFilter] = useState<FilterKey>("active");
  const [search, setSearch] = useState("");
  const [quickTitle, setQuickTitle] = useState("");
  const today = toLocalDateKey();

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (q && !t.title.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) {
          return false;
        }
        if (filter === "active") return !t.completed;
        if (filter === "today") return !t.completed && t.due_date === today;
        if (filter === "high") return !t.completed && t.priority === "high";
        if (filter === "completed") return t.completed;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const prioOrder = { high: 0, medium: 1, low: 2 };
        if (prioOrder[a.priority] !== prioOrder[b.priority]) {
          return prioOrder[a.priority] - prioOrder[b.priority];
        }
        return (a.due_date || "9999").localeCompare(b.due_date || "9999");
      });
  }, [tasks, filter, search, today]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    await onAddTask({
      title: quickTitle.trim(),
      due_date: today,
      priority: "medium",
      category: "Personal",
    });
    setQuickTitle("");
  };

  return (
    <div className="space-y-5">
      {/* Quick Add Input */}
      <form
        onSubmit={handleQuickAdd}
        className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm focus-within:border-indigo-500 dark:border-slate-800 dark:bg-slate-900/80"
      >
        <input
          type="text"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Quick add a task for today..."
          className="flex-1 bg-transparent px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
        />
        <button
          type="submit"
          disabled={!quickTitle.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
        <button
          type="button"
          onClick={onOpenAddTask}
          className="hidden rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:inline-flex dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Detailed
        </button>
      </form>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["active", "Active"],
              ["today", "Today"],
              ["high", "High Priority"],
              ["completed", "Completed"],
              ["all", "All"],
            ] as [FilterKey, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filter === key
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none sm:w-52 dark:border-slate-800 dark:bg-slate-900/70 dark:text-white"
          />
        </div>
      </div>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/50 px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900/40">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            No tasks match this view.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Use the quick-add box above or tap the Gemini mic to speak a task.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredTasks.map((task) => {
            const isOverdue =
              !task.completed && task.due_date && task.due_date < today;
            return (
              <div
                key={task.id}
                className={`group flex items-start gap-3 rounded-2xl border p-3.5 transition ${
                  task.completed
                    ? "border-slate-200/60 bg-slate-50/70 opacity-75 dark:border-slate-800/60 dark:bg-slate-900/40"
                    : "border-slate-200/80 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-slate-700"
                } shadow-sm`}
              >
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  aria-label={`Toggle ${task.title}`}
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                    task.completed
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : task.priority === "high"
                        ? "border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                        : "border-slate-300 hover:border-indigo-500 dark:border-slate-600"
                  }`}
                >
                  {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-medium ${
                        task.completed
                          ? "text-slate-400 line-through dark:text-slate-500"
                          : "text-slate-900 dark:text-slate-100"
                      }`}
                    >
                      {task.title}
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase ${PRIORITY_STYLES[task.priority]}`}
                    >
                      <Flag className="h-2.5 w-2.5" />
                      {task.priority}
                    </span>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {task.category}
                    </span>
                  </div>

                  {task.notes && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {task.notes}
                    </p>
                  )}

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    {task.due_date && (
                      <span
                        className={`inline-flex items-center gap-1 ${
                          isOverdue ? "font-semibold text-rose-600 dark:text-rose-400" : ""
                        }`}
                      >
                        <Calendar className="h-3 w-3" />
                        {formatReadableDate(task.due_date)}
                        {task.due_time ? ` · ${formatTime12h(task.due_time)}` : ""}
                      </span>
                    )}
                    {task.is_reminder && (
                      <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                        <Bell className="h-3 w-3" />
                        Reminder
                      </span>
                    )}
                    {task.recurrence !== "none" && (
                      <span className="inline-flex items-center gap-1">
                        <Repeat className="h-3 w-3" />
                        {task.recurrence}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteTask(task.id)}
                  title="Delete task"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 focus:opacity-100 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
