"use client";

import { useMemo } from "react";
import {
  Bell,
  BellRing,
  Check,
  Clock,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import type { Task } from "@/types";
import {
  addDays,
  combineDateAndTimeToISO,
  formatRemindAt,
  toLocalDateKey,
} from "@/lib/dates";

interface RemindersViewProps {
  tasks: Task[];
  notificationPermission: NotificationPermission | "unsupported";
  onRequestNotifications: () => void;
  onToggleTask: (id: string) => void;
  onUpdateTask: (id: string, patch: Partial<Task>) => void;
  onDeleteTask: (id: string) => void;
  onOpenAddReminder: () => void;
}

export function RemindersView({
  tasks,
  notificationPermission,
  onRequestNotifications,
  onToggleTask,
  onUpdateTask,
  onDeleteTask,
  onOpenAddReminder,
}: RemindersViewProps) {
  const reminders = useMemo(
    () =>
      tasks
        .filter((t) => t.is_reminder || Boolean(t.remind_at))
        .sort((a, b) => {
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          return (a.remind_at || "9999").localeCompare(b.remind_at || "9999");
        }),
    [tasks]
  );

  const nowMs = Date.now();
  const today = toLocalDateKey();

  const overdue = reminders.filter(
    (r) => !r.completed && r.remind_at && new Date(r.remind_at).getTime() < nowMs
  );
  const upcoming = reminders.filter(
    (r) => !r.completed && (!r.remind_at || new Date(r.remind_at).getTime() >= nowMs)
  );
  const completed = reminders.filter((r) => r.completed);

  const snoozeByHours = (task: Task, hours: number) => {
    const next = new Date(Date.now() + hours * 60 * 60 * 1000);
    const dueDate = toLocalDateKey(next);
    const dueTime = `${String(next.getHours()).padStart(2, "0")}:${String(
      next.getMinutes()
    ).padStart(2, "0")}`;
    onUpdateTask(task.id, {
      due_date: dueDate,
      due_time: dueTime,
      remind_at: next.toISOString(),
    });
  };

  const snoozeTomorrowMorning = (task: Task) => {
    const tomorrow = addDays(today, 1);
    onUpdateTask(task.id, {
      due_date: tomorrow,
      due_time: "09:00",
      remind_at: combineDateAndTimeToISO(tomorrow, "09:00"),
    });
  };

  const renderGroup = (title: string, items: Task[], accentClass: string) => {
    if (items.length === 0) return null;
    return (
      <section className="space-y-2.5">
        <h3
          className={`text-xs font-semibold uppercase tracking-wider ${accentClass}`}
        >
          {title} ({items.length})
        </h3>
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900/80"
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => onToggleTask(item.id)}
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                  item.completed
                    ? "border-emerald-500 bg-emerald-500 text-white"
                    : "border-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60"
                }`}
              >
                {item.completed && <Check className="h-3 w-3 stroke-[3]" />}
              </button>
              <div>
                <p
                  className={`text-sm font-semibold ${
                    item.completed
                      ? "text-slate-400 line-through"
                      : "text-slate-900 dark:text-white"
                  }`}
                >
                  {item.title}
                </p>
                {item.notes && (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {item.notes}
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400">
                    <Clock className="h-3.5 w-3.5" />
                    {formatRemindAt(item.remind_at) || "No time set"}
                  </span>
                  {item.recurrence !== "none" && (
                    <span className="inline-flex items-center gap-1">
                      <Repeat className="h-3 w-3" />
                      {item.recurrence}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pl-8 sm:pl-0">
              {!item.completed && (
                <>
                  <button
                    type="button"
                    onClick={() => snoozeByHours(item, 1)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    +1h
                  </button>
                  <button
                    type="button"
                    onClick={() => snoozeTomorrowMorning(item)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Tomorrow 9am
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onDeleteTask(item.id)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                title="Delete reminder"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </section>
    );
  };

  return (
    <div className="space-y-6">
      {/* Notification Banner */}
      {notificationPermission !== "granted" && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 sm:flex-row sm:items-center dark:border-indigo-900/80 dark:bg-indigo-950/40">
          <div className="flex items-start gap-3">
            <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <div>
              <h3 className="text-sm font-semibold text-indigo-950 dark:text-indigo-100">
                Enable device reminder notifications
              </h3>
              <p className="text-xs text-indigo-700/80 dark:text-indigo-300/80">
                Get native alerts on macOS & Android when tasks or habits are due.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRequestNotifications}
            className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Enable Alerts
          </button>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Reminders
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Time-based alerts synced across all your devices
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddReminder}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          New Reminder
        </button>
      </div>

      {reminders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/50 px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900/40">
          <Bell className="mb-3 h-8 w-8 text-indigo-500" />
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            No reminders scheduled
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tap the mic and say &ldquo;Remind me to call Alex tomorrow at 11am&rdquo;.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {renderGroup("Overdue", overdue, "text-rose-600 dark:text-rose-400")}
          {renderGroup("Upcoming", upcoming, "text-indigo-600 dark:text-indigo-400")}
          {renderGroup("Completed", completed, "text-slate-400 dark:text-slate-500")}
        </div>
      )}
    </div>
  );
}
