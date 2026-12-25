import { transcriptionProvider } from "./index";
export const openAiProvider = transcriptionProvider;
/** Parse an existing, user-provided transcript without contacting a provider. */
export function parseVerbose(body: {
  language?: string;
  text?: string;
  segments?: { start: number; end: number; text: string; speaker?: string }[];
}) {
  const segments = (body.segments ?? [])
    .filter((s) => s.text?.trim())
    .map((s) => ({
      speaker: s.speaker ? String(s.speaker) : "S1",
      startMs: Math.round(s.start * 1000),
      endMs: Math.round(s.end * 1000) as number | null,
      text: s.text.trim(),
    }));
  if (!segments.length && body.text?.trim())
    segments.push({
      speaker: "S1",
      startMs: 0,
      endMs: null,
      text: body.text.trim(),
    });
  return { language: body.language ?? null, segments };
}
