import { and, eq, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { projects, studies, forms, interviewGuides } from "@/server/db/schema";
import { newToken } from "@/lib/ids";
import {
  THESIS_TITLE,
  THESIS_DESCRIPTION,
  thesisSurvey,
  thesisGuide,
  walkthroughForm,
} from "@/lib/thesis";
import { requireWorkspace } from "./access";
import { recordAudit } from "./audit";

export async function installThesis(userId: string, workspaceId: string) {
  await requireWorkspace(userId, workspaceId, "content:edit");
  return db.transaction(async (tx) => {
    // Serialize repeat clicks across serverless instances without a new schema migration.
    await tx.execute(
      sql`select id from workspaces where id = ${workspaceId} for update`,
    );
    const [existing] = await tx
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.workspaceId, workspaceId),
          eq(projects.name, THESIS_TITLE),
        ),
      )
      .limit(1);
    if (existing) return existing;
    const [project] = await tx
      .insert(projects)
      .values({
        workspaceId,
        name: THESIS_TITLE,
        description: THESIS_DESCRIPTION,
        color: "sky",
        createdById: userId,
      })
      .returning();
    for (const role of ["teacher", "learner"] as const) {
      for (const kind of ["survey", "interview", "walkthrough"] as const) {
        const [study] = await tx
          .insert(studies)
          .values({
            workspaceId,
            projectId: project!.id,
            name: `${role === "teacher" ? "Teacher" : "Learner"} ${kind === "walkthrough" ? "usability observations" : kind}`,
            description:
              kind === "survey"
                ? "Background, 20 LDQQ items, attention check and six cognitive-load items. Review consent and language, then publish to begin collection. TTQ omitted. VO4 and UC4 are reverse-scored."
                : kind === "walkthrough"
                  ? "Researcher-entered observation records from the four thesis tasks. Use pseudonymous session codes."
                  : "Semi-structured interview and think-aloud protocol from Appendices C and D. Enter or import actual transcripts.",
            type: kind === "interview" ? "interview" : "survey",
            status: "draft",
            isDemo: false,
            createdById: userId,
          })
          .returning();
        if (kind === "interview")
          await tx
            .insert(interviewGuides)
            .values({
              workspaceId,
              studyId: study!.id,
              doc: thesisGuide(role),
            });
        else
          await tx
            .insert(forms)
            .values({
              workspaceId,
              studyId: study!.id,
              publicId: newToken(),
              draft:
                kind === "survey" ? thesisSurvey(role) : walkthroughForm(role),
            });
      }
    }
    await recordAudit(tx, {
      workspaceId,
      actorId: userId,
      action: "project.created",
      entityType: "project",
      entityId: project!.id,
      metadata: { name: THESIS_TITLE, source: "uploaded-thesis", ttq: false },
    });
    return project!;
  });
}
