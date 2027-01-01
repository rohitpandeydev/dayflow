import type { Habit, HabitLog, Task } from "@/types";
import { addDays, combineDateAndTimeToISO, toLocalDateKey } from "@/lib/dates";

const STORAGE_KEY = "dayflow_local_data_v1";

export interface LocalStoreData {
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
}

function createSeedData(): LocalStoreData {
  const today = toLocalDateKey();
  const now = new Date().toISOString();
  const demoUserId = "local-demo-user";

  const tasks: Task[] = [
    {
      id: "seed-task-1",
      user_id: demoUserId,
      title: "Try voice command with Gemini",
      notes: "Tap the mic button and say: 'Mark morning workout done' or 'Remind me to call Mom at 7pm'",
      completed: false,
      completed_at: null,
      priority: "high",
      due_date: today,
      due_time: "18:00",
      category: "Personal",
      is_reminder: true,
      remind_at: combineDateAndTimeToISO(today, "18:00"),
      recurrence: "none",
      created_at: now,
      updated_at: now,
    },
    {
      id: "seed-task-2",
      user_id: demoUserId,
      title: "Review weekly goals & priorities",
      notes: "Plan top 3 outcomes for the week",
      completed: false,
      completed_at: null,
      priority: "medium",
      due_date: today,
      due_time: "16:30",
      category: "Work",
      is_reminder: false,
      remind_at: null,
      recurrence: "weekly",
      created_at: now,
      updated_at: now,
    },
    {
      id: "seed-task-3",
      user_id: demoUserId,
      title: "Pay electricity & internet bill",
      notes: "Check autopay confirmation",
      completed: false,
      completed_at: null,
      priority: "high",
      due_date: addDays(today, 1),
      due_time: "10:00",
      category: "Errands",
      is_reminder: true,
      remind_at: combineDateAndTimeToISO(addDays(today, 1), "10:00"),
      recurrence: "monthly",
      created_at: now,
      updated_at: now,
    },
  ];

  const habits: Habit[] = [
    {
      id: "seed-habit-1",
      user_id: demoUserId,
      name: "Morning Workout",
      description: "30 mins strength training or brisk walk",
      icon: "🏃",
      color: "#10b981",
      time_of_day: "morning",
      frequency_days: [1, 2, 3, 4, 5, 6],
      target_count: 1,
      unit: "session",
      reminder_time: "07:30",
      archived: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: "seed-habit-2",
      user_id: demoUserId,
      name: "Drink Water",
      description: "Stay hydrated through the day",
      icon: "💧",
      color: "#06b6d4",
      time_of_day: "anytime",
      frequency_days: [0, 1, 2, 3, 4, 5, 6],
      target_count: 8,
      unit: "glasses",
      reminder_time: null,
      archived: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: "seed-habit-3",
      user_id: demoUserId,
      name: "Read 20 Pages",
      description: "Non-fiction or technical reading before sleep",
      icon: "📚",
      color: "#6366f1",
      time_of_day: "evening",
      frequency_days: [0, 1, 2, 3, 4, 5, 6],
      target_count: 20,
      unit: "pages",
      reminder_time: "21:30",
      archived: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: "seed-habit-4",
      user_id: demoUserId,
      name: "10m Meditation",
      description: "Deep breathing & mindfulness",
      icon: "🧘",
      color: "#8b5cf6",
      time_of_day: "morning",
      frequency_days: [0, 1, 2, 3, 4, 5, 6],
      target_count: 1,
      unit: "session",
      reminder_time: "08:15",
      archived: false,
      created_at: now,
      updated_at: now,
    },
  ];

  // Seed a realistic 10-day streak history so the Habitify heatmap looks great right away
  const habitLogs: HabitLog[] = [];
  for (let i = 1; i <= 10; i++) {
    const day = addDays(today, -i);
    if (i !== 4) {
      habitLogs.push({
        id: `seed-log-1-${i}`,
        user_id: demoUserId,
        habit_id: "seed-habit-1",
        log_date: day,
        count: 1,
        note: "",
        updated_at: now,
      });
    }
    habitLogs.push({
      id: `seed-log-2-${i}`,
      user_id: demoUserId,
      habit_id: "seed-habit-2",
      log_date: day,
      count: i % 3 === 0 ? 6 : 8,
      note: "",
      updated_at: now,
    });
    if (i <= 6) {
      habitLogs.push({
        id: `seed-log-3-${i}`,
        user_id: demoUserId,
        habit_id: "seed-habit-3",
        log_date: day,
        count: 20,
        note: "",
        updated_at: now,
      });
    }
    if (i <= 4) {
      habitLogs.push({
        id: `seed-log-4-${i}`,
        user_id: demoUserId,
        habit_id: "seed-habit-4",
        log_date: day,
        count: 1,
        note: "",
        updated_at: now,
      });
    }
  }
  // Partial hydration today
  habitLogs.push({
    id: "seed-log-2-today",
    user_id: demoUserId,
    habit_id: "seed-habit-2",
    log_date: today,
    count: 3,
    note: "",
    updated_at: now,
  });

  return { tasks, habits, habitLogs };
}

export function loadLocalStore(): LocalStoreData {
  if (typeof window === "undefined") {
    return { tasks: [], habits: [], habitLogs: [] };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedData();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    return {
      tasks: parsed.tasks ?? [],
      habits: parsed.habits ?? [],
      habitLogs: parsed.habitLogs ?? [],
    };
  } catch {
    return createSeedData();
  }
}

export function saveLocalStore(data: LocalStoreData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function resetLocalStore(): LocalStoreData {
  const seed = createSeedData();
  saveLocalStore(seed);
  return seed;
}
