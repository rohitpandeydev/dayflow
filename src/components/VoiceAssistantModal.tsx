"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Mic,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  GeminiAction,
  GeminiAssistantResponse,
  Habit,
  HabitLog,
  Task,
} from "@/types";
import { toLocalDateKey } from "@/lib/dates";
import { getHabitCountForDate } from "@/lib/habits";
import {
  GEMINI_VOICES,
  speakWithGemini,
  stopSpeaking,
  useVoiceRecorder,
  type VoiceCaptureMode,
} from "@/hooks/useVoiceRecorder";

interface VoiceAssistantModalProps {
  isOpen: boolean;
  initialPrompt?: string;
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  onClose: () => void;
  onExecuteActions: (actions: GeminiAction[]) => Promise<string[]>;
}

interface ChatEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
  executed?: string[];
  modelUsed?: string;
}

const LOCAL_GEMINI_KEY = "dayflow_custom_gemini_api_key";
const LOCAL_VOICE_KEY = "dayflow_gemini_voice";

export function VoiceAssistantModal({
  isOpen,
  initialPrompt,
  tasks,
  habits,
  habitLogs,
  onClose,
  onExecuteActions,
}: VoiceAssistantModalProps) {
  const [inputText, setInputText] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(true);
  const [selectedVoice, setSelectedVoice] = useState("Aoede");
  const [captureMode, setCaptureMode] = useState<VoiceCaptureMode>("gemini-audio");
  const [history, setHistory] = useState<ChatEntry[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hey! Tap the mic or type anything — check off habits, move reminders around, or just ask what's left today.",
    },
  ]);

  const sendToGemini = useCallback(
    async (payload: { text?: string; audioBase64?: string; audioMimeType?: string }) => {
      setIsProcessing(true);
      const today = toLocalDateKey();
      const now = new Date();
      const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`;

      if (payload.text) {
        setHistory((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: "user", text: payload.text! },
        ]);
      }

      try {
        const customKey =
          typeof window !== "undefined"
            ? window.localStorage.getItem(LOCAL_GEMINI_KEY) || ""
            : "";

        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (customKey) {
          headers["x-gemini-api-key"] = customKey;
        }

        const res = await fetch("/api/gemini", {
          method: "POST",
          headers,
          body: JSON.stringify({
            ...payload,
            currentDate: today,
            currentTime,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            tasks: tasks.slice(0, 60).map((t) => ({
              id: t.id,
              title: t.title,
              completed: t.completed,
              due_date: t.due_date,
              due_time: t.due_time,
              is_reminder: t.is_reminder,
              priority: t.priority,
            })),
            habits: habits.slice(0, 40).map((h) => ({
              id: h.id,
              name: h.name,
              target_count: h.target_count,
              unit: h.unit,
              todayCount: getHabitCountForDate(h.id, today, habitLogs),
              time_of_day: h.time_of_day,
            })),
            history: history
              .filter((entry) => entry.id !== "welcome")
              .slice(-8)
              .map((entry) => ({
                role: entry.role,
                text: entry.text,
              })),
          }),
        });

        const data = (await res.json()) as GeminiAssistantResponse & {
          error?: string;
        };

        // If audio was sent, display the transcript from Gemini
        if (!payload.text && data.transcript) {
          setHistory((prev) => [
            ...prev,
            { id: crypto.randomUUID(), role: "user", text: data.transcript! },
          ]);
        }

        const executed =
          data.actions && data.actions.length > 0
            ? await onExecuteActions(data.actions)
            : [];

        const replyText =
          data.reply || data.error || "Done!";

        setHistory((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            text: replyText,
            executed,
            modelUsed: data.modelUsed,
          },
        ]);

        if (speakReplies && replyText) {
          speakWithGemini(replyText, {
            voice: selectedVoice,
            customApiKey: customKey || undefined,
            onStart: () => setIsSpeaking(true),
            onEnd: () => setIsSpeaking(false),
          });
        }
      } catch (err) {
        setHistory((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            text:
              err instanceof Error
                ? `Something went wrong: ${err.message}`
                : "Could not reach Gemini assistant.",
          },
        ]);
      } finally {
        setIsProcessing(false);
      }
    },
    [tasks, habits, habitLogs, history, onExecuteActions, speakReplies, selectedVoice]
  );

  const {
    isRecording,
    liveTranscript,
    error: micError,
    supportsSpeechApi,
    supportsMediaRecorder,
    startRecording,
    stopRecording,
    clearError,
  } = useVoiceRecorder({
    onTranscriptReady: (text) => {
      sendToGemini({ text });
    },
    onAudioReady: (audioBase64, audioMimeType) => {
      sendToGemini({ audioBase64, audioMimeType });
    },
  });

  // If browser doesn't support MediaRecorder, default to browser-speech
  useEffect(() => {
    if (!supportsMediaRecorder && supportsSpeechApi) {
      setCaptureMode("browser-speech");
    }
  }, [supportsMediaRecorder, supportsSpeechApi]);

  // Load saved Gemini voice preference & pre-warm fallback voices
  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;
    const saved = window.localStorage.getItem(LOCAL_VOICE_KEY);
    if (saved) setSelectedVoice(saved);
    if ("speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }, [isOpen]);

  const handleVoiceChange = (voice: string) => {
    setSelectedVoice(voice);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LOCAL_VOICE_KEY, voice);
    }
  };

  // Run initial prompt chip if clicked from Dashboard
  useEffect(() => {
    if (isOpen && initialPrompt) {
      setInputText(initialPrompt);
    }
  }, [isOpen, initialPrompt]);

  if (!isOpen) return null;

  const handleMicPress = () => {
    clearError();
    stopSpeaking();
    setIsSpeaking(false);
    if (isRecording) {
      stopRecording();
    } else {
      startRecording(captureMode);
    }
  };

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isProcessing) return;
    const text = inputText.trim();
    setInputText("");
    sendToGemini({ text });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white shadow">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Gemini Voice Assistant
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Mark habits done, add tasks & set reminders by voice
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {speakReplies && (
              <select
                value={selectedVoice}
                onChange={(e) => handleVoiceChange(e.target.value)}
                aria-label="Select Gemini voice"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {GEMINI_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => {
                if (speakReplies) {
                  stopSpeaking();
                  setIsSpeaking(false);
                }
                setSpeakReplies((v) => !v);
              }}
              title={speakReplies ? "Mute spoken replies" : "Read replies aloud"}
              className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
                isSpeaking
                  ? "bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300"
                  : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              }`}
            >
              {speakReplies ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                stopRecording();
                stopSpeaking();
                setIsSpeaking(false);
                onClose();
              }}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Conversation History */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {history.map((entry) => (
            <div
              key={entry.id}
              className={`flex flex-col ${
                entry.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                  entry.role === "user"
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                }`}
              >
                <p>{entry.text}</p>
                {entry.executed && entry.executed.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-slate-200/60 pt-2 dark:border-slate-700/80">
                    {entry.executed.map((item, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {entry.modelUsed && (
                <span className="mt-1 px-1 text-[10px] text-slate-400">
                  Powered by {entry.modelUsed}
                </span>
              )}
            </div>
          ))}

          {isProcessing && (
            <div className="flex items-center gap-2 text-xs text-indigo-600 dark:text-indigo-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Gemini is processing your command...</span>
            </div>
          )}

          {liveTranscript && isRecording && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200">
              Listening: &ldquo;{liveTranscript}&rdquo;
            </div>
          )}

          {micError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {micError}
            </div>
          )}
        </div>

        {/* Voice Control Dock */}
        <div className="border-t border-slate-100 bg-slate-50/80 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/50">
          {/* Capture mode switcher */}
          <div className="mb-3 flex items-center justify-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => setCaptureMode("gemini-audio")}
              disabled={isRecording || !supportsMediaRecorder}
              className={`rounded-full px-3 py-1 font-medium transition ${
                captureMode === "gemini-audio"
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
              }`}
            >
              Gemini Direct Audio
            </button>
            <button
              type="button"
              onClick={() => setCaptureMode("browser-speech")}
              disabled={isRecording || !supportsSpeechApi}
              className={`rounded-full px-3 py-1 font-medium transition ${
                captureMode === "browser-speech"
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-200/70 text-slate-600 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-400"
              }`}
            >
              Live Speech-to-Text
            </button>
          </div>

          {/* Big Mic Button */}
          <div className="mb-4 flex flex-col items-center">
            <button
              type="button"
              onClick={handleMicPress}
              disabled={isProcessing}
              className={`relative flex h-16 w-16 items-center justify-center rounded-full text-white shadow-xl transition active:scale-95 disabled:opacity-50 ${
                isRecording
                  ? "bg-rose-500 ring-8 ring-rose-500/25"
                  : "bg-gradient-to-br from-indigo-600 to-fuchsia-600 hover:brightness-110"
              }`}
              aria-label={isRecording ? "Stop recording" : "Start voice command"}
            >
              {isRecording ? (
                <Square className="h-6 w-6 fill-white" />
              ) : (
                <Mic className="h-7 w-7" />
              )}
            </button>
            <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              {isRecording
                ? "Listening... tap again to send"
                : "Tap to speak"}
            </p>
          </div>

          {/* Typed Command Input */}
          <form onSubmit={handleSubmitText} className="flex items-center gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Or type a command for Gemini..."
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || isProcessing}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-500 disabled:opacity-40"
              aria-label="Send command"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
