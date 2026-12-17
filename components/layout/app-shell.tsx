import type { ReactNode } from "react";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Sidebar } from "@/components/layout/sidebar";
import type { AppNavItem } from "@/components/layout/nav-items";

export function AppShell({
  items,
  children,
}: {
  items: readonly AppNavItem[];
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-1">
      <Sidebar items={items} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav items={items} />
        <main className="flex-1 px-5 py-8 md:px-10 md:py-10">{children}</main>
      </div>
    </div>
  );
}
