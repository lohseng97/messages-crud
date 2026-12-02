import { redirect } from "next/navigation";
import ProjectForm from "@/components/ProjectForm";
import { createProject } from "@/app/actions/projects";
import { canWrite, requireUser } from "@/lib/dal";

export default async function NewProject() {
  if (!canWrite((await requireUser()).role)) redirect("/projects");
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">New project</h1>
      <ProjectForm action={createProject} submitLabel="Create" />
    </main>
  );
}
