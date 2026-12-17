import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { previewNav } from "@/components/layout/nav-items";

export default function DevPreviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (process.env.NODE_ENV !== "development") notFound();

  return <AppShell items={previewNav}>{children}</AppShell>;
}
