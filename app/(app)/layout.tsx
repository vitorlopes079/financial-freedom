import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { appNav } from "@/components/layout/nav-items";
import { getAuthenticatedUser } from "@/lib/auth";

export const instant = false;

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  return <AppShell items={appNav}>{children}</AppShell>;
}
