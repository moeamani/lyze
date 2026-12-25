import { describe, expect, it, vi } from "vitest";
import { assistProvider, providerFor } from "@/server/ai";
import { createLlm } from "@/server/ai/llm";
import { transcriptionProvider } from "@/server/transcription";
import {
  generateResponses,
  generateParticipants,
} from "@/server/services/create";

describe("collection-only server boundaries", () => {
  it("cannot call a model or fabricate participants or responses", async () => {
    const network = vi.spyOn(globalThis, "fetch");
    try {
      for (const mode of ["lyze", "own", "placeholder"] as const)
        await expect(providerFor("user", "workspace", mode)).rejects.toThrow();
      expect(() =>
        createLlm({ provider: "gemini", apiKey: "existing-key", model: "any" }),
      ).toThrow();
      await expect(
        assistProvider().draftCodebook({
          brief: { aim: "", questions: [], statements: [] },
          samples: [],
          language: "en",
        }),
      ).rejects.toThrow();
      await expect(
        transcriptionProvider().transcribe({
          media: new Uint8Array(),
          mime: "audio/wav",
          filename: "a.wav",
          durationMs: 0,
          guide: null,
          participantCount: 1,
          seed: "",
        }),
      ).rejects.toThrow();
      await expect(
        generateResponses("user", "workspace", "study", 20),
      ).rejects.toThrow();
      await expect(
        generateParticipants("user", "workspace", "study", 20),
      ).rejects.toThrow();
      expect(network).not.toHaveBeenCalled();
    } finally {
      network.mockRestore();
    }
  });
});
