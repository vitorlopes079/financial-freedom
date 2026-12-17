"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogoutButton } from "@/components/layout/logout-button";
import { isNavItemActive, type AppNavItem } from "@/components/layout/nav-items";

export function MobileNav({ items }: { items: readonly AppNavItem[] }) {
  const pathname = usePathname();
  return <MobileNavPanel key={pathname} items={items} pathname={pathname} />;
}

function MobileNavPanel({
  items,
  pathname,
}: {
  items: readonly AppNavItem[];
  pathname: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-b border-zinc-800 md:hidden">
      <div className="flex h-14 items-center justify-between px-5">
        <p className="text-sm font-medium tracking-wide">Financial Freedom</p>
        <button
          type="button"
          className="h-10 rounded-md border border-zinc-800 px-3 text-sm text-zinc-200"
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => setOpen((current) => !current)}
        >
          {open ? "Fechar" : "Menu"}
        </button>
      </div>
      {open ? (
        <nav
          id="mobile-navigation"
          className="flex flex-col gap-1 px-3 pb-4"
          aria-label="Principal"
        >
          {items.map((item) => {
            const active = isNavItemActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-md px-3 py-3 text-sm ${
                  active ? "bg-zinc-900 text-zinc-50" : "text-zinc-300"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="px-0 pt-2">
            <LogoutButton />
          </div>
        </nav>
      ) : null}
    </div>
  );
}
