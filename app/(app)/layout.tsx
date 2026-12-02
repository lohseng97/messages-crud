import Link from "next/link";
import UserMenu from "@/components/UserMenu";
import { requireUser } from "@/lib/dal";
import { logout } from "@/app/actions/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="flex min-h-dvh flex-col">
      {/* Fixed 3.5rem height (never wraps); the messages layout subtracts exactly this. */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-outline-variant px-4 sm:gap-6 sm:px-6">
        <Link href="/projects" className="font-semibold">TaskBoard</Link>
        <nav className="flex text-sm sm:gap-2">
          <Link href="/projects" className="inline-flex h-11 items-center rounded-full px-2 hover:text-primary">Projects</Link>
          <Link href="/messages" className="inline-flex h-11 items-center rounded-full px-2 hover:text-primary">Messages</Link>
        </nav>
        <div className="ml-auto hidden items-center gap-3 text-sm sm:flex">
          <span className="text-on-surface-variant">{user.name} · {user.role}</span>
          <form action={logout}><button className="rounded-full border border-outline px-3 py-1">Log out</button></form>
        </div>
        <div className="ml-auto sm:hidden">
          <UserMenu name={user.name} role={user.role} />
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
