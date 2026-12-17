import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const instant = false;

export default async function LoginPage() {
  const user = await getAuthenticatedUser();
  if (user) redirect("/");

  return (
    <main className="flex min-h-dvh flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm">
        <p className="text-sm font-medium tracking-wide text-zinc-400">
          Financial Freedom
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Entrar</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          Acesso privado da conta criada no Supabase.
        </p>
        <div className="mt-8">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
