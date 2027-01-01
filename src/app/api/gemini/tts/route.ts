import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const TTS_MODELS = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-2.5-flash-preview-tts",
];

const ALLOWED_VOICES = new Set([
  "Aoede",
  "Zephyr",
  "Puck",
  "Kore",
  "Fenrir",
  "Leda",
]);

function pcm16ToWav(pcmBuffer: Buffer, sampleRate: number = 24000, channels: number = 1): Buffer {
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // AudioFormat = PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34); // BitsPerSample
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function parseSampleRate(mimeType: string): number {
  const match = mimeType.match(/rate=(\d+)/i);
  return match ? Number(match[1]) || 24000 : 24000;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { text?: string; voice?: string };
    const rawText = (body.text || "")
      .replace(/[*_`~#]/g, "")
      .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
      .trim();

    if (!rawText) {
      return NextResponse.json({ error: "No text provided" }, { status: 400 });
    }

    const headerApiKey = request.headers.get("x-gemini-api-key")?.trim();
    const apiKey = process.env.GEMINI_API_KEY?.trim() || headerApiKey;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY not configured" },
        { status: 503 }
      );
    }

    const voiceName =
      body.voice && ALLOWED_VOICES.has(body.voice) ? body.voice : "Aoede";

    const ai = new GoogleGenAI({ apiKey });
    let lastError: unknown = null;

    for (const model of TTS_MODELS) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Speak the following naturally, warmly, and casually like a friendly human assistant (do not add any extra words): ${rawText}`,
                },
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName,
                },
              },
            },
          },
        });

        const part = res.candidates?.[0]?.content?.parts?.find(
          (p) => p.inlineData?.data
        );

        if (!part?.inlineData?.data) {
          throw new Error("No audio returned from TTS model");
        }

        const mimeType = part.inlineData.mimeType || "audio/wav";
        const rawBytes = Buffer.from(part.inlineData.data, "base64");

        let outBuffer: Buffer;
        let outContentType: string;

        if (mimeType.toLowerCase().includes("wav")) {
          outBuffer = rawBytes;
          outContentType = "audio/wav";
        } else if (
          mimeType.toLowerCase().includes("l16") ||
          mimeType.toLowerCase().includes("pcm")
        ) {
          outBuffer = pcm16ToWav(rawBytes, parseSampleRate(mimeType), 1);
          outContentType = "audio/wav";
        } else {
          outBuffer = rawBytes;
          outContentType = mimeType;
        }

        return new NextResponse(new Uint8Array(outBuffer), {
          status: 200,
          headers: {
            "Content-Type": outContentType,
            "Cache-Control": "no-store",
            "X-TTS-Model": model,
          },
        });
      } catch (err) {
        lastError = err;
        console.warn(`TTS model ${model} failed, trying fallback...`);
      }
    }

    const message =
      lastError instanceof Error ? lastError.message : "All TTS models failed";
    return NextResponse.json({ error: message }, { status: 503 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "TTS error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
