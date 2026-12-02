import Link from "next/link";
import { db } from "@/lib/db";
import { canWrite, requireUser } from "@/lib/dal";

const PAGE = 10;

export default async function Projects({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; archived?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, parseInt(sp.page ?? "1") || 1);
  const showArchived = sp.archived === "1";
  const where = {
    archivedAt: showArchived ? { not: null } : null,
    ...(q ? { OR: [{ name: { contains: q } }, { description: { contains: q } }] } : {}),
  };
  const [items, total] = await Promise.all([
    db.project.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { owner: { select: { name: true } } } }),
    db.project.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(q && { q }), ...(showArchived && { archived: "1" }), page: String(p) })}`;

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{showArchived ? "Archived projects" : "Projects"}</h1>
        {canWrite(user.role) && <Link href="/projects/new" className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-on-primary">New project</Link>}
      </div>
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search…" className="min-w-0 basis-full rounded-full border border-outline bg-transparent px-4 py-2 sm:basis-0 sm:flex-1" />
        {showArchived && <input type="hidden" name="archived" value="1" />}
        <button className="h-11 rounded-full border border-outline px-4 sm:h-auto">Search</button>
        <Link href={showArchived ? "/projects" : "/projects?archived=1"} className="inline-flex h-11 items-center rounded-full border border-outline px-4 text-sm sm:h-auto sm:py-2">{showArchived ? "Active" : "Archived"}</Link>
      </form>
      <ul className="divide-y divide-outline-variant rounded-2xl border border-outline-variant">
        {items.length === 0 && <li className="p-6 text-center text-on-surface-variant">No projects found.</li>}
        {items.map((p) => (
          <li key={p.id}>
            <Link href={`/projects/${p.id}`} className="block p-4 hover:bg-on-surface/5">
              <div className="font-medium">{p.name}</div>
              <div className="line-clamp-1 text-sm text-on-surface-variant">{p.description || "No description"} · {p.owner.name}</div>
            </Link>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="flex items-center justify-center gap-4 text-sm">
          {page > 1 && <Link href={qs(page - 1)}>← Prev</Link>}
          <span>{page} / {pages}</span>
          {page < pages && <Link href={qs(page + 1)}>Next →</Link>}
        </div>
      )}
    </main>
  );
}
