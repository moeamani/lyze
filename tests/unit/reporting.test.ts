import { beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { NextRequest } from "next/server";
import en from "../../messages/en.json";
import { db } from "@/server/db";
import { users, studies, projects, responses } from "@/server/db/schema";
import { runMigrations } from "@/server/db/migrations";
import { createWorkspace } from "@/server/services/workspaces";
import { createProject } from "@/server/services/projects";
import { createStudy } from "@/server/services/studies";
import { createPublishedForm } from "@/server/services/forms";
import { buildForm, questionRowSchema } from "@/lib/create/form";
import { startResponse, submitResponse } from "@/server/services/respondent";
import {
  buildDataReport,
  createReport,
  updateReport,
  getReport,
  resolveReport,
  reportMarkdown,
  generateReport,
} from "@/server/services/reports";
import { PrintReport } from "@/components/reports/print-report";
import { ReportBody } from "@/components/reports/report-body";
import { proxy } from "@/proxy";

beforeAll(runMigrations);
describe("non-AI reporting", () => {
  it("restores report, PDF, results and statistics routes while keeping AI screens unavailable", () => {
    for (const path of [
      "/w/lab/p/project/reports",
      "/w/lab/p/project/reports/report?preview=pdf",
      "/w/lab/p/project/s/study/results",
      "/w/lab/p/project/s/study/analyze",
    ])
      expect(proxy(new NextRequest(`https://example.com${path}`)).status).toBe(
        200,
      );
    for (const path of ["/w/lab/settings/ai", "/w/lab/p/project/writeup"])
      expect(proxy(new NextRequest(`https://example.com${path}`)).status).toBe(
        404,
      );
  });
  it("builds charts from saved answers and supports manual reports, without network/model calls", async () => {
    const [user] = await db
      .insert(users)
      .values({ name: "Reporter", email: "reporting-test@example.com" })
      .returning();
    const ws = await createWorkspace(user!.id, {
      name: "Reporting test",
      withDemo: false,
    });
    const project = await createProject(user!.id, ws.id, {
      name: "Data report test",
    });
    const study = await createStudy(user!.id, ws.id, project.id, {
      name: "Ratings",
      type: "survey",
    });
    const doc = buildForm("Ratings", [
      questionRowSchema.parse({
        page: "Ratings",
        type: "number",
        question: "Rating",
        required: true,
        min: 1,
        max: 5,
      }),
    ]);
    const form = await createPublishedForm(db, {
      workspaceId: ws.id,
      studyId: study.id,
      doc,
      userId: user!.id,
    });
    await db
      .update(studies)
      .set({ status: "live" })
      .where(eq(studies.id, study.id));
    for (const value of [1, 3, 5]) {
      const { token } = await startResponse(form.publicId, {});
      await submitResponse(form.publicId, token, {
        [doc.pages[0]!.questions[0]!.id]: value,
      });
    }
    const network = vi.spyOn(globalThis, "fetch");
    try {
      const report = await buildDataReport(user!.id, ws.id, project.id);
      expect(report.blocks.filter((b) => b.type === "question")).toHaveLength(
        1,
      );
      const data = await resolveReport(ws.id, project.id, report.blocks);
      const question = Object.values(data.questions)[0]!;
      expect(question.summary).toMatchObject({
        kind: "scale",
        answered: 3,
        stats: { mean: 3, sd: 2 },
      });
      expect(data.provenance).toBeUndefined();
      const manual = await createReport(user!.id, ws.id, project.id, {
        title: "My report",
      });
      await updateReport(user!.id, ws.id, project.id, manual.id, {
        title: "Edited report",
        blocks: [
          { id: "note", type: "text", text: "Researcher-written note." },
        ],
      });
      expect((await getReport(ws.id, project.id, manual.id)).title).toBe(
        "Edited report",
      );
      await expect(
        generateReport(user!.id, ws.id, project.id),
      ).rejects.toThrow();
      expect(network).not.toHaveBeenCalled();
      await db
        .update(responses)
        .set({ source: "generated" })
        .where(eq(responses.studyId, study.id));
      await db
        .update(projects)
        .set({ name: "Renamed project" })
        .where(eq(projects.id, project.id));
      const sample = await resolveReport(ws.id, project.id, []);
      expect(sample.provenance).toContain("synthetic responses");
      expect(reportMarkdown("Edited title", [], sample)).toContain(
        "synthetic responses",
      );
      for (const component of [
        createElement(PrintReport, {
          title: "Edited title",
          generatedAt: "2026-12-25T00:00:00Z",
          blocks: [],
          data: sample,
        }),
        createElement(ReportBody, {
          title: "Edited title",
          blocks: [],
          data: sample,
        }),
      ]) {
        const html = renderToStaticMarkup(
          createElement(
            NextIntlClientProvider,
            { locale: "en", messages: en, timeZone: "UTC", children: component },
          ),
        );
        expect(html).toContain("synthetic responses");
      }
      const [other] = await db
        .insert(users)
        .values({ name: "Other", email: "reporting-other@example.com" })
        .returning();
      await expect(
        buildDataReport(other!.id, ws.id, project.id),
      ).rejects.toThrow();
    } finally {
      network.mockRestore();
    }
  }, 60000);
});
