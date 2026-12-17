"use client";

import { logout } from "@/app/login/actions";

export function LogoutButton() {
  return (
    <form action={logout}>
      <button
        type="submit"
        className="h-10 w-full rounded-md border border-zinc-800 px-3 text-left text-sm text-zinc-300 hover:bg-zinc-900"
      >
        Sair
      </button>
    </form>
  );
}
