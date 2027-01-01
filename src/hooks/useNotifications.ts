"use client";

import { useCallback, useEffect, useState } from "react";
import type { Habit, HabitLog, Task } from "@/types";
import { toLocalDateKey } from "@/lib/dates";
import { isHabitCompletedForDate, isHabitScheduledForDate } from "@/lib/habits";

const FIRED_KEY = "dayflow_fired_notifications_v1";

function getFiredSet(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(FIRED_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function markFired(key: string) {
  if (typeof window === "undefined") return;
  const set = getFiredSet();
  set.add(key);
  const trimmed = Array.from(set).slice(-200);
  window.localStorage.setItem(FIRED_KEY, JSON.stringify(trimmed));
}

export function useNotifications(
  tasks: Task[],
  habits: Habit[],
  habitLogs: HabitLog[]
) {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    "default"
  );

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    setPermission(Notification.permission);

    // Register PWA Service Worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore SW registration failure in restricted environments
      });
    }
  }, []);

  const showNotification = useCallback(async (title: string, body: string) => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;

    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg && "showNotification" in reg) {
        await reg.showNotification(title, {
          body,
          icon: "/icons/icon.svg",
          badge: "/icons/icon.svg",
          tag: `dayflow-${Date.now()}`,
        });
        return;
      }
    } catch {
      // Fall back to window Notification
    }

    new Notification(title, {
      body,
      icon: "/icons/icon.svg",
    });
  }, []);

  const requestPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported");
      return "unsupported" as const;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      await showNotification(
        "Dayflow Reminders Enabled",
        "You'll receive alerts on macOS & Android for due reminders and habits."
      );
    }
    return result;
  }, [showNotification]);

  const sendTestNotification = useCallback(async () => {
    if (permission !== "granted") {
      const res = await requestPermission();
      if (res !== "granted") return;
    } else {
      await showNotification(
        "Dayflow Test Reminder",
        "Notifications are working smoothly on this device!"
      );
    }
  }, [permission, requestPermission, showNotification]);

  // Check due reminders & habit times every 30 seconds
  useEffect(() => {
    if (permission !== "granted") return;

    const checkDue = () => {
      const now = new Date();
      const nowMs = now.getTime();
      const today = toLocalDateKey(now);
      const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`;
      const fired = getFiredSet();

      // 1. Check task reminders (within past 5 minutes up to now)
      for (const task of tasks) {
        if (task.completed || !task.remind_at) continue;
        const remindMs = new Date(task.remind_at).getTime();
        const fireId = `task:${task.id}:${task.remind_at}`;
        if (
          !Number.isNaN(remindMs) &&
          remindMs <= nowMs &&
          nowMs - remindMs <= 5 * 60 * 1000 &&
          !fired.has(fireId)
        ) {
          markFired(fireId);
          showNotification(`Reminder: ${task.title}`, task.notes || "Due now in Dayflow");
        }
      }

      // 2. Check daily habit reminder times
      for (const habit of habits) {
        if (!habit.reminder_time) continue;
        if (!isHabitScheduledForDate(habit, today)) continue;
        if (isHabitCompletedForDate(habit, today, habitLogs)) continue;

        const fireId = `habit:${habit.id}:${today}:${habit.reminder_time}`;
        if (habit.reminder_time === currentHHMM && !fired.has(fireId)) {
          markFired(fireId);
          showNotification(
            `${habit.icon} Habit Reminder: ${habit.name}`,
            `Time for your ${habit.time_of_day} habit (${habit.target_count} ${habit.unit}).`
          );
        }
      }
    };

    checkDue();
    const timer = window.setInterval(checkDue, 30_000);
    return () => window.clearInterval(timer);
  }, [permission, tasks, habits, habitLogs, showNotification]);

  return {
    permission,
    requestPermission,
    sendTestNotification,
  };
}
