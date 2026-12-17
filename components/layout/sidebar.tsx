"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoutButton } from "@/components/layout/logout-button";
import { isNavItemActive, type AppNavItem } from "@/components/layout/nav-items";

export function Sidebar({ items }: { items: readonly AppNavItem[] }) {
  const pathname = usePathname();

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-zinc-800 md:flex">
      <div className="px-6 pt-8">
        <p className="text-sm font-medium tracking-wide">Financial Freedom</p>
      </div>
      <nav className="flex flex-1 flex-col gap-1 px-3 py-8" aria-label="Principal">
        {items.map((item) => {
          const active = isNavItemActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`rounded-md px-3 py-2 text-sm ${
                active
                  ? "bg-zinc-900 text-zinc-50"
                  : "text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-100"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="px-3 pb-6">
        <LogoutButton />
      </div>
    </aside>
  );
}
