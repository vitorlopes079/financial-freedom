import type { ReactNode } from "react";

export function MetricCard({
  label,
  value,
  detail,
  tone = "neutral",
  children,
}: {
  label: string;
  value: string;
  detail?: string;
  tone?: "neutral" | "positive";
  children?: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-zinc-800 px-6 py-6">
      <h2
        className={`text-sm font-medium ${
          tone === "positive" ? "text-emerald-400" : "text-zinc-400"
        }`}
      >
        {label}
      </h2>
      <p className="mt-8 text-3xl font-semibold tracking-tight text-zinc-100">
        {value}
      </p>
      {detail ? <p className="mt-3 text-sm leading-6 text-zinc-500">{detail}</p> : null}
      {children}
    </section>
  );
}
