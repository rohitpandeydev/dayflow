"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type {
  NewHabitInput,
  NewTaskInput,
  Priority,
  Recurrence,
  TimeOfDay,
} from "@/types";
import { toLocalDateKey } from "@/lib/dates";
import {
  DAY_LABELS,
  HABIT_COLORS,
  HABIT_ICONS,
  TASK_CATEGORIES,
} from "@/lib/habits";

interface AddItemModalProps {
  isOpen: boolean;
  initialMode: "task" | "reminder" | "habit";
  initialDate?: string;
  onClose: () => void;
  onAddTask: (input: NewTaskInput) => Promise<unknown>;
  onAddHabit: (input: NewHabitInput) => Promise<unknown>;
}

export function AddItemModal({
  isOpen,
  initialMode,
  initialDate,
  onClose,
  onAddTask,
  onAddHabit,
}: AddItemModalProps) {
  const [mode, setMode] = useState<"task" | "habit">(
    initialMode === "habit" ? "habit" : "task"
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Task state
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [category, setCategory] = useState("Personal");
  const [dueDate, setDueDate] = useState(toLocalDateKey());
  const [dueTime, setDueTime] = useState("");
  const [isReminder, setIsReminder] = useState(initialMode === "reminder");
  const [recurrence, setRecurrence] = useState<Recurrence>("none");

  // Habit state
  const [habitName, setHabitName] = useState("");
  const [habitDesc, setHabitDesc] = useState("");
  const [habitIcon, setHabitIcon] = useState("🏃");
  const [habitColor, setHabitColor] = useState(HABIT_COLORS[0]);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("morning");
  const [frequencyDays, setFrequencyDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [targetCount, setTargetCount] = useState("1");
  const [unit, setUnit] = useState("times");
  const [habitReminderTime, setHabitReminderTime] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setSaving(false);
    setMode(initialMode === "habit" ? "habit" : "task");
    setIsReminder(initialMode === "reminder");
    setDueDate(initialDate || toLocalDateKey());
    if (initialMode === "reminder") {
      setDueTime((prev) => prev || "18:00");
    }
  }, [isOpen, initialMode, initialDate]);

  if (!isOpen) return null;

  const toggleDay = (day: number) => {
    setFrequencyDays((prev) =>
      prev.includes(day)
        ? prev.length > 1
          ? prev.filter((d) => d !== day)
          : prev
        : [...prev, day].sort()
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (mode === "task") {
      if (!title.trim()) {
        setFormError("Please enter a task title.");
        return;
      }
      setSaving(true);
      try {
        await onAddTask({
          title: title.trim(),
          notes: notes.trim(),
          priority,
          category,
          due_date: dueDate || null,
          due_time: dueTime || null,
          is_reminder: isReminder || Boolean(dueTime),
          recurrence,
        });
        setTitle("");
        setNotes("");
        setDueTime("");
        onClose();
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Could not save task. Please try again."
        );
      } finally {
        setSaving(false);
      }
    } else {
      if (!habitName.trim()) {
        setFormError("Please enter a habit name.");
        return;
      }
      const parsedTarget = Math.max(1, parseInt(targetCount, 10) || 1);
      setSaving(true);
      try {
        await onAddHabit({
          name: habitName.trim(),
          description: habitDesc.trim(),
          icon: habitIcon,
          color: habitColor,
          time_of_day: timeOfDay,
          frequency_days: frequencyDays,
          target_count: parsedTarget,
          unit: unit.trim() || "times",
          reminder_time: habitReminderTime || null,
        });
        setHabitName("");
        setHabitDesc("");
        setTargetCount("1");
        setUnit("times");
        setHabitReminderTime("");
        onClose();
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Could not create habit. Please try again."
        );
      } finally {
        setSaving(false);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900">
        {/* Sticky Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode("task");
                setFormError(null);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === "task"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Task / Reminder
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("habit");
                setFormError(null);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === "habit"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Habit
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Form Body + Sticky Footer */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {formError && (
              <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                {formError}
              </div>
            )}

            {mode === "task" ? (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Pay credit card bill"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional details..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-slate-800"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Reminder Time
                    </label>
                    <input
                      type="time"
                      value={dueTime}
                      onChange={(e) => {
                        setDueTime(e.target.value);
                        if (e.target.value) setIsReminder(true);
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Priority
                    </label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as Priority)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {TASK_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Repeat
                    </label>
                    <select
                      value={recurrence}
                      onChange={(e) => setRecurrence(e.target.value as Recurrence)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="none">No repeat</option>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isReminder}
                    onChange={(e) => setIsReminder(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  Show in Reminders tab & trigger device notification
                </label>
              </>
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Habit Name
                  </label>
                  <input
                    type="text"
                    required
                    value={habitName}
                    onChange={(e) => setHabitName(e.target.value)}
                    placeholder="e.g., Read 20 Pages"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 dark:focus:bg-slate-800"
                  />
                </div>

                {/* Icon Picker */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Icon
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {HABIT_ICONS.map((icon) => (
                      <button
                        key={icon}
                        type="button"
                        onClick={() => setHabitIcon(icon)}
                        className={`flex h-9 w-9 items-center justify-center rounded-xl text-lg transition ${
                          habitIcon === icon
                            ? "bg-indigo-100 ring-2 ring-indigo-500 dark:bg-indigo-950"
                            : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800"
                        }`}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color Picker */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Accent Color
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {HABIT_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setHabitColor(color)}
                        className={`h-7 w-7 rounded-full transition ${
                          habitColor === color
                            ? "scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900"
                            : ""
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>

                {/* Time of Day */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Time of Day
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(["morning", "afternoon", "evening", "anytime"] as TimeOfDay[]).map(
                      (slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setTimeOfDay(slot)}
                          className={`rounded-xl py-2 text-xs font-semibold capitalize transition ${
                            timeOfDay === slot
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {slot}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Days of Week */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Repeat Days
                  </label>
                  <div className="grid grid-cols-7 gap-1.5">
                    {DAY_LABELS.map((label, idx) => {
                      const active = frequencyDays.includes(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => toggleDay(idx)}
                          className={`rounded-xl py-2 text-xs font-bold transition ${
                            active
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Target & Reminder (2 cols on small mobile, 3 on wider screens) */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Daily Goal
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={999}
                      value={targetCount}
                      onChange={(e) => setTargetCount(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Unit
                    </label>
                    <input
                      type="text"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      placeholder="glasses, mins..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Reminder Time (Optional)
                    </label>
                    <input
                      type="time"
                      value={habitReminderTime}
                      onChange={(e) => setHabitReminderTime(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Sticky Action Footer — Always visible above Android keyboard / nav bar */}
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 bg-white px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : mode === "task"
                  ? "Save Task"
                  : "Create Habit"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
