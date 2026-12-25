import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getProjectContext } from "@/server/queries/workspace";
import { listStudies } from "@/server/services/studies";
import { completedByStudy } from "@/server/services/responses";
import { collectsResponses } from "@/lib/studies";
import { can } from "@/lib/permissions";
import { EmptyState } from "@/components/common/empty-state";
import { NewStudyButton } from "@/components/studies/study-dialog";
import { StudyCard } from "@/components/studies/study-card";
import { ClipboardIllustration } from "@/components/illustrations";
import { SYNTHETIC_TITLE } from "@/lib/thesis-synthetic";
import { db } from "@/server/db";
import { auditEvents } from "@/server/db/schema";
import { and, eq } from "drizzle-orm";

export async function generateMetadata({
  params,
}: PageProps<"/w/[ws]/p/[projectId]">): Promise<Metadata> {
  const { ws, projectId } = await params;
  const { project } = await getProjectContext(ws, projectId);
  return { title: project.name };
}

export default async function ProjectPage({
  params,
}: PageProps<"/w/[ws]/p/[projectId]">) {
  const { ws, projectId } = await params;
  const { workspace, role, project } = await getProjectContext(ws, projectId);
  const t = await getTranslations("projects");
  const [studies, completed] = await Promise.all([
    listStudies(workspace.id, project.id),
    completedByStudy(workspace.id),
  ]);
  const canEdit = can(role, "content:edit");
  const scope = {
    workspaceId: workspace.id,
    slug: workspace.slug,
    projectId: project.id,
  };
  const [simulation] =
    project.name === SYNTHETIC_TITLE
      ? await db
          .select({ metadata: auditEvents.metadata })
          .from(auditEvents)
          .where(
            and(
              eq(auditEvents.workspaceId, workspace.id),
              eq(auditEvents.entityId, project.id),
              eq(auditEvents.action, "project.created"),
            ),
          )
          .limit(1)
      : [];

  return (
    <section aria-labelledby="studies-heading" className="flex flex-col gap-3">
      {simulation && (
        <details className="rounded-xl border p-4">
          <summary className="cursor-pointer font-medium">
            Synthetic data provenance and achieved statistics
          </summary>
          <p className="mt-3 text-sm text-muted-foreground">
            These statistics describe the simulation. Differences from thesis
            targets are retained transparently; this is not the original
            dataset.
          </p>
          <pre className="mt-3 max-h-96 overflow-auto text-xs break-words whitespace-pre-wrap">
            {JSON.stringify(simulation.metadata, null, 2)}
          </pre>
        </details>
      )}
      <h2 id="studies-heading" className="text-lg font-semibold">
        {t("studiesHeading")}{" "}
        <span className="font-normal text-muted-foreground tabular-nums">
          ({studies.length})
        </span>
      </h2>
      {studies.length === 0 ? (
        <EmptyState
          illustration={<ClipboardIllustration />}
          title={t("noStudiesTitle")}
          description={canEdit ? t("noStudiesBody") : t("noStudiesReadOnly")}
        >
          {canEdit && <NewStudyButton scope={scope} variant="outline" />}
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5">
          {studies.map((s) => (
            <li key={s.id}>
              <StudyCard
                href={`/w/${ws}/p/${project.id}/s/${s.id}`}
                study={s}
                responses={
                  collectsResponses(s.type)
                    ? (completed.get(s.id) ?? 0)
                    : undefined
                }
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
