import AuthForm from "@/components/AuthForm";
import { login } from "@/app/actions/auth";

export default function Page() {
  return <AuthForm mode="login" action={login} />;
}
