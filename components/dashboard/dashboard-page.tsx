"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { DateSelector, useSelectedDate } from "@/components/dashboard/date-selector";
import { MetricCard } from "@/components/dashboard/metric-card";
import { PortfolioChart } from "@/components/dashboard/portfolio-chart";
import { PageHeader } from "@/components/layout/page-header";
import { CURRENCY } from "@/lib/finance/constants";
import { chartSeries, dashboardOnDate } from "@/lib/finance/dashboard";
import type { GoalInput } from "@/lib/finance/goal";
import { formatSlashDate } from "@/lib/finance/dates";
import { BRAZIL_TIME_ZONE, civilToday, type Snapshot } from "@/lib/finance/snapshots";
import {
  getPreviewData,
  getPreviewServerData,
  restorePreviewDemo,
  savePreviewSnapshots,
  subscribePreview,
} from "@/lib/preview/store";

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: CURRENCY,
});

const percent = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 1,
});

export function DashboardPage({
  goal,
  snapshots,
  preview = false,
  loadError = false,
  settingsHref = "/configuracoes",
  portfolioHref = "/patrimonio",
}: {
  goal: GoalInput | null;
  snapshots: Snapshot[];
  preview?: boolean;
  loadError?: boolean;
  settingsHref?: string;
  portfolioHref?: string;
}) {
  const previewData = useSyncExternalStore(
    subscribePreview,
    getPreviewData,
    getPreviewServerData,
  );
  const selectedDate = useSelectedDate();
  const activeGoal = preview ? previewData.goal : goal;
  const activeSnapshots = preview ? previewData.snapshots : snapshots;
  const today = selectedDate ? civilToday(BRAZIL_TIME_ZONE) : "";
  const view =
    activeGoal && selectedDate
      ? dashboardOnDate(activeGoal, activeSnapshots, selectedDate, today)
      : null;
  const series =
    activeGoal && selectedDate
      ? chartSeries(activeGoal, activeSnapshots, selectedDate)
      : null;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10">
      <PageHeader
        title="Dashboard"
        description="Quanto capital sustentaria a renda desejada nesta data, preservando o poder de compra."
        actions={<DateSelector date={selectedDate} />}
      />

      {preview ? (
        <section className="rounded-lg border border-dashed border-zinc-700 px-6 py-4 text-sm leading-6 text-zinc-400">
          Demonstração isolada. Estes valores não são da sua conta e não são gravados no Supabase.
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => savePreviewSnapshots([])}
              className="h-9 rounded-md border border-zinc-700 px-3 text-zinc-200"
            >
              Testar sem histórico
            </button>
            <button
              type="button"
              onClick={restorePreviewDemo}
              className="h-9 rounded-md border border-zinc-700 px-3 text-zinc-200"
            >
              Restaurar demonstração
            </button>
          </div>
        </section>
      ) : null}

      {loadError ? (
        <p role="alert" className="text-sm text-red-400">
          Não foi possível carregar os dados. Recarregue a página.
        </p>
      ) : null}

      {!loadError && !activeGoal ? (
        <section className="rounded-lg border border-zinc-800 px-6 py-8">
          <h2 className="text-lg font-medium text-zinc-100">Defina a meta primeiro</h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-400">
            A data base e a renda mensal desejada ainda não foram salvas. Nada é gravado
            automaticamente.
          </p>
          <Link
            href={settingsHref}
            className="mt-6 inline-flex h-11 items-center rounded-md bg-zinc-50 px-4 text-sm font-medium text-zinc-950"
          >
            Abrir configurações
          </Link>
        </section>
      ) : null}

      {view && series ? (
        <>
          {view.future ? (
            <p className="rounded-lg border border-amber-900/60 bg-amber-950/30 px-4 py-3 text-sm leading-6 text-amber-200">
              Data futura. O patrimônio necessário e a renda desejada são uma projeção.
              {view.portfolio
                ? " O saldo exibido é o último registro real, não uma previsão da carteira."
                : " Não há registro real para representar a carteira nessa data."}
            </p>
          ) : null}

          {activeSnapshots.length === 0 ? (
            <section className="rounded-lg border border-zinc-800 px-6 py-6">
              <h2 className="text-base font-medium text-zinc-100">
                Nenhum patrimônio registrado
              </h2>
              <p className="mt-2 text-sm leading-6 text-zinc-400">
                Os indicadores da carteira ficam indisponíveis até existir um registro na
                data selecionada ou antes dela.
              </p>
              <Link
                href={portfolioHref}
                className="mt-4 inline-flex text-sm font-medium text-zinc-100 underline"
              >
                Registrar patrimônio
              </Link>
            </section>
          ) : null}

          <div className="grid gap-6 md:grid-cols-2">
            <MetricCard
              label="Patrimônio registrado"
              value={view.portfolio ? currency.format(view.portfolio.amount) : "Indisponível"}
              detail={
                view.portfolio
                  ? view.future
                    ? `Último registro em ${formatSlashDate(view.portfolio.snapshotDate)}. Não é o saldo futuro.`
                    : `Registro de ${formatSlashDate(view.portfolio.snapshotDate)}.`
                  : "Nenhum registro até esta data."
              }
            />
            <MetricCard
              label="Patrimônio necessário"
              value={currency.format(view.requiredCapital)}
              detail={
                view.future
                  ? "Projeção para a data selecionada, pela inflação."
                  : "Capital para sustentar a renda e repor a inflação."
              }
            />
            <MetricCard
              label="Renda mensal desejada"
              value={currency.format(view.desiredIncome)}
              detail="Renda da data base corrigida pela inflação até esta data."
            />
            <MetricCard
              label="Renda mensal suportada"
              value={
                view.portfolio
                  ? currency.format(view.portfolio.supportedIncome)
                  : "Indisponível"
              }
              detail="Estimativa teórica. Não considera impostos nem taxas."
            />
            <MetricCard
              label="Independência financeira"
              value={
                view.portfolio ? `${percent.format(view.portfolio.progress)}%` : "Indisponível"
              }
              tone={view.portfolio && view.portfolio.progress >= 100 ? "positive" : "neutral"}
              detail="Patrimônio registrado dividido pelo capital necessário."
            >
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-emerald-400"
                  style={{
                    width: `${
                      view.portfolio
                        ? Math.min(100, Math.max(0, view.portfolio.progress))
                        : 0
                    }%`,
                  }}
                />
              </div>
            </MetricCard>
            <MetricCard
              label={
                view.portfolio && view.portfolio.remaining < 0
                  ? "Excedente"
                  : "Patrimônio restante"
              }
              tone={view.portfolio && view.portfolio.remaining < 0 ? "positive" : "neutral"}
              value={
                view.portfolio
                  ? currency.format(Math.abs(view.portfolio.remaining))
                  : "Indisponível"
              }
              detail={
                view.portfolio && view.portfolio.remaining < 0
                  ? "A carteira registrada supera o capital necessário."
                  : "Capital que ainda falta para a meta nesta data."
              }
            />
            <MetricCard
              label="Renda mensal em valores da data base"
              value={
                view.portfolio
                  ? currency.format(view.portfolio.supportedIncomeAtBase)
                  : "Indisponível"
              }
              detail="Renda suportada convertida ao poder de compra da data base."
            />
          </div>

          <PortfolioChart points={series.points} hasHistory={activeSnapshots.length > 0} />
        </>
      ) : null}
    </div>
  );
}
