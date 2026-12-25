import { and, eq, sql } from "drizzle-orm";
import { db } from "@/server/db";
import {
  projects,
  studies,
  answers,
  responses,
  interviewGuides,
  participants,
  researchSessions,
  sessionParticipants,
  transcripts,
  segments,
} from "@/server/db/schema";
import { newId, newToken } from "@/lib/ids";
import { allQuestions, type FormDoc } from "@/lib/forms/schema";
import { answerColumns, type Answers } from "@/lib/forms/answers";
import {
  SYNTHETIC_TITLE,
  SYNTHETIC_NOTICE,
  simulationWindow,
  simulationForm,
  syntheticSurveyRows,
  syntheticInterview,
  syntheticObservation,
} from "@/lib/thesis-synthetic";
import { thesisGuide } from "@/lib/thesis";
import { requireWorkspace } from "./access";
import { createPublishedForm } from "./forms";
import { recordAudit } from "./audit";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
async function insertRows(
  tx: Tx,
  workspaceId: string,
  studyId: string,
  formId: string,
  doc: FormDoc,
  rows: { at: Date; values: Answers }[],
) {
  const byId = new Map(allQuestions(doc).map((q) => [q.id, q]));
  const records = rows.map((row) => ({
    id: newId("rsp"),
    workspaceId,
    studyId,
    formId,
    formVersion: 1,
    status: "complete" as const,
    source: "generated" as const,
    resumeToken: newToken(),
    locale: "en",
    startedAt: new Date(row.at.getTime() - 600000),
    submittedAt: row.at,
    durationMs: 600000,
    meta: {
      userAgent: "SYNTHETIC — not participant data",
      synthetic: true,
      simulatedTimestamps: true,
    },
  }));
  await tx.insert(responses).values(records);
  const cells = records.flatMap((record, i) =>
    Object.entries(rows[i]!.values).flatMap(([questionId, value]) => {
      const q = byId.get(questionId);
      return q && value !== undefined
        ? [
            {
              responseId: record.id,
              questionId,
              value,
              ...answerColumns(q, value),
            },
          ]
        : [];
    }),
  );
  for (let i = 0; i < cells.length; i += 500)
    await tx.insert(answers).values(cells.slice(i, i + 500));
  return records;
}

/** Explicitly requested demonstration fixture. No model/provider and no changes to real studies. */
export async function installSyntheticThesis(
  userId: string,
  workspaceId: string,
  asOf = new Date(),
) {
  await requireWorkspace(userId, workspaceId, "content:edit");
  const { start, end } = simulationWindow(asOf);
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select id from workspaces where id = ${workspaceId} for update`,
    );
    const [existing] = await tx
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.workspaceId, workspaceId),
          eq(projects.name, SYNTHETIC_TITLE),
        ),
      )
      .limit(1);
    if (existing) return existing;
    const [project] = await tx
      .insert(projects)
      .values({
        workspaceId,
        createdById: userId,
        name: SYNTHETIC_TITLE,
        color: "amber",
        description: `${SYNTHETIC_NOTICE} Simulated window: ${start.toISOString().slice(0, 10)}–${end.toISOString().slice(0, 10)}. 425 simulated surveys, 24 short illustrative interviews, and 24 simulated four-task observation sheets. Closed to public collection.`,
      })
      .returning();
    const reports = [];
    for (const role of ["teacher", "learner"] as const) {
      const makeStudy = async (name: string, type: "survey" | "interview") => {
        const [study] = await tx
          .insert(studies)
          .values({
            workspaceId,
            projectId: project!.id,
            createdById: userId,
            name: `SYNTHETIC — ${role} ${name}`,
            type,
            status: "closed",
            isDemo: true,
            description: SYNTHETIC_NOTICE,
          })
          .returning();
        return study!;
      };
      const survey = await makeStudy("survey", "survey"),
        surveyDoc = simulationForm(role, "survey");
      const form = await createPublishedForm(tx, {
        workspaceId,
        studyId: survey.id,
        doc: surveyDoc,
        userId,
      });
      const data = syntheticSurveyRows(role, surveyDoc, asOf);
      reports.push(data.report);
      const surveyRecords = await insertRows(
        tx,
        workspaceId,
        survey.id,
        form.id,
        surveyDoc,
        data.rows,
      );
      const willingQuestion = allQuestions(surveyDoc).find(
        (q) => q.type === "yes_no" && q.id !== "consent",
      )!;
      const followups = data.rows
        .map((row, index) => ({ row, index }))
        .filter(({ row }) => row.values[willingQuestion.id] === true)
        .slice(0, 12);
      const interview = await makeStudy("illustrative interviews", "interview");
      const guide = thesisGuide(role);
      guide.intro = `${SYNTHETIC_NOTICE} These are short invented illustrations answering all prompts; they are not full interview transcripts.`;
      await tx
        .insert(interviewGuides)
        .values({ workspaceId, studyId: interview.id, doc: guide });
      const observation = await makeStudy("usability observations", "survey"),
        observationDoc = simulationForm(role, "walkthrough");
      const observationForm = await createPublishedForm(tx, {
        workspaceId,
        studyId: observation.id,
        doc: observationDoc,
        userId,
      });
      const observationRows = [];
      for (let i = 0; i < 12; i++) {
        const followup = followups[i]!;
        const code = `SYN-${role === "teacher" ? "T" : "L"}-INT-${String(i + 1).padStart(2, "0")}`;
        const at = new Date(
          start.getTime() +
            600000 +
            ((i + 1) / 14) * (end.getTime() - start.getTime() - 600000),
        );
        const [person] = await tx
          .insert(participants)
          .values({
            workspaceId,
            studyId: interview.id,
            code,
            name: `SYNTHETIC example ${i + 1}`,
            status: "completed",
            consentToken: newToken(),
            createdById: userId,
            attributes: {
              data_origin: "SYNTHETIC — invented example",
              simulated_at: at.toISOString(),
              synthetic_survey_record: followup.row.code,
            },
            notes: "Not a real person. No actual consent or recording exists.",
          })
          .returning();
        await tx
          .update(responses)
          .set({ participantId: person!.id })
          .where(eq(responses.id, surveyRecords[followup.index]!.id));
        const [session] = await tx
          .insert(researchSessions)
          .values({
            workspaceId,
            studyId: interview.id,
            createdById: userId,
            interviewerId: userId,
            title: `SYNTHETIC illustration — ${code}`,
            kind: "interview",
            status: "completed",
            scheduledAt: at,
            startedAt: at,
            endedAt: new Date(at.getTime() + 300000),
            durationMin: 5,
            summary:
              "Short invented illustration, not an original or full-length interview. All timestamps are simulated.",
          })
          .returning();
        await tx
          .insert(sessionParticipants)
          .values({ sessionId: session!.id, participantId: person!.id });
        const [transcript] = await tx
          .insert(transcripts)
          .values({
            workspaceId,
            sessionId: session!.id,
            provider: "synthetic",
            status: "ready",
            language: "en",
            speakers: {
              S1: { name: "SYNTHETIC interviewer", role: "interviewer" },
              S2: {
                name: code,
                role: "participant",
                participantId: person!.id,
              },
            },
          })
          .returning();
        await tx.insert(segments).values(
          syntheticInterview(role, i).map((turn, position) => ({
            ...turn,
            transcriptId: transcript!.id,
            position,
            startMs: position * 10000,
            endMs: (position + 1) * 10000,
          })),
        );
        observationRows.push({
          at,
          values: syntheticObservation(observationDoc, role, i, at),
        });
      }
      await insertRows(
        tx,
        workspaceId,
        observation.id,
        observationForm.id,
        observationDoc,
        observationRows,
      );
    }
    await recordAudit(tx, {
      workspaceId,
      actorId: userId,
      action: "project.created",
      entityType: "project",
      entityId: project!.id,
      metadata: {
        name: SYNTHETIC_TITLE,
        dataOrigin: "synthetic",
        simulationWindow: {
          start: start.toISOString(),
          end: end.toISOString(),
        },
        calibration: reports,
      },
    });
    return project!;
  });
}
