import { redirect } from "next/navigation";
import { getUser } from "@/lib/dal";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getUser()) redirect("/projects");
  return <main className="flex min-h-screen items-center justify-center p-4">{children}</main>;
}
