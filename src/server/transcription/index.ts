import type { GuideDoc } from "@/lib/interviews/guide";
import type { SegmentInput } from "@/lib/interviews/transcript";
export type TranscriptionInput = {
  media: Uint8Array;
  mime: string;
  filename: string;
  durationMs: number | null;
  language?: string | null;
  /** Hints for providers that can use them (the mock builds its transcript from the guide). */
  guide: GuideDoc | null;
  participantCount: number;
  seed: string;
};

export type TranscriptionResult = {
  language: string | null;
  segments: SegmentInput[];
};

/** Anything that turns a recording into timed, speaker-labelled segments. */
export interface TranscriptionProvider {
  readonly name: string;
  transcribe(input: TranscriptionInput): Promise<TranscriptionResult>;
}

export function transcriptionProvider(): TranscriptionProvider {
  return {
    name: "manual",
    async transcribe() {
      throw new Error("Import or enter a transcript manually.");
    },
  };
}
