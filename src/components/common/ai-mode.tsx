"use client";
import type { AiMode } from "@/server/ai";

type RetiredAiContext = {
  workspaceId: string;
  lyze: boolean;
  own: string | null;
  canPlaceholder: boolean;
  settingsHref: string;
};

/** Compatibility for older components; collection screens expose no generation sources. */
export function AiModeProvider({
  children,
}: {
  value: RetiredAiContext;
  children: React.ReactNode;
}) {
  return children;
}
export function useAiMode(): [
  AiMode,
  (mode: AiMode) => void,
  RetiredAiContext | null,
  AiMode[],
] {
  return ["lyze", () => {}, null, []];
}
export function useAssistant() {
  return "none";
}
export function AiModeSelect(props: { className?: string }) {
  void props;
  return null;
}
export function AiSourceNote(props: { className?: string }) {
  void props;
  return null;
}
export function useCanPlaceholder() {
  return false;
}
