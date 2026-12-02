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
        {canWrite(user.role) && <Link href="/projects/new" className="rounded-full bg-[#0b84fe] px-4 py-2 text-sm font-medium text-white">New project</Link>}
      </div>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Search…" className="flex-1 rounded-full border border-black/15 bg-transparent px-4 py-2 dark:border-white/20" />
        {showArchived && <input type="hidden" name="archived" value="1" />}
        <button className="rounded-full border border-black/15 px-4 dark:border-white/20">Search</button>
        <Link href={showArchived ? "/projects" : "/projects?archived=1"} className="rounded-full border border-black/15 px-4 py-2 text-sm dark:border-white/20">{showArchived ? "Active" : "Archived"}</Link>
      </form>
      <ul className="divide-y divide-black/10 rounded-2xl border border-black/10 dark:divide-white/10 dark:border-white/10">
        {items.length === 0 && <li className="p-6 text-center text-neutral-500">No projects found.</li>}
        {items.map((p) => (
          <li key={p.id}>
            <Link href={`/projects/${p.id}`} className="block p-4 hover:bg-black/[.03] dark:hover:bg-white/[.04]">
              <div className="font-medium">{p.name}</div>
              <div className="line-clamp-1 text-sm text-neutral-500">{p.description || "No description"} · {p.owner.name}</div>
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
