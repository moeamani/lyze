import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/server/db";
import { runMigrations } from "@/server/db/migrations";
import {
  users,
  studies,
  forms,
  responses,
  participants,
} from "@/server/db/schema";
import { createWorkspace } from "@/server/services/workspaces";
import { installThesis } from "@/server/services/thesis";
import { thesisSurvey, thesisGuide, walkthroughForm } from "@/lib/thesis";
import { allQuestions, formDocSchema } from "@/lib/forms/schema";
import { guideDocSchema } from "@/lib/interviews/guide";
import { nextStep, validateSubmission } from "@/lib/forms/logic";

beforeAll(runMigrations);
describe("thesis collection", () => {
  it("preserves instrument wording, order and scales without TTQ", () => {
    for (const role of ["teacher", "learner"] as const) {
      const doc = thesisSurvey(role);
      expect(formDocSchema.safeParse(doc).success).toBe(true);
      const qs = allQuestions(doc);
      expect(qs).toHaveLength(37);
      expect(qs.filter((q) => /^TP/.test(q.id))).toHaveLength(0);
      const co2 = qs.findIndex((q) => q.id === "CO2");
      expect(qs[co2 + 1]!.id).toBe("AC");
      expect(qs[co2 + 2]!.id).toBe("CO3");
      expect(qs.filter((q) => q.type === "likert")).toHaveLength(21);
      expect(qs.filter((q) => /^CL/.test(q.id))).toHaveLength(6);
      for (const q of qs.filter((q) => /^CL/.test(q.id)))
        expect(q).toMatchObject({
          type: "number",
          config: { min: 0, max: 10, integer: true },
        });
      expect(qs.find((q) => q.id === "FV2")!.title).toContain(
        role === "teacher"
          ? "assignments and submissions"
          : "status of my tasks",
      );
      expect(doc.logic[0]).toMatchObject({
        action: "end_form",
        screenOut: true,
      });
      expect(validateSubmission(doc, { consent: false })).toMatchObject({
        ok: true,
        screenOut: true,
        message: "You have declined participation. Thank you.",
      });
      expect(nextStep(doc, 0, { consent: false })).toMatchObject({
        type: "end",
        screenOut: true,
      });
      expect(nextStep(doc, 0, { consent: true })).toMatchObject({
        type: "page",
        index: 1,
      });
      expect(guideDocSchema.safeParse(thesisGuide(role)).success).toBe(true);
      expect(thesisGuide(role).sections[1]!.questions).toHaveLength(4);
      expect(formDocSchema.safeParse(walkthroughForm(role)).success).toBe(true);
    }
  });
  it("installs six real, empty draft studies atomically and reuses an existing installation", async () => {
    const [user] = await db
      .insert(users)
      .values({ name: "Thesis owner", email: "thesis-owner@example.com" })
      .returning();
    const ws = await createWorkspace(user!.id, {
      name: "Thesis collection",
      withDemo: false,
    });
    const first = await installThesis(user!.id, ws.id);
    const again = await installThesis(user!.id, ws.id);
    expect(again.id).toBe(first.id);
    const rows = await db
      .select()
      .from(studies)
      .where(eq(studies.projectId, first.id));
    expect(rows).toHaveLength(6);
    expect(rows.every((s) => s.status === "draft" && !s.isDemo)).toBe(true);
    expect(
      await db.select().from(forms).where(eq(forms.workspaceId, ws.id)),
    ).toHaveLength(4);
    expect(
      await db.select().from(responses).where(eq(responses.workspaceId, ws.id)),
    ).toHaveLength(0);
    expect(
      await db
        .select()
        .from(participants)
        .where(eq(participants.workspaceId, ws.id)),
    ).toHaveLength(0);
    const [stranger] = await db
      .insert(users)
      .values({ name: "Other", email: "thesis-stranger@example.com" })
      .returning();
    await expect(installThesis(stranger!.id, ws.id)).rejects.toThrow();
  });
});
