import AuthForm from "@/components/AuthForm";
import { signup } from "@/app/actions/auth";

export default function Page() {
  return <AuthForm mode="signup" action={signup} />;
}
