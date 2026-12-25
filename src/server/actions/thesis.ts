"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth";
import { installThesis } from "@/server/services/thesis";
export async function installThesisAction(scope: {
  workspaceId: string;
  slug: string;
}) {
  const user = await requireUser();
  const project = await installThesis(user.id, scope.workspaceId);
  revalidatePath(`/w/${scope.slug}`, "layout");
  redirect(`/w/${scope.slug}/p/${project.id}`);
}
