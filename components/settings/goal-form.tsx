"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import {
  getPreviewData,
  getPreviewServerData,
  savePreviewGoal,
  subscribePreview,
} from "@/lib/preview/store";
import {
  saveGoalAction,
  type SaveGoalState,
} from "@/app/(app)/configuracoes/actions";
import {
  ANNUAL_INFLATION_RATE,
  ANNUAL_RETURN_RATE,
  CURRENCY,
  DEFAULT_HORIZON_YEARS,
  DEFAULT_MONTHLY_INCOME,
} from "@/lib/finance/constants";
import {
  projectGoal,
  validateGoalInput,
  type GoalInput,
  type GoalInputError,
} from "@/lib/finance/goal";

const idleState: SaveGoalState = { status: "idle" };

const inputMessages: Record<GoalInputError, string> = {
  invalid_date: "Informe uma data base válida.",
  invalid_income:
    "Informe uma renda mensal maior que zero, com até duas casas decimais.",
};

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: CURRENCY,
});

const percent = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 1,
});

export function GoalForm({
  initialGoal,
  preview = false,
  loadError = false,
}: {
  initialGoal: GoalInput | null;
  preview?: boolean;
  loadError?: boolean;
}) {
  const today = useLocalToday();
  const previewData = useSyncExternalStore(
    subscribePreview,
    getPreviewData,
    getPreviewServerData,
  );
  const sourceGoal = preview ? previewData.goal : initialGoal;
  const sourceKey = `${preview ? "preview" : "account"}|${sourceGoal?.baseDate ?? ""}|${sourceGoal?.monthlyIncome ?? ""}`;
  const [baseDate, setBaseDate] = useState<string | null>(sourceGoal?.baseDate ?? null);
  const [monthlyIncome, setMonthlyIncome] = useState(
    incomeInputValue(sourceGoal?.monthlyIncome ?? DEFAULT_MONTHLY_INCOME),
  );
  const [appliedKey, setAppliedKey] = useState(sourceKey);
  if (appliedKey !== sourceKey) {
    setAppliedKey(sourceKey);
    setBaseDate(sourceGoal?.baseDate ?? null);
    setMonthlyIncome(
      incomeInputValue(sourceGoal?.monthlyIncome ?? DEFAULT_MONTHLY_INCOME),
    );
  }
  const [state, formAction, pending] = useActionState(
    preview ? savePreview : saveGoalAction,
    idleState,
  );

  const dateValue = baseDate ?? today;
  const parsed = dateValue
    ? validateGoalInput(dateValue, monthlyIncome)
    : null;
  const projection = parsed?.ok ? projectGoal(parsed.value.monthlyIncome) : null;
  const disabled = pending || loadError;

  return (
    <form
      action={loadError ? undefined : formAction}
      onSubmit={loadError ? (event) => event.preventDefault() : undefined}
      className="grid gap-6 lg:grid-cols-2"
    >
      <section className="rounded-lg border border-zinc-800 px-6 py-6">
        <h2 className="text-sm font-medium text-zinc-200">Meta</h2>
        <div className="mt-6 flex flex-col gap-5">
          <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="baseDate">
            Data base
            <input
              id="baseDate"
              name="baseDate"
              type="date"
              required
              value={dateValue}
              disabled={pending}
              onChange={(event) => setBaseDate(event.target.value)}
              className="h-11 rounded-md border border-zinc-700 bg-zinc-950 px-3 text-base text-zinc-50 outline-none focus:border-zinc-50 disabled:opacity-60"
            />
          </label>
          <label
            className="flex flex-col gap-2 text-sm font-medium"
            htmlFor="monthlyIncome"
          >
            Renda mensal desejada
            <input
              id="monthlyIncome"
              name="monthlyIncome"
              type="text"
              inputMode="decimal"
              required
              value={monthlyIncome}
              disabled={pending}
              onChange={(event) => setMonthlyIncome(event.target.value)}
              className="h-11 rounded-md border border-zinc-700 bg-zinc-950 px-3 text-base text-zinc-50 outline-none focus:border-zinc-50 disabled:opacity-60"
            />
          </label>
        </div>
        <p className="mt-4 text-sm leading-6 text-zinc-500">
          Os valores padrão só são gravados quando você salva.
        </p>
        {loadError ? (
          <p role="alert" className="mt-4 text-sm text-red-400">
            Não foi possível carregar a configuração salva. Recarregue a página
            antes de salvar.
          </p>
        ) : null}
        {state.status === "error" ? (
          <p role="alert" className="mt-4 text-sm text-red-400">
            {state.message}
          </p>
        ) : null}
        {state.status === "saved" ? (
          <p role="status" className="mt-4 text-sm text-emerald-400">
            {state.message}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={disabled}
          className="mt-6 h-11 rounded-md bg-zinc-50 px-4 text-sm font-medium text-zinc-950 disabled:opacity-60"
        >
          {pending ? "Salvando…" : "Salvar"}
        </button>
      </section>

      <div className="flex flex-col gap-6">
        <section className="rounded-lg border border-zinc-800 px-6 py-6">
          <h2 className="text-sm font-medium text-zinc-200">
            Premissas de planejamento
          </h2>
          <dl className="mt-6 flex flex-col gap-4 text-sm">
            <Assumption
              label="Rentabilidade anual"
              value={percent.format(ANNUAL_RETURN_RATE)}
            />
            <Assumption
              label="Inflação anual"
              value={percent.format(ANNUAL_INFLATION_RATE)}
            />
            <Assumption
              label="Horizonte de planejamento"
              value={`${DEFAULT_HORIZON_YEARS} anos`}
            />
          </dl>
        </section>

        <section className="rounded-lg border border-zinc-800 px-6 py-6">
          <h2 className="text-sm font-medium text-zinc-200">Resumo</h2>
          {projection ? (
            <dl className="mt-6 flex flex-col gap-5 text-sm">
              <SummaryItem
                label="Patrimônio necessário na data base"
                value={currency.format(projection.capitalAtBase)}
              />
              <SummaryItem
                label="Renda mensal corrigida após 15 anos"
                value={currency.format(projection.adjustedIncome)}
              />
              <SummaryItem
                label="Patrimônio necessário após 15 anos"
                value={currency.format(projection.capitalAtHorizon)}
              />
            </dl>
          ) : (
            <p
              role={parsed && !parsed.ok ? "alert" : undefined}
              className={`mt-6 text-sm ${parsed && !parsed.ok ? "text-red-400" : "text-zinc-500"}`}
            >
              {parsed && !parsed.ok
                ? inputMessages[parsed.error]
                : "O resumo aparece quando a data e a renda são válidas."}
            </p>
          )}
        </section>
      </div>
    </form>
  );
}

function Assumption({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-zinc-400">{label}</dt>
      <dd className="font-medium text-zinc-100">{value}</dd>
    </div>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-2">
      <dt className="text-zinc-400">{label}</dt>
      <dd className="text-2xl font-semibold tracking-tight text-zinc-100">
        {value}
      </dd>
    </div>
  );
}

function useLocalToday() {
  return useSyncExternalStore(subscribeToNothing, localToday, () => "");
}

function subscribeToNothing() {
  return () => {};
}

function localToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function incomeInputValue(value: number) {
  return value.toFixed(2);
}

async function savePreview(
  _state: SaveGoalState,
  formData: FormData,
): Promise<SaveGoalState> {
  const parsed = validateGoalInput(
    String(formData.get("baseDate") ?? ""),
    String(formData.get("monthlyIncome") ?? ""),
  );
  if (!parsed.ok) {
    return { status: "error", message: inputMessages[parsed.error] };
  }

  savePreviewGoal(parsed.value);

  return {
    status: "saved",
    message: "Configuração atualizada neste preview. Nada foi salvo na conta.",
  };
}
