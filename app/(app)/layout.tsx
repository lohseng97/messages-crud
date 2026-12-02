import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { logout } from "@/app/actions/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center gap-6 border-b border-outline-variant px-6 py-3">
        <Link href="/projects" className="font-semibold">TaskBoard</Link>
        <nav className="flex gap-4 text-sm">
          <Link href="/projects" className="hover:text-primary">Projects</Link>
          <Link href="/messages" className="hover:text-primary">Messages</Link>
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-on-surface-variant">{user.name} · {user.role}</span>
          <form action={logout}><button className="rounded-full border border-outline px-3 py-1">Log out</button></form>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
