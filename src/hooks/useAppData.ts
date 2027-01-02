"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  loadLocalStore,
  resetLocalStore,
  saveLocalStore,
} from "@/lib/localStore";
import {
  combineDateAndTimeToISO,
  getNextRecurrenceDate,
  toLocalDateKey,
} from "@/lib/dates";
import type {
  AppUser,
  GeminiAction,
  Habit,
  HabitLog,
  NewHabitInput,
  NewTaskInput,
  Task,
} from "@/types";

export type SyncStatus = "local" | "syncing" | "synced" | "error";

const DEMO_MODE_KEY = "dayflow_prefer_local_demo";

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function useAppData() {
  const supabaseReady = isSupabaseConfigured();
  const supabase = useMemo(() => createClient(), []);

  const [user, setUser] = useState<AppUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    supabaseReady ? "syncing" : "local"
  );
  const [syncError, setSyncError] = useState<string | null>(null);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);

  const tasksRef = useRef<Task[]>(tasks);
  const habitsRef = useRef<Habit[]>(habits);
  const habitLogsRef = useRef<HabitLog[]>(habitLogs);

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);
  useEffect(() => {
    habitsRef.current = habits;
  }, [habits]);
  useEffect(() => {
    habitLogsRef.current = habitLogs;
  }, [habitLogs]);

  const enterLocalDemoMode = useCallback(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DEMO_MODE_KEY, "1");
    }
    const localData = loadLocalStore();
    setTasks(localData.tasks);
    setHabits(localData.habits);
    setHabitLogs(localData.habitLogs);
    setUser({
      id: "local-demo-user",
      email: "local@dayflow.app",
      name: "Local Mode",
      isLocalDemo: true,
    });
    setSyncStatus("local");
    setAuthLoading(false);
  }, []);

  const fetchSupabaseData = useCallback(
    async (userId: string) => {
      if (!supabase) return;
      setSyncStatus("syncing");
      setSyncError(null);
      try {
        const [tasksRes, habitsRes, logsRes] = await Promise.all([
          supabase
            .from("tasks")
            .select("*")
            .eq("user_id", userId)
            .order("created_at", { ascending: false }),
          supabase
            .from("habits")
            .select("*")
            .eq("user_id", userId)
            .eq("archived", false)
            .order("created_at", { ascending: true }),
          supabase
            .from("habit_logs")
            .select("*")
            .eq("user_id", userId)
            .order("log_date", { ascending: false })
            .limit(1500),
        ]);

        if (tasksRes.error) throw tasksRes.error;
        if (habitsRes.error) throw habitsRes.error;
        if (logsRes.error) throw logsRes.error;

        setTasks((tasksRes.data as Task[]) || []);
        setHabits((habitsRes.data as Habit[]) || []);
        setHabitLogs((logsRes.data as HabitLog[]) || []);
        setSyncStatus("synced");
      } catch (err) {
        const errObj = err as { message?: string; code?: string; hint?: string } | null;
        const msg =
          errObj?.message ||
          (err instanceof Error ? err.message : null) ||
          "Could not load synced data. Have you run supabase/schema.sql?";
        const detail = errObj?.code ? `[${errObj.code}] ${msg}` : msg;
        console.warn("Supabase fetch error:", detail);
        setSyncStatus("error");
        setSyncError(detail);
      }
    },
    [supabase]
  );

  // Initialize Auth
  useEffect(() => {
    let active = true;

    if (!supabase) {
      enterLocalDemoMode();
      return;
    }

    const init = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!active) return;

      if (session?.user) {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(DEMO_MODE_KEY);
        }
        const u = session.user;
        setUser({
          id: u.id,
          email: u.email || "",
          name:
            (u.user_metadata?.full_name as string) ||
            (u.user_metadata?.name as string) ||
            u.email?.split("@")[0] ||
            "User",
          avatarUrl: u.user_metadata?.avatar_url as string | undefined,
          isLocalDemo: false,
        });
        setAuthLoading(false);
        await fetchSupabaseData(u.id);
      } else if (
        typeof window !== "undefined" &&
        window.localStorage.getItem(DEMO_MODE_KEY) === "1"
      ) {
        enterLocalDemoMode();
      } else {
        setUser(null);
        setAuthLoading(false);
      }
    };

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!active) return;
      if (session?.user) {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(DEMO_MODE_KEY);
        }
        const u = session.user;
        setUser({
          id: u.id,
          email: u.email || "",
          name:
            (u.user_metadata?.full_name as string) ||
            (u.user_metadata?.name as string) ||
            u.email?.split("@")[0] ||
            "User",
          avatarUrl: u.user_metadata?.avatar_url as string | undefined,
          isLocalDemo: false,
        });
        setAuthLoading(false);
        await fetchSupabaseData(u.id);
      } else if (
        typeof window === "undefined" ||
        window.localStorage.getItem(DEMO_MODE_KEY) !== "1"
      ) {
        setUser(null);
        setTasks([]);
        setHabits([]);
        setHabitLogs([]);
        setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, enterLocalDemoMode, fetchSupabaseData]);

  // Persist local demo mode changes & cross-tab sync
  useEffect(() => {
    if (!user?.isLocalDemo) return;
    saveLocalStore({ tasks, habits, habitLogs });
  }, [user, tasks, habits, habitLogs]);

  useEffect(() => {
    if (!user?.isLocalDemo) return;
    const onStorage = () => {
      const updated = loadLocalStore();
      setTasks(updated.tasks);
      setHabits(updated.habits);
      setHabitLogs(updated.habitLogs);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [user]);

  // Real-time Supabase sync across macOS, Android phone & tablet
  useEffect(() => {
    if (!supabase || !user || user.isLocalDemo) return;

    const channel = supabase
      .channel(`dayflow-sync-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tasks",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const incoming = payload.new as Task;
            setTasks((prev) =>
              prev.some((t) => t.id === incoming.id)
                ? prev.map((t) => (t.id === incoming.id ? incoming : t))
                : [incoming, ...prev]
            );
          } else if (payload.eventType === "UPDATE") {
            const incoming = payload.new as Task;
            setTasks((prev) =>
              prev.map((t) => (t.id === incoming.id ? incoming : t))
            );
          } else if (payload.eventType === "DELETE") {
            const deletedId = (payload.old as { id?: string }).id;
            if (deletedId) {
              setTasks((prev) => prev.filter((t) => t.id !== deletedId));
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "habits",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const incoming = payload.new as Habit;
            if (!incoming.archived) {
              setHabits((prev) =>
                prev.some((h) => h.id === incoming.id)
                  ? prev.map((h) => (h.id === incoming.id ? incoming : h))
                  : [...prev, incoming]
              );
            }
          } else if (payload.eventType === "UPDATE") {
            const incoming = payload.new as Habit;
            if (incoming.archived) {
              setHabits((prev) => prev.filter((h) => h.id !== incoming.id));
            } else {
              setHabits((prev) =>
                prev.map((h) => (h.id === incoming.id ? incoming : h))
              );
            }
          } else if (payload.eventType === "DELETE") {
            const deletedId = (payload.old as { id?: string }).id;
            if (deletedId) {
              setHabits((prev) => prev.filter((h) => h.id !== deletedId));
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "habit_logs",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT" || payload.eventType === "UPDATE") {
            const incoming = payload.new as HabitLog;
            setHabitLogs((prev) => {
              const idx = prev.findIndex(
                (l) =>
                  l.id === incoming.id ||
                  (l.habit_id === incoming.habit_id &&
                    l.log_date === incoming.log_date)
              );
              if (idx >= 0) {
                const next = [...prev];
                next[idx] = incoming;
                return next;
              }
              return [incoming, ...prev];
            });
          } else if (payload.eventType === "DELETE") {
            const deletedId = (payload.old as { id?: string }).id;
            if (deletedId) {
              setHabitLogs((prev) => prev.filter((l) => l.id !== deletedId));
            }
          }
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setSyncStatus("synced");
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, user]);

  // Auth actions
  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!supabase) return { error: "Supabase is not configured yet." };
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      return { error: error?.message || null };
    },
    [supabase]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, name?: string) => {
      if (!supabase) return { error: "Supabase is not configured yet.", needsEmailConfirm: false };
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: name?.trim() ? { full_name: name.trim() } : undefined,
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        return { error: error.message, needsEmailConfirm: false };
      }
      return {
        error: null,
        needsEmailConfirm: !data.session,
      };
    },
    [supabase]
  );

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return { error: "Supabase is not configured yet." };
    const redirectTo = `${window.location.origin}/auth/callback`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    return { error: error?.message || null };
  }, [supabase]);

  const leaveLocalDemoMode = useCallback(() => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(DEMO_MODE_KEY);
    }
    setUser(null);
  }, []);

  const signOut = useCallback(async () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(DEMO_MODE_KEY);
    }
    if (supabase && user && !user.isLocalDemo) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setTasks([]);
    setHabits([]);
    setHabitLogs([]);
  }, [supabase, user]);

  const refreshSync = useCallback(async () => {
    if (!user || user.isLocalDemo) return;
    await fetchSupabaseData(user.id);
  }, [user, fetchSupabaseData]);

  // TASK CRUD
  const addTask = useCallback(
    async (input: NewTaskInput): Promise<Task | null> => {
      if (!user) return null;
      const now = new Date().toISOString();
      const dueDate = input.due_date ?? null;
      const dueTime = input.due_time ?? null;
      const isReminder = Boolean(input.is_reminder || input.remind_at || dueTime);
      const remindAt =
        input.remind_at ??
        (isReminder ? combineDateAndTimeToISO(dueDate || toLocalDateKey(), dueTime) : null);

      const newTask: Task = {
        id: generateId(),
        user_id: user.id,
        title: input.title.trim(),
        notes: input.notes?.trim() || "",
        completed: false,
        completed_at: null,
        priority: input.priority || "medium",
        due_date: dueDate,
        due_time: dueTime,
        category: input.category || "Personal",
        is_reminder: isReminder,
        remind_at: remindAt,
        recurrence: input.recurrence || "none",
        created_at: now,
        updated_at: now,
      };

      setTasks((prev) => [newTask, ...prev]);

      if (supabase && !user.isLocalDemo) {
        setSyncStatus("syncing");
        const { data, error } = await supabase
          .from("tasks")
          .insert({
            id: newTask.id,
            user_id: user.id,
            title: newTask.title,
            notes: newTask.notes,
            completed: false,
            priority: newTask.priority,
            due_date: newTask.due_date,
            due_time: newTask.due_time,
            category: newTask.category,
            is_reminder: newTask.is_reminder,
            remind_at: newTask.remind_at,
            recurrence: newTask.recurrence,
          })
          .select()
          .single();

        if (error) {
          console.warn("Add task error:", error.message);
          setSyncStatus("error");
          setSyncError(error.message);
          setTasks((prev) => prev.filter((t) => t.id !== newTask.id));
          throw new Error(error.message);
        } else if (data) {
          setTasks((prev) =>
            prev.map((t) => (t.id === newTask.id ? (data as Task) : t))
          );
          setSyncStatus("synced");
        }
      }

      return newTask;
    },
    [user, supabase]
  );

  const updateTask = useCallback(
    async (id: string, patch: Partial<Task>) => {
      if (!user) return;
      const now = new Date().toISOString();
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...patch, updated_at: now } : t))
      );

      if (supabase && !user.isLocalDemo) {
        setSyncStatus("syncing");
        const { error } = await supabase
          .from("tasks")
          .update(patch)
          .eq("id", id)
          .eq("user_id", user.id);

        if (error) {
          setSyncStatus("error");
          setSyncError(error.message);
        } else {
          setSyncStatus("synced");
        }
      }
    },
    [user, supabase]
  );

  const toggleTask = useCallback(
    async (id: string, forceCompleted?: boolean) => {
      const target = tasksRef.current.find((t) => t.id === id);
      if (!target) return;
      const nextCompleted =
        typeof forceCompleted === "boolean" ? forceCompleted : !target.completed;
      const completedAt = nextCompleted ? new Date().toISOString() : null;

      await updateTask(id, {
        completed: nextCompleted,
        completed_at: completedAt,
      });

      // Spawn next recurring task when completing a recurring task
      if (nextCompleted && target.recurrence !== "none") {
        const nextDue = getNextRecurrenceDate(target.due_date, target.recurrence);
        if (nextDue) {
          await addTask({
            title: target.title,
            notes: target.notes,
            priority: target.priority,
            due_date: nextDue,
            due_time: target.due_time,
            category: target.category,
            is_reminder: target.is_reminder,
            recurrence: target.recurrence,
          });
        }
      }
    },
    [updateTask, addTask]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      if (!user) return;
      setTasks((prev) => prev.filter((t) => t.id !== id));

      if (supabase && !user.isLocalDemo) {
        setSyncStatus("syncing");
        const { error } = await supabase
          .from("tasks")
          .delete()
          .eq("id", id)
          .eq("user_id", user.id);
        if (error) {
          setSyncStatus("error");
          setSyncError(error.message);
        } else {
          setSyncStatus("synced");
        }
      }
    },
    [user, supabase]
  );

  // HABIT CRUD
  const addHabit = useCallback(
    async (input: NewHabitInput): Promise<Habit | null> => {
      if (!user) return null;
      const now = new Date().toISOString();
      const newHabit: Habit = {
        id: generateId(),
        user_id: user.id,
        name: input.name.trim(),
        description: input.description?.trim() || "",
        icon: input.icon || "✨",
        color: input.color || "#6366f1",
        time_of_day: input.time_of_day || "anytime",
        frequency_days: input.frequency_days || [0, 1, 2, 3, 4, 5, 6],
        target_count: Math.max(1, input.target_count || 1),
        unit: input.unit?.trim() || "times",
        reminder_time: input.reminder_time || null,
        archived: false,
        created_at: now,
        updated_at: now,
      };

      setHabits((prev) => [...prev, newHabit]);

      if (supabase && !user.isLocalDemo) {
        setSyncStatus("syncing");
        const { data, error } = await supabase
          .from("habits")
          .insert({
            id: newHabit.id,
            user_id: user.id,
            name: newHabit.name,
            description: newHabit.description,
            icon: newHabit.icon,
            color: newHabit.color,
            time_of_day: newHabit.time_of_day,
            frequency_days: newHabit.frequency_days,
            target_count: newHabit.target_count,
            unit: newHabit.unit,
            reminder_time: newHabit.reminder_time,
            archived: false,
          })
          .select()
          .single();

        if (error) {
          console.warn("Add habit error:", error.message);
          setSyncStatus("error");
          setSyncError(error.message);
          // Revert optimistic habit if cloud save failed
          setHabits((prev) => prev.filter((h) => h.id !== newHabit.id));
          throw new Error(error.message);
        } else if (data) {
          setHabits((prev) =>
            prev.map((h) => (h.id === newHabit.id ? (data as Habit) : h))
          );
          setSyncStatus("synced");
        }
      }

      return newHabit;
    },
    [user, supabase]
  );

  const deleteHabit = useCallback(
    async (id: string) => {
      if (!user) return;
      setHabits((prev) => prev.filter((h) => h.id !== id));
      setHabitLogs((prev) => prev.filter((l) => l.habit_id !== id));

      if (supabase && !user.isLocalDemo) {
        setSyncStatus("syncing");
        const { error } = await supabase
          .from("habits")
          .delete()
          .eq("id", id)
          .eq("user_id", user.id);
        if (error) {
          setSyncStatus("error");
          setSyncError(error.message);
        } else {
          setSyncStatus("synced");
        }
      }
    },
    [user, supabase]
  );

  const setHabitLogCount = useCallback(
    async (habitId: string, dateKey: string, count: number) => {
      if (!user) return;
      const safeCount = Math.max(0, count);
      const now = new Date().toISOString();

      setHabitLogs((prev) => {
        const existingIdx = prev.findIndex(
          (l) => l.habit_id === habitId && l.log_date === dateKey
        );
        if (existingIdx >= 0) {
          const updated = [...prev];
          updated[existingIdx] = {
            ...updated[existingIdx],
            count: safeCount,
            updated_at: now,
          };
          return updated;
        }
        return [
          {
            id: generateId(),
            user_id: user.id,
            habit_id: habitId,
            log_date: dateKey,
            count: safeCount,
            note: "",
            updated_at: now,
          },
          ...prev,
        ];
      });

      if (supabase && !user.isLocalDemo) {
        setSyncStatus("syncing");
        const { error } = await supabase.from("habit_logs").upsert(
          {
            user_id: user.id,
            habit_id: habitId,
            log_date: dateKey,
            count: safeCount,
          },
          { onConflict: "habit_id,log_date" }
        );
        if (error) {
          setSyncStatus("error");
          setSyncError(error.message);
        } else {
          setSyncStatus("synced");
        }
      }
    },
    [user, supabase]
  );

  const incrementHabit = useCallback(
    async (habitId: string, dateKey: string, delta: number = 1) => {
      const existing = habitLogsRef.current.find(
        (l) => l.habit_id === habitId && l.log_date === dateKey
      );
      const current = existing ? existing.count : 0;
      await setHabitLogCount(habitId, dateKey, Math.max(0, current + delta));
    },
    [setHabitLogCount]
  );

  const toggleHabitForDate = useCallback(
    async (habitId: string, dateKey: string) => {
      const habit = habitsRef.current.find((h) => h.id === habitId);
      if (!habit) return;
      const existing = habitLogsRef.current.find(
        (l) => l.habit_id === habitId && l.log_date === dateKey
      );
      const current = existing ? existing.count : 0;
      const nextCount = current >= habit.target_count ? 0 : habit.target_count;
      await setHabitLogCount(habitId, dateKey, nextCount);
    },
    [setHabitLogCount]
  );

  // Execute structured Gemini voice/text actions
  const executeGeminiActions = useCallback(
    async (actions: GeminiAction[]): Promise<string[]> => {
      const executed: string[] = [];
      const today = toLocalDateKey();

      for (const action of actions) {
        if (action.type === "add_task") {
          const created = await addTask(action.payload);
          if (created) {
            executed.push(
              `Added ${created.is_reminder ? "reminder" : "task"}: "${created.title}"`
            );
          }
        } else if (action.type === "complete_task") {
          const { taskId, query, completed } = action.payload;
          const q = (query || "").toLowerCase();
          const match =
            tasksRef.current.find((t) => taskId && t.id === taskId) ||
            tasksRef.current.find(
              (t) =>
                t.title.toLowerCase().includes(q) ||
                q.includes(t.title.toLowerCase())
            );
          if (match) {
            await toggleTask(match.id, completed);
            executed.push(
              `${completed ? "Completed" : "Reopened"} task: "${match.title}"`
            );
          } else {
            executed.push(`Could not find task matching "${query}"`);
          }
        } else if (action.type === "update_task") {
          const { taskId, query, title, due_date, due_time, priority, is_reminder } =
            action.payload;
          const q = (query || "").toLowerCase();
          const match =
            tasksRef.current.find((t) => taskId && t.id === taskId) ||
            tasksRef.current.find(
              (t) =>
                t.title.toLowerCase().includes(q) ||
                q.includes(t.title.toLowerCase())
            );
          if (match) {
            const nextDate = due_date !== undefined ? due_date : match.due_date;
            const nextTime = due_time !== undefined ? due_time : match.due_time;
            const nextIsReminder =
              is_reminder !== undefined
                ? is_reminder
                : Boolean(match.is_reminder || nextTime);
            const patch: Partial<Task> = {
              ...(title ? { title } : {}),
              ...(due_date !== undefined ? { due_date } : {}),
              ...(due_time !== undefined ? { due_time } : {}),
              ...(priority ? { priority } : {}),
              is_reminder: nextIsReminder,
              remind_at: nextIsReminder
                ? combineDateAndTimeToISO(nextDate || today, nextTime)
                : null,
            };
            await updateTask(match.id, patch);
            executed.push(`Updated task: "${title || match.title}"`);
          } else {
            executed.push(`Could not find task matching "${query}"`);
          }
        } else if (action.type === "delete_task") {
          const { taskId, query } = action.payload;
          const q = (query || "").toLowerCase();
          const match =
            tasksRef.current.find((t) => taskId && t.id === taskId) ||
            tasksRef.current.find(
              (t) =>
                t.title.toLowerCase().includes(q) ||
                q.includes(t.title.toLowerCase())
            );
          if (match) {
            await deleteTask(match.id);
            executed.push(`Deleted task: "${match.title}"`);
          }
        } else if (action.type === "add_habit") {
          const created = await addHabit(action.payload);
          if (created) {
            executed.push(`Created habit: ${created.icon} "${created.name}"`);
          }
        } else if (action.type === "log_habit") {
          const { habitId, query, increment, completeForDay, date } =
            action.payload;
          const targetDate = date || today;
          const q = (query || "").toLowerCase();
          const match =
            habitsRef.current.find((h) => habitId && h.id === habitId) ||
            habitsRef.current.find(
              (h) =>
                h.name.toLowerCase().includes(q) ||
                q.includes(h.name.toLowerCase())
            );
          if (match) {
            if (completeForDay) {
              await setHabitLogCount(match.id, targetDate, match.target_count);
              executed.push(
                `Completed habit: ${match.icon} "${match.name}" (${match.target_count}/${match.target_count} ${match.unit})`
              );
            } else {
              const delta = increment || 1;
              await incrementHabit(match.id, targetDate, delta);
              executed.push(
                `Logged +${delta} ${match.unit} for ${match.icon} "${match.name}"`
              );
            }
          } else {
            executed.push(`Could not find habit matching "${query}"`);
          }
        }
      }

      return executed;
    },
    [addTask, toggleTask, deleteTask, addHabit, setHabitLogCount, incrementHabit]
  );

  const resetDemoData = useCallback(() => {
    if (!user?.isLocalDemo) return;
    const fresh = resetLocalStore();
    setTasks(fresh.tasks);
    setHabits(fresh.habits);
    setHabitLogs(fresh.habitLogs);
  }, [user]);

  return {
    supabaseReady,
    user,
    authLoading,
    syncStatus,
    syncError,
    tasks,
    habits,
    habitLogs,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    signOut,
    enterLocalDemoMode,
    leaveLocalDemoMode,
    refreshSync,
    addTask,
    updateTask,
    toggleTask,
    deleteTask,
    addHabit,
    deleteHabit,
    setHabitLogCount,
    incrementHabit,
    toggleHabitForDate,
    executeGeminiActions,
    resetDemoData,
  };
}
