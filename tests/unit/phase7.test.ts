import { createStudy } from "@/server/services/studies";
import { getGuide } from "@/server/services/guides";
import * as create from "@/server/services/create";
import {
  FORM_CSV_EXAMPLE,
  buildForm,
  draftFormRows,
  parseFormCsv,
  toRespondent,
} from "@/lib/create/form";
import {
  CODEBOOK_CSV_EXAMPLE,
  GUIDE_CSV_EXAMPLE,
  parseCodebookCsv,
  parseGuideCsv,
} from "@/lib/create/misc";
import {
  fakeAnswers,
  parseResponsesCsv,
  responsesCsvExample,
  seeded,
} from "@/lib/create/responses";
import { validateAnswer } from "@/lib/forms/answers";
import { allQuestions } from "@/lib/forms/doc";
import { newId } from "@/lib/ids";
import { db } from "@/server/db";
import { runMigrations } from "@/server/db/migrations";
import { projects, studies, users } from "@/server/db/schema";
import { createWorkspace } from "@/server/services/workspaces";
import { and, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

beforeAll(async () => {
  await runMigrations();
});

describe("CSV formats and generators", () => {
  it("reads the questionnaire example and builds pages", () => {
    const { rows, errors } = parseFormCsv(FORM_CSV_EXAMPLE);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(9);
    const doc = buildForm("Coffee", rows);
    expect(doc.pages.map((p) => p.title)).toEqual([
      "About you",
      "Your mornings",
      "In your words",
    ]);
    const qs = allQuestions(doc);
    expect(qs.find((q) => q.type === "number")!.config).toMatchObject({
      min: 0,
      max: 15,
    });
    expect(
      parseFormCsv("question,type\nHi,single_choice\n").errors[0]!.message,
    ).toBe("needsOptions");
  });

  it("drafts respondent-facing questions from a brief", () => {
    expect(toRespondent("Why do people try to cut down?")).toBe(
      "Why do you try to cut down?",
    );
    const rows = draftFormRows({
      questions: [{ text: "What role does coffee play in people's day?" }],
      statements: [{ text: "The pause matters more than caffeine." }],
    });
    expect(rows.map((r) => r.type)).toEqual([
      "likert",
      "long_text",
      "single_choice",
    ]);
    expect(rows[1]!.question).toBe("What role does coffee play in your day?");
  });

  it("reads guides and codebooks", () => {
    const g = parseGuideCsv(GUIDE_CSV_EXAMPLE);
    expect(g.guide.sections.map((s) => s.title)).toEqual([
      "Warm-up",
      "Coffee routine",
      "Cutting down",
      "Wrap-up",
    ]);
    expect(g.guide.sections[1]!.questions).toHaveLength(2);
    expect(
      parseCodebookCsv(CODEBOOK_CSV_EXAMPLE).rows.filter(
        (r) => r.parent === "Ritual",
      ),
    ).toHaveLength(2);
  });

  it("fakes valid answers and round-trips the responses template", () => {
    const qs = allQuestions(
      buildForm("x", parseFormCsv(FORM_CSV_EXAMPLE).rows),
    );
    const a = fakeAnswers(qs, seeded(1));
    for (const q of qs)
      if (a[q.id] !== undefined)
        expect(validateAnswer(q, a[q.id], false).ok).toBe(true);
    expect(Object.keys(a).length).toBeGreaterThan(5);
    expect(fakeAnswers(qs, seeded(5))).toEqual(fakeAnswers(qs, seeded(5)));
    const parsed = parseResponsesCsv(responsesCsvExample(qs), qs);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.unmatched).toEqual([]);
  });
});

async function demo() {
  const [user] = await db
    .insert(users)
    .values({ name: "Gen Tester", email: `gen-${newId("t")}@example.com` })
    .returning();
  const ws = await createWorkspace(user!.id, {
    name: "Gen Lab",
    withDemo: true,
  });
  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.workspaceId, ws.id));
  const [survey] = await db
    .select()
    .from(studies)
    .where(and(eq(studies.workspaceId, ws.id), eq(studies.type, "survey")));
  const [interviews] = await db
    .select()
    .from(studies)
    .where(and(eq(studies.workspaceId, ws.id), eq(studies.type, "interview")));
  return {
    user: user!,
    ws,
    project: project!,
    survey: survey!,
    interviews: interviews!,
  };
}

describe("manual collection imports", () => {
  it("imports questionnaires, guides and responses without a model", async () => {
    const { user, ws, project, survey, interviews } = await demo();
    const study = await createStudy(user.id, ws.id, project.id, {
      name: "Imported questionnaire",
      type: "survey",
    });
    expect(
      (
        await create.importQuestionnaire(
          user.id,
          ws.id,
          study.id,
          FORM_CSV_EXAMPLE,
        )
      ).questions,
    ).toBe(9);
    await create.importGuide(user.id, ws.id, interviews.id, GUIDE_CSV_EXAMPLE);
    expect(
      (await getGuide(ws.id, interviews.id)).doc.sections.length,
    ).toBeGreaterThan(0);
    const template = await create.responsesTemplate(ws.id, survey.id);
    expect(
      (await create.importResponses(user.id, ws.id, survey.id, template)).count,
    ).toBe(2);
    expect(await create.sourceCounts(ws.id, survey.id)).toMatchObject({
      import: 2,
    });
  });
});
