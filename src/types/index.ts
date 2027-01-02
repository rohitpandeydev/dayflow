export type Priority = "low" | "medium" | "high";
export type Recurrence = "none" | "daily" | "weekly" | "monthly";
export type TimeOfDay = "morning" | "afternoon" | "evening" | "anytime";
export type AppTab = "today" | "calendar" | "tasks" | "reminders" | "habits";

export interface Task {
  id: string;
  user_id: string;
  title: string;
  notes: string;
  completed: boolean;
  completed_at: string | null;
  priority: Priority;
  due_date: string | null; // YYYY-MM-DD
  due_time: string | null; // HH:MM
  category: string;
  is_reminder: boolean;
  remind_at: string | null; // ISO timestamp
  recurrence: Recurrence;
  created_at: string;
  updated_at: string;
}

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  time_of_day: TimeOfDay;
  frequency_days: number[]; // 0=Sun..6=Sat
  target_count: number;
  unit: string;
  reminder_time: string | null; // HH:MM
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface HabitLog {
  id: string;
  user_id: string;
  habit_id: string;
  log_date: string; // YYYY-MM-DD
  count: number;
  note: string;
  updated_at: string;
}

export type NewTaskInput = {
  title: string;
  notes?: string;
  priority?: Priority;
  due_date?: string | null;
  due_time?: string | null;
  category?: string;
  is_reminder?: boolean;
  remind_at?: string | null;
  recurrence?: Recurrence;
};

export type NewHabitInput = {
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  time_of_day?: TimeOfDay;
  frequency_days?: number[];
  target_count?: number;
  unit?: string;
  reminder_time?: string | null;
};

export type GeminiAction =
  | {
      type: "add_task";
      payload: NewTaskInput;
    }
  | {
      type: "complete_task";
      payload: {
        taskId?: string;
        query: string;
        completed: boolean;
      };
    }
  | {
      type: "update_task";
      payload: {
        taskId?: string;
        query: string;
        title?: string;
        due_date?: string | null;
        due_time?: string | null;
        priority?: Priority;
        is_reminder?: boolean;
      };
    }
  | {
      type: "delete_task";
      payload: {
        taskId?: string;
        query: string;
      };
    }
  | {
      type: "add_habit";
      payload: NewHabitInput;
    }
  | {
      type: "log_habit";
      payload: {
        habitId?: string;
        query: string;
        increment?: number;
        completeForDay?: boolean;
        date?: string;
      };
    }
  | {
      type: "summary";
      payload: {
        message: string;
      };
    };

export interface GeminiAssistantResponse {
  reply: string;
  transcript?: string;
  actions: GeminiAction[];
  modelUsed?: string;
}

export interface AppUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  isLocalDemo: boolean;
}
