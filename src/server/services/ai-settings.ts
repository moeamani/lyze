import type { AiProviderId } from "@/lib/ai-providers";
import type { LlmConfig } from "@/server/ai/llm";
import { db } from "@/server/db";
import { workspaceAi } from "@/server/db/schema";
import { eq } from "drizzle-orm";
import { requireWorkspace } from "./access";
import { collectionOnly } from "./collection-only";

// Compatibility for stored records and old action clients. No key is read or used.
export type OwnAi = {
  provider: AiProviderId;
  hint: string | null;
  model: string;
  baseUrl: string | null;
};
export type AiStatus = { lyze: boolean; own: OwnAi | null };
export function lyzeCredentials(): LlmConfig | null {
  return null;
}
export async function aiStatus(workspaceId: string): Promise<AiStatus> {
  void workspaceId;
  return { lyze: false, own: null };
}
export async function aiCredentials(
  workspaceId: string,
  source: "lyze" | "own",
): Promise<LlmConfig | null> {
  void [workspaceId, source];
  return null;
}
export async function saveAiSettings(
  userId: string,
  workspaceId: string,
  input: {
    provider: AiProviderId;
    apiKey?: string;
    model: string;
    baseUrl?: string;
  },
) {
  void [userId, workspaceId, input];
  collectionOnly();
}
export async function checkAiKey(
  userId: string,
  workspaceId: string,
): Promise<{ ok: false; reason: "missing" }> {
  void [userId, workspaceId];
  collectionOnly();
  return { ok: false, reason: "missing" };
}
/** Permit owners to remove a key saved by an earlier app version. */
export async function removeAiKey(userId: string, workspaceId: string) {
  await requireWorkspace(userId, workspaceId, "workspace:manage");
  await db.delete(workspaceAi).where(eq(workspaceAi.workspaceId, workspaceId));
}
