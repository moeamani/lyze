import type { AiProviderId } from "@/lib/ai-providers";
import type { z } from "zod";
export interface Llm {
  readonly provider: AiProviderId;
  json<T extends z.ZodType>(
    schema: T,
    system: string,
    prompt: string,
    effort?: "low" | "medium",
  ): Promise<z.infer<T>>;
  write(
    system: string,
    prompt: string,
    pdf?: { data: Uint8Array; name: string } | null,
  ): Promise<string>;
}
export type LlmConfig = {
  provider: AiProviderId;
  apiKey: string;
  model: string;
  baseUrl?: string | null;
  fallbackModel?: string | null;
};
export function createLlm(_config: LlmConfig): Llm {
  void _config;
  throw new Error("Generation is unavailable.");
}
export const isBusy = (_error: unknown) => {
  void _error;
  return false;
};
export function extractJson(text: string): unknown {
  return JSON.parse(text);
}
export const RETRY_DELAYS: number[] = [];
export async function pingLlm(_config: LlmConfig): Promise<"missing"> {
  void _config;
  return "missing";
}
