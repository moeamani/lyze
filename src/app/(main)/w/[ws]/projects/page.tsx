import { EmptyState } from "@/components/common/empty-state";
import { PageContainer, PageHeader } from "@/components/common/page-header";
import { SegmentedNav } from "@/components/common/segmented-nav";
import { FoldersIllustration } from "@/components/illustrations";
import { NewProjectButton } from "@/components/projects/new-project-button";
import { ProjectBoard } from "@/components/projects/project-board";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/permissions";
import {
  installThesisAction,
  installSyntheticThesisAction,
} from "@/server/actions/thesis";
import { SYNTHETIC_TITLE } from "@/lib/thesis-synthetic";
import { getWorkspaceContext } from "@/server/queries/workspace";
import { listGroups, listProjects } from "@/server/services/projects";
import { ArchiveIcon } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { THESIS_TITLE } from "@/lib/thesis";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("projects");
  return { title: t("title") };
}

export default async function ProjectsPage({
  params,
  searchParams,
}: PageProps<"/w/[ws]/projects">) {
  const { ws } = await params;
  const archived = (await searchParams).view === "archived";
  const { workspace, role } = await getWorkspaceContext(ws);
  const t = await getTranslations("projects");
  const [projects, groups] = await Promise.all([
    listProjects(workspace.id, { archived }),
    listGroups(workspace.id),
  ]);
  const scope = { workspaceId: workspace.id, slug: workspace.slug };
  const canEdit = can(role, "content:edit");
  const thesis = projects.find((project) => project.name === THESIS_TITLE);
  const synthetic = projects.find(
    (project) => project.name === SYNTHETIC_TITLE,
  );

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={canEdit && <NewProjectButton scope={scope} />}
      />
      {canEdit && !archived && (
        <form
          action={installThesisAction.bind(null, scope)}
          className="space-y-3 rounded-xl border bg-card p-5"
        >
          <h2 className="font-semibold">Amani thesis collection project</h2>
          <p className="text-sm text-muted-foreground">
            Teacher and learner surveys, interviews, and usability observation
            sheets from the thesis. TTQ omitted. Starts with zero responses.
            Review the English instruments and consent before publishing.
          </p>
          {thesis ? (
            <Button asChild variant="outline">
              <Link href={`/w/${ws}/p/${thesis.id}`}>Open thesis project</Link>
            </Button>
          ) : (
            <Button type="submit" variant="outline">
              Open or set up thesis project
            </Button>
          )}
        </form>
      )}

      {canEdit && !archived && (
        <form
          action={installSyntheticThesisAction.bind(null, scope)}
          className="space-y-3 rounded-xl border border-amber-500/40 bg-card p-5"
        >
          <h2 className="font-semibold">Synthetic demonstration dataset</h2>
          <p className="text-sm text-muted-foreground">
            A separate, clearly labeled simulation: 425 surveys, 24 short
            illustrative interviews and 24 usability observation sheets. Dates
            are simulated across the latest three months. Individual responses
            are invented; the original dataset cannot be reconstructed from the
            thesis. TTQ excluded. Closed to public collection.
          </p>
          {synthetic ? (
            <Button asChild variant="outline">
              <Link href={`/w/${ws}/p/${synthetic.id}`}>
                Open synthetic demonstration
              </Link>
            </Button>
          ) : (
            <Button type="submit" variant="outline">
              Set up synthetic demonstration
            </Button>
          )}
        </form>
      )}
      <SegmentedNav
        label={t("views")}
        items={[
          { href: `/w/${ws}/projects`, label: t("active"), active: !archived },
          {
            href: `/w/${ws}/projects?view=archived`,
            label: (
              <>
                <ArchiveIcon />
                {t("archivedTab")}
              </>
            ),
            active: archived,
          },
        ]}
      />

      {projects.length === 0 ? (
        archived ? (
          <EmptyState
            illustration={<FoldersIllustration />}
            title={t("noArchivedTitle")}
            description={t("noArchivedBody")}
          />
        ) : (
          <EmptyState
            illustration={<FoldersIllustration />}
            title={t("emptyTitle")}
            description={canEdit ? t("emptyBody") : t("emptyBodyReadOnly")}
          >
            {canEdit && <NewProjectButton scope={scope} variant="soft" />}
          </EmptyState>
        )
      ) : (
        <ProjectBoard
          scope={scope}
          groups={
            archived ? [] : groups.map((g) => ({ id: g.id, name: g.name }))
          }
          projects={projects}
          canEdit={canEdit && !archived}
        />
      )}
    </PageContainer>
  );
}
