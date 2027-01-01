"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export type VoiceCaptureMode = "gemini-audio" | "browser-speech";

export function useVoiceRecorder(options: {
  onTranscriptReady: (text: string) => void;
  onAudioReady: (audioBase64: string, mimeType: string) => void;
}) {
  const { onTranscriptReady, onAudioReady } = options;

  const [isRecording, setIsRecording] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [supportsSpeechApi, setSupportsSpeechApi] = useState(false);
  const [supportsMediaRecorder, setSupportsMediaRecorder] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const finalTranscriptRef = useRef<string>("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    setSupportsSpeechApi(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    setSupportsMediaRecorder(
      typeof navigator.mediaDevices?.getUserMedia === "function" &&
        typeof MediaRecorder !== "undefined"
    );
  }, []);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsRecording(false);
  }, []);

  const startRecording = useCallback(
    async (mode: VoiceCaptureMode) => {
      setError(null);
      setLiveTranscript("");
      finalTranscriptRef.current = "";

      if (mode === "browser-speech") {
        const w = window as unknown as {
          SpeechRecognition?: SpeechRecognitionConstructor;
          webkitSpeechRecognition?: SpeechRecognitionConstructor;
        };
        const RecognitionCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
        if (!RecognitionCtor) {
          setError(
            "Browser Speech API is unavailable here. Switch to Gemini Direct Audio mode!"
          );
          return;
        }

        const recognition = new RecognitionCtor();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = navigator.language || "en-US";

        recognition.onresult = (event) => {
          let interim = "";
          let finalText = "";
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            if (res.isFinal) {
              finalText += res[0].transcript;
            } else {
              interim += res[0].transcript;
            }
          }
          const combined = (finalText || interim).trim();
          finalTranscriptRef.current = combined;
          setLiveTranscript(combined);
        };

        recognition.onerror = (e) => {
          if (e.error !== "no-speech" && e.error !== "aborted") {
            setError(`Microphone error: ${e.error}`);
          }
          setIsRecording(false);
        };

        recognition.onend = () => {
          setIsRecording(false);
          const captured = finalTranscriptRef.current.trim();
          if (captured) {
            onTranscriptReady(captured);
          }
        };

        recognitionRef.current = recognition;
        setIsRecording(true);
        recognition.start();
        return;
      }

      // Gemini Direct Audio Mode (MediaRecorder -> base64 audio sent straight to Gemini 2.5 Flash)
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        const preferredTypes = [
          "audio/webm;codecs=opus",
          "audio/webm",
          "audio/mp4",
          "audio/ogg",
        ];
        const mimeType =
          preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || "";

        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        chunksRef.current = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = () => {
          const finalMime = recorder.mimeType || mimeType || "audio/webm";
          const blob = new Blob(chunksRef.current, { type: finalMime });
          if (streamRef.current) {
            streamRef.current.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
          }
          if (blob.size < 400) {
            setError("Recording was too short. Hold or tap again and speak clearly.");
            return;
          }
          const reader = new FileReader();
          reader.onloadend = () => {
            const dataUrl = reader.result as string;
            const base64 = dataUrl.split(",")[1];
            if (base64) {
              const cleanMime = finalMime.split(";")[0];
              onAudioReady(base64, cleanMime);
            }
          };
          reader.readAsDataURL(blob);
        };

        mediaRecorderRef.current = recorder;
        setIsRecording(true);
        recorder.start();
      } catch (err) {
        setIsRecording(false);
        setError(
          err instanceof Error
            ? `Microphone access denied: ${err.message}`
            : "Could not access microphone."
        );
      }
    },
    [onTranscriptReady, onAudioReady]
  );

  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, [stopRecording]);

  return {
    isRecording,
    liveTranscript,
    error,
    supportsSpeechApi,
    supportsMediaRecorder,
    startRecording,
    stopRecording,
    clearError: () => setError(null),
  };
}

function pickBestVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const pool = english.length > 0 ? english : voices;

  // Prefer natural / neural / Google / Enhanced macOS & Android voices over default robotic voices
  const preferredKeywords = [
    "natural",
    "neural",
    "google us english",
    "google uk english",
    "ava (premium)",
    "ava (enhanced)",
    "zoe (premium)",
    "zoe (enhanced)",
    "allison (enhanced)",
    "samantha (enhanced)",
    "siri",
    "ava",
    "samantha",
    "daniel",
    "karen",
  ];

  for (const kw of preferredKeywords) {
    const match = pool.find((v) => v.name.toLowerCase().includes(kw));
    if (match) return match;
  }

  return pool.find((v) => !v.localService) || pool[0] || null;
}

export const GEMINI_VOICES = [
  { id: "Aoede", label: "Aoede (Warm)" },
  { id: "Zephyr", label: "Zephyr (Bright)" },
  { id: "Puck", label: "Puck (Friendly)" },
  { id: "Kore", label: "Kore (Calm)" },
  { id: "Fenrir", label: "Fenrir (Deep)" },
] as const;

let activeAudioEl: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;

export function stopSpeaking() {
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.src = "";
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export async function speakWithGemini(
  text: string,
  options?: {
    voice?: string;
    customApiKey?: string;
    onStart?: () => void;
    onEnd?: () => void;
  }
) {
  stopSpeaking();
  const clean = text
    .replace(/[*_`~#]/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
    .trim();
  if (!clean) return;

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (options?.customApiKey) {
      headers["x-gemini-api-key"] = options.customApiKey;
    }

    const res = await fetch("/api/gemini/tts", {
      method: "POST",
      headers,
      body: JSON.stringify({
        text: clean,
        voice: options?.voice || "Aoede",
      }),
    });

    if (!res.ok) {
      throw new Error(`TTS HTTP ${res.status}`);
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    activeAudioEl = audio;
    activeAudioUrl = url;

    audio.onplay = () => options?.onStart?.();
    audio.onended = () => {
      options?.onEnd?.();
      if (activeAudioUrl === url) {
        URL.revokeObjectURL(url);
        activeAudioUrl = null;
        activeAudioEl = null;
      }
    };
    audio.onerror = () => {
      options?.onEnd?.();
      if (activeAudioUrl === url) {
        URL.revokeObjectURL(url);
        activeAudioUrl = null;
        activeAudioEl = null;
      }
    };

    await audio.play();
    return;
  } catch {
    // Fallback to browser TTS only if Gemini Neural TTS is unavailable
    options?.onStart?.();
    speakText(clean, options?.onEnd);
  }
}

export function speakText(text: string, onEnd?: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onEnd?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const clean = text
      .replace(/[*_`~#]/g, "")
      .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
      .trim();
    if (!clean) {
      onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(clean);
    const voices = window.speechSynthesis.getVoices();
    const best = pickBestVoice(voices);
    if (best) {
      utterance.voice = best;
    }
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
  }
}
