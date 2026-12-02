import { redirect } from "next/navigation";
import { getUser } from "@/lib/dal";

export default async function Home() {
  redirect((await getUser()) ? "/projects" : "/login");
}
