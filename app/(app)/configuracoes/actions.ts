"use server";

import { revalidatePath } from "next/cache";
import { getAuthenticatedUser } from "@/lib/auth";
import { validateGoalInput } from "@/lib/finance/goal";
import { saveFinancialGoal } from "@/lib/goals";

export type SaveGoalState = {
  status: "idle" | "saved" | "error";
  message?: string;
};

const messages = {
  invalid_date: "Informe uma data base válida.",
  invalid_income:
    "Informe uma renda mensal maior que zero, com até duas casas decimais.",
  unauthorized: "Sua sessão expirou. Entre novamente.",
  save_failed: "Não foi possível salvar a configuração.",
} as const;

export async function saveGoalAction(
  _state: SaveGoalState,
  formData: FormData,
): Promise<SaveGoalState> {
  const parsed = validateGoalInput(
    String(formData.get("baseDate") ?? ""),
    String(formData.get("monthlyIncome") ?? ""),
  );

  if (!parsed.ok) {
    return { status: "error", message: messages[parsed.error] };
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return { status: "error", message: messages.unauthorized };
  }

  const saved = await saveFinancialGoal(parsed.value);
  if (!saved.ok) {
    return { status: "error", message: messages.save_failed };
  }

  revalidatePath("/configuracoes");
  revalidatePath("/");
  return { status: "saved", message: "Configuração salva." };
}
