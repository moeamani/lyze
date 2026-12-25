import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/server/db";
import { runMigrations } from "@/server/db/migrations";
import {
  users,
  studies,
  responses,
  participants,
  researchSessions,
  forms,
} from "@/server/db/schema";
import { allQuestions, formDocSchema } from "@/lib/forms/schema";
import { validateAnswer } from "@/lib/forms/answers";
import {
  simulationForm,
  syntheticSurveyRows,
  simulationWindow,
  TARGETS,
  syntheticObservation,
  syntheticInterview,
} from "@/lib/thesis-synthetic";
import { installSyntheticThesis } from "@/server/services/thesis-synthetic";
import { installThesis } from "@/server/services/thesis";
import { createWorkspace, workspaceCounts } from "@/server/services/workspaces";
import { getPublicForm } from "@/server/services/respondent";
import { loadStudyDataset } from "@/server/services/analysis";
import { exportTable } from "@/lib/exports/table";

const asOf = new Date("2026-12-25T12:00:00Z");
beforeAll(runMigrations);
describe("explicit synthetic thesis fixture", () => {
  it("labels every record, validates every answer, and approximates reported marginal statistics", () => {
    const { start, end } = simulationWindow(asOf);
    expect(start.toISOString()).toBe("2026-09-25T00:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-25T00:00:00.000Z");
    for (const role of ["teacher", "learner"] as const) {
      const doc = simulationForm(role, "survey");
      expect(formDocSchema.safeParse(doc).success).toBe(true);
      const { rows, report } = syntheticSurveyRows(role, doc, asOf);
      expect(rows).toHaveLength(TARGETS[role].n);
      expect(syntheticSurveyRows(role, doc, asOf).rows).toEqual(rows);
      for (const row of rows) {
        expect(row.values.data_origin).toContain("SYNTHETIC");
        expect(row.at.getTime()).toBeGreaterThanOrEqual(start.getTime());
        expect(row.at.getTime()).toBeLessThanOrEqual(end.getTime());
        for (const q of allQuestions(doc))
          expect(
            validateAnswer(q, row.values[q.id], q.required),
            q.title,
          ).toMatchObject({ ok: true });
        expect(Object.keys(row.values).some((k) => /^TP\d/.test(k))).toBe(
          false,
        );
      }
      for (const metric of Object.values(report.domains)) {
        expect(metric.mean).toBeCloseTo(metric.targetMean, 2);
        expect(metric.sd).toBeCloseTo(metric.targetSD, 2);
      }
      expect(report.cognitiveLoad.mean).toBeCloseTo(
        report.cognitiveLoad.targetMean,
        2,
      );
      expect(report.cognitiveLoad.sd).toBeCloseTo(
        report.cognitiveLoad.targetSD,
        2,
      );
      const gender = allQuestions(doc).find((q) => q.title === "Gender")!;
      if (gender.type === "single_choice")
        expect(
          rows.filter(
            (row) =>
              (row.values[gender.id] as { choice: string }).choice ===
              gender.config.options[0]!.id,
          ),
        ).toHaveLength(TARGETS[role].female);
      const obs = simulationForm(role, "walkthrough"),
        values = syntheticObservation(obs, role, 0, start);
      for (const q of allQuestions(obs))
        expect(
          validateAnswer(q, values[q.id], q.required),
          q.title,
        ).toMatchObject({ ok: true });
      expect(syntheticInterview(role, 0)).toHaveLength(22);
      expect(
        syntheticInterview(role, 0).every((turn) =>
          turn.text.startsWith("[SYNTHETIC"),
        ),
      ).toBe(true);
    }
  });
  it("keeps demonstrations closed and separate from the real project and real response totals", async () => {
    const [user] = await db
      .insert(users)
      .values({
        name: "Synthetic fixture test",
        email: "synthetic-thesis@example.com",
      })
      .returning();
    const ws = await createWorkspace(user!.id, {
      name: "Synthetic fixture test",
      withDemo: false,
    });
    const real = await installThesis(user!.id, ws.id);
    const demo = await installSyntheticThesis(user!.id, ws.id, asOf);
    expect(demo.id).not.toBe(real.id);
    expect((await installSyntheticThesis(user!.id, ws.id, asOf)).id).toBe(
      demo.id,
    );
    const demoStudies = await db
      .select()
      .from(studies)
      .where(eq(studies.projectId, demo.id));
    expect(demoStudies).toHaveLength(6);
    expect(
      demoStudies.every(
        (s) =>
          s.isDemo && s.status === "closed" && s.name.startsWith("SYNTHETIC"),
      ),
    ).toBe(true);
    const records = await db
      .select()
      .from(responses)
      .where(eq(responses.workspaceId, ws.id));
    expect(records).toHaveLength(449);
    expect(
      records.every(
        (r) =>
          r.source === "generated" && r.meta.userAgent?.includes("SYNTHETIC"),
      ),
    ).toBe(true);
    expect(
      records.every((r) => demoStudies.some((s) => s.id === r.studyId)),
    ).toBe(true);
    expect((await workspaceCounts(ws.id)).responses).toBe(0);
    const people = await db
      .select()
      .from(participants)
      .where(eq(participants.workspaceId, ws.id));
    expect(people).toHaveLength(24);
    expect(records.filter((r) => r.participantId !== null)).toHaveLength(24);
    expect(
      people.every((p) => p.code.startsWith("SYN-") && p.consentAt === null),
    ).toBe(true);
    expect(
      await db
        .select()
        .from(researchSessions)
        .where(eq(researchSessions.workspaceId, ws.id)),
    ).toHaveLength(24);
    const demoForms = await db
      .select()
      .from(forms)
      .where(eq(forms.workspaceId, ws.id));
    const survey = demoStudies.find(
      (s) => s.name === "SYNTHETIC — teacher survey",
    )!;
    const exported = exportTable(
      await loadStudyDataset(ws.id, survey.id),
      "labels",
    );
    expect(exported.rows).toHaveLength(172);
    expect(
      exported.rows.every((row) =>
        row.includes("SYNTHETIC — NOT COLLECTED FROM A PARTICIPANT"),
      ),
    ).toBe(true);
    for (const form of demoForms.filter((f) =>
      demoStudies.some((s) => s.id === f.studyId),
    ))
      expect((await getPublicForm(form.publicId))?.open).toBe(false);
    const [other] = await db
      .insert(users)
      .values({ name: "Stranger", email: "stranger-synthetic@example.com" })
      .returning();
    await expect(
      installSyntheticThesis(other!.id, ws.id, asOf),
    ).rejects.toThrow();
  }, 60000);
});
