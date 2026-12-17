export type AppNavItem = {
  href: string;
  label: string;
};

export const appNav = [
  { href: "/", label: "Dashboard" },
  { href: "/patrimonio", label: "Patrimônio" },
  { href: "/configuracoes", label: "Configurações" },
] as const satisfies readonly AppNavItem[];

export const previewNav = [
  { href: "/dev/preview", label: "Dashboard" },
  { href: "/dev/preview/patrimonio", label: "Patrimônio" },
  { href: "/dev/preview/configuracoes", label: "Configurações" },
] as const satisfies readonly AppNavItem[];

export function isNavItemActive(pathname: string, href: string) {
  if (href === "/" || href === "/dev/preview") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
