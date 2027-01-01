import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, type Part } from "@google/genai";
import type { GeminiAction, GeminiAssistantResponse } from "@/types";

interface ContextTask {
  id: string;
  title: string;
  completed: boolean;
  due_date: string | null;
  due_time: string | null;
  is_reminder: boolean;
  priority: string;
}

interface ContextHabit {
  id: string;
  name: string;
  target_count: number;
  unit: string;
  todayCount: number;
  time_of_day: string;
}

interface HistoryTurn {
  role: "user" | "assistant";
  text: string;
}

interface RequestBody {
  text?: string;
  audioBase64?: string;
  audioMimeType?: string;
  currentDate: string;
  currentTime: string;
  timezone?: string;
  tasks: ContextTask[];
  habits: ContextHabit[];
  history?: HistoryTurn[];
}

function buildSystemInstruction(body: RequestBody): string {
  const taskLines =
    body.tasks.length > 0
      ? body.tasks
          .slice(0, 60)
          .map(
            (t) =>
              `- [id:${t.id}] "${t.title}" (completed:${t.completed}, due:${t.due_date ?? "none"} ${t.due_time ?? ""}, reminder:${t.is_reminder}, priority:${t.priority})`
          )
          .join("\n")
      : "(no tasks yet)";

  const habitLines =
    body.habits.length > 0
      ? body.habits
          .slice(0, 40)
          .map(
            (h) =>
              `- [id:${h.id}] "${h.name}" (today:${h.todayCount}/${h.target_count} ${h.unit}, slot:${h.time_of_day})`
          )
          .join("\n")
      : "(no habits yet)";

  return `You are Dayflow, the user's personal sidekick for tasks, reminders, and daily habits.

Style & voice (VERY IMPORTANT):
- Talk like a real, chill, thoughtful human friend — NEVER like a customer-service bot or corporate voice assistant.
- Avoid robotic stock phrases like "Awesome job!", "I have successfully added...", "Certainly!", "Sure thing!", "Got it, I have updated your list!", or bullet-point recitations.
- Use natural spoken phrasing, contractions, and varied replies. Keep it brief (1-2 casual sentences) so it sounds effortless when spoken out loud.
  - Good examples:
    - "Nice, checked off your workout — rent reminder's set for 9 tomorrow."
    - "Done, added 2 glasses. You're at 5 of 8 now."
    - "You've just got the electricity bill and your evening reading left. Light evening!"
    - "Moved that to 6 PM for you."
- If the user just chats, vents, or asks for advice on prioritizing their day, talk naturally with them without forcing unnecessary actions.
- Do not put emojis or markdown formatting in "reply" because it may be spoken aloud.

Current local date: ${body.currentDate}
Current local time: ${body.currentTime}
Timezone: ${body.timezone || "local"}

User's current tasks & reminders:
${taskLines}

User's current habits:
${habitLines}

Return ONLY valid JSON matching this exact schema:
{
  "transcript": "Exact transcription of what the user said (required if audio was provided, otherwise echo the text)",
  "reply": "Natural, conversational human reply (plain text, no emojis or markdown)",
  "actions": []
}

Allowed action objects:
1. Add a task or reminder:
{
  "type": "add_task",
  "payload": {
    "title": "string (clean concise title)",
    "notes": "optional string",
    "priority": "low" | "medium" | "high",
    "due_date": "YYYY-MM-DD or null",
    "due_time": "HH:MM (24h) or null",
    "category": "Personal" | "Work" | "Health" | "Errands" | "Learning",
    "is_reminder": boolean,
    "recurrence": "none" | "daily" | "weekly" | "monthly"
  }
}

2. Mark a task done or undone:
{
  "type": "complete_task",
  "payload": {
    "taskId": "exact id from task list if matched, else omit",
    "query": "task name mentioned by user",
    "completed": true | false
  }
}

3. Update / reschedule an existing task or reminder:
{
  "type": "update_task",
  "payload": {
    "taskId": "exact id from task list if matched, else omit",
    "query": "task name mentioned by user",
    "title": "optional new title",
    "due_date": "optional YYYY-MM-DD or null",
    "due_time": "optional HH:MM (24h) or null",
    "priority": "optional low | medium | high",
    "is_reminder": "optional boolean"
  }
}

4. Delete a task:
{
  "type": "delete_task",
  "payload": {
    "taskId": "exact id from task list if matched, else omit",
    "query": "task name mentioned by user"
  }
}

5. Create a new habit:
{
  "type": "add_habit",
  "payload": {
    "name": "string",
    "description": "optional string",
    "icon": "single emoji",
    "time_of_day": "morning" | "afternoon" | "evening" | "anytime",
    "target_count": number,
    "unit": "string",
    "reminder_time": "HH:MM or null"
  }
}

6. Log or complete a habit:
{
  "type": "log_habit",
  "payload": {
    "habitId": "exact id from habit list if matched, else omit",
    "query": "habit name mentioned by user",
    "increment": number (optional: for partial amounts like 'drank 2 glasses'),
    "completeForDay": boolean (true when finished for the day),
    "date": "YYYY-MM-DD (defaults to ${body.currentDate})"
  }
}

7. Answer a question / give daily summary:
{
  "type": "summary",
  "payload": {
    "message": "Concise summary"
  }
}

Rules:
- Resolve relative dates ("today", "tomorrow", "next Monday", "in 2 hours", "tonight at 8") accurately using ${body.currentDate} and ${body.currentTime}.
- Use recent conversation history to resolve pronouns like "that one", "push it to tomorrow", or "mark it done".
- When user says "I finished X" or "did X", check BOTH tasks and habits!
- Never invent fake taskIds or habitIds.`;
}

function runOfflineFallbackParser(body: RequestBody): GeminiAssistantResponse {
  const input = (body.text || "").trim();
  const lower = input.toLowerCase();
  const actions: GeminiAction[] = [];

  if (!input) {
    return {
      reply:
        "Add your free GEMINI_API_KEY in Settings or .env.local to transcribe audio recordings directly with Gemini, or type a command below.",
      actions: [],
      modelUsed: "offline-fallback",
    };
  }

  // Check if user is asking to mark something done
  const doneMatch = lower.match(
    /^(?:mark|complete|finish|finished|did|done with|check off|log)\s+(.+?)(?:\s+(?:done|completed|as done))?$/i
  );
  if (doneMatch) {
    const query = doneMatch[1].trim();
    const matchedHabit = body.habits.find(
      (h) =>
        h.name.toLowerCase().includes(query) ||
        query.includes(h.name.toLowerCase())
    );
    if (matchedHabit) {
      actions.push({
        type: "log_habit",
        payload: {
          habitId: matchedHabit.id,
          query: matchedHabit.name,
          completeForDay: true,
          date: body.currentDate,
        },
      });
      return {
        transcript: input,
        reply: `Marked "${matchedHabit.name}" done for today! (Offline parser — add GEMINI_API_KEY for full Gemini AI)`,
        actions,
        modelUsed: "offline-fallback",
      };
    }

    const matchedTask = body.tasks.find(
      (t) =>
        !t.completed &&
        (t.title.toLowerCase().includes(query) ||
          query.includes(t.title.toLowerCase()))
    );
    if (matchedTask) {
      actions.push({
        type: "complete_task",
        payload: {
          taskId: matchedTask.id,
          query: matchedTask.title,
          completed: true,
        },
      });
      return {
        transcript: input,
        reply: `Completed "${matchedTask.title}"! (Offline parser — add GEMINI_API_KEY for full Gemini AI)`,
        actions,
        modelUsed: "offline-fallback",
      };
    }
  }

  // Check if user wants to add a habit
  if (lower.includes("habit")) {
    const name = input
      .replace(/^(add|create|new|start)\s+(a\s+)?(daily\s+)?habit\s*(to|for)?\s*/i, "")
      .trim();
    actions.push({
      type: "add_habit",
      payload: {
        name: name || input,
        icon: "✨",
        time_of_day: "anytime",
        target_count: 1,
        unit: "times",
      },
    });
    return {
      transcript: input,
      reply: `Created new habit "${name || input}". (Offline parser — add GEMINI_API_KEY for full Gemini AI)`,
      actions,
      modelUsed: "offline-fallback",
    };
  }

  // Check if user wants a summary
  if (
    lower.includes("what's left") ||
    lower.includes("whats left") ||
    lower.includes("summary") ||
    lower.includes("agenda")
  ) {
    const openTasks = body.tasks.filter((t) => !t.completed).length;
    const openHabits = body.habits.filter(
      (h) => h.todayCount < h.target_count
    ).length;
    return {
      transcript: input,
      reply: `You have ${openTasks} open task${openTasks === 1 ? "" : "s"} and ${openHabits} habit${openHabits === 1 ? "" : "s"} remaining today.`,
      actions: [
        {
          type: "summary",
          payload: {
            message: `${openTasks} open tasks and ${openHabits} habits remaining today.`,
          },
        },
      ],
      modelUsed: "offline-fallback",
    };
  }

  // Default: add task or reminder
  const isReminder = lower.includes("remind");
  const isTomorrow = lower.includes("tomorrow");
  let dueDate = body.currentDate;
  if (isTomorrow) {
    const [y, m, d] = body.currentDate.split("-").map(Number);
    const dt = new Date(y, m - 1, d + 1);
    dueDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  }

  const timeMatch = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  let dueTime: string | null = null;
  if (timeMatch) {
    let hour = Number(timeMatch[1]);
    const min = Number(timeMatch[2] || 0);
    const ampm = timeMatch[3];
    if (ampm === "pm" && hour < 12) hour += 12;
    if (ampm === "am" && hour === 12) hour = 0;
    dueTime = `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  }

  const cleanedTitle = input
    .replace(/^(remind me to|add a? ?task to|add a? ?reminder to|todo:?|task:?)\s*/i, "")
    .replace(/\b(today|tomorrow)\b/gi, "")
    .replace(/\bat\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/gi, "")
    .trim();

  actions.push({
    type: "add_task",
    payload: {
      title: cleanedTitle || input,
      due_date: dueDate,
      due_time: dueTime,
      is_reminder: isReminder || Boolean(dueTime),
      priority: lower.includes("urgent") || lower.includes("important") ? "high" : "medium",
      category: "Personal",
      recurrence: lower.includes("every day") || lower.includes("daily") ? "daily" : "none",
    },
  });

  return {
    transcript: input,
    reply: `Added ${isReminder || dueTime ? "reminder" : "task"} "${cleanedTitle || input}"${dueTime ? ` at ${dueTime}` : ""}. (Offline parser — add GEMINI_API_KEY for full Gemini AI)`,
    actions,
    modelUsed: "offline-fallback",
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as RequestBody;
    const headerApiKey = request.headers.get("x-gemini-api-key")?.trim();
    const apiKey = process.env.GEMINI_API_KEY?.trim() || headerApiKey;
    const preferredModel =
      process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
    const fallbackModels = Array.from(
      new Set([
        preferredModel,
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-3.1-flash-lite",
        "gemini-3-flash-preview",
        "gemini-flash-latest",
      ])
    );

    if (!apiKey) {
      const fallback = runOfflineFallbackParser(body);
      return NextResponse.json(fallback);
    }

    const ai = new GoogleGenAI({ apiKey });
    const parts: Part[] = [];

    if (body.audioBase64 && body.audioMimeType) {
      parts.push({
        inlineData: {
          mimeType: body.audioMimeType,
          data: body.audioBase64,
        },
      });
      parts.push({
        text: "Transcribe this voice command accurately in the 'transcript' field and return the structured JSON response with actions.",
      });
    } else if (body.text?.trim()) {
      parts.push({
        text: `User command: "${body.text.trim()}"`,
      });
    } else {
      return NextResponse.json(
        { error: "Provide either text or audio input." },
        { status: 400 }
      );
    }

    const historyContents = (body.history || [])
      .slice(-8)
      .filter((h) => h.text?.trim())
      .map((h) => ({
        role: h.role === "assistant" ? ("model" as const) : ("user" as const),
        parts: [{ text: h.text.trim() }],
      }));

    let response = null;
    let modelName = preferredModel;
    let lastErr: unknown = null;

    for (const candidateModel of fallbackModels) {
      try {
        response = await ai.models.generateContent({
          model: candidateModel,
          contents: [
            ...historyContents,
            {
              role: "user",
              parts,
            },
          ],
          config: {
            systemInstruction: buildSystemInstruction(body),
            responseMimeType: "application/json",
            temperature: 0.7,
          },
        });
        modelName = candidateModel;
        break;
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransientOrMissing =
          msg.includes("503") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("429") ||
          msg.includes("RESOURCE_EXHAUSTED") ||
          msg.includes("404") ||
          msg.includes("NOT_FOUND");
        if (!isTransientOrMissing) {
          throw err;
        }
        console.warn(
          `Gemini model ${candidateModel} unavailable (${msg.slice(0, 80)}), trying next fallback...`
        );
      }
    }

    if (!response) {
      throw lastErr || new Error("All Gemini models are currently busy.");
    }

    const rawText = response.text?.trim() || "";
    let parsed: GeminiAssistantResponse;

    try {
      const cleanJson = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();
      const obj = JSON.parse(cleanJson) as Partial<GeminiAssistantResponse>;
      parsed = {
        transcript: obj.transcript || body.text,
        reply: obj.reply || "Done!",
        actions: Array.isArray(obj.actions) ? obj.actions : [],
        modelUsed: modelName,
      };
    } catch {
      parsed = {
        transcript: body.text,
        reply: rawText || "I heard you, but couldn't structure an action. Try rephrasing.",
        actions: [],
        modelUsed: modelName,
      };
    }

    return NextResponse.json(parsed);
  } catch (error) {
    console.error("Gemini API error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to reach Gemini API";
    return NextResponse.json(
      {
        error: message,
        reply: `Gemini request failed: ${message}`,
        actions: [],
      },
      { status: 500 }
    );
  }
}
