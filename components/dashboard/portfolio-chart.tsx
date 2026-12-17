"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CURRENCY } from "@/lib/finance/constants";
import type { ChartPoint } from "@/lib/finance/dashboard";
import { formatChartDate, formatSlashDate } from "@/lib/finance/dates";

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: CURRENCY,
});

const compact = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: CURRENCY,
  notation: "compact",
  maximumFractionDigits: 1,
});

export function PortfolioChart({
  points,
  hasHistory,
}: {
  points: ChartPoint[];
  hasHistory: boolean;
}) {
  const recordedInWindow = points.some((point) => point.actual !== null);

  return (
    <section className="rounded-lg border border-zinc-800 px-4 py-6 sm:px-6">
      <h2 className="text-sm font-medium text-zinc-200">Evolução patrimonial</h2>
      <p className="mt-2 text-sm text-zinc-500">
        Últimos 12 meses até a data selecionada. A linha verde liga apenas registros reais.
      </p>
      <div className="mt-6 h-80 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#27272a" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatChartDate}
              stroke="#71717a"
              tick={{ fill: "#a1a1aa", fontSize: 12 }}
              minTickGap={24}
            />
            <YAxis
              tickFormatter={(value: number) => compact.format(value)}
              stroke="#71717a"
              tick={{ fill: "#a1a1aa", fontSize: 12 }}
              width={72}
            />
            <Tooltip content={<ChartTooltip />} />
            <Legend />
            <Line
              type="linear"
              dataKey="requiredCapital"
              name="Patrimônio necessário"
              stroke="#fbbf24"
              strokeDasharray="6 4"
              dot={false}
              strokeWidth={2}
              isAnimationActive={false}
            />
            <Line
              type="linear"
              dataKey="actual"
              name="Meu patrimônio"
              stroke="#34d399"
              strokeWidth={2}
              connectNulls
              dot={<ActualDot />}
              activeDot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {!recordedInWindow ? (
        <p className="mt-4 text-sm text-zinc-500">
          {hasHistory
            ? "Nenhum registro de patrimônio neste período."
            : "Ainda não há registros. A linha tracejada mostra só o patrimônio necessário."}
        </p>
      ) : null}
    </section>
  );
}

function ActualDot({
  cx,
  cy,
  payload,
}: {
  cx?: number;
  cy?: number;
  payload?: ChartPoint;
}) {
  if (payload?.actual == null || cx == null || cy == null) return null;
  return <circle cx={cx} cy={cy} r={3.5} fill="#34d399" />;
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ChartPoint }>;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-3 text-sm text-zinc-100">
      <p className="font-medium">{formatSlashDate(point.date)}</p>
      <p className="mt-2 text-amber-300">
        Patrimônio necessário: {currency.format(point.requiredCapital)}
      </p>
      <p className="mt-1 text-emerald-300">
        {point.actual == null
          ? "Meu patrimônio: sem registro nesta data"
          : `Meu patrimônio: ${currency.format(point.actual)}`}
      </p>
    </div>
  );
}
