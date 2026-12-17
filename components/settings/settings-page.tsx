import { GoalForm } from "@/components/settings/goal-form";
import { PageHeader } from "@/components/layout/page-header";
import type { GoalInput } from "@/lib/finance/goal";

export function SettingsPage({
  initialGoal = null,
  preview = false,
  loadError = false,
}: {
  initialGoal?: GoalInput | null;
  preview?: boolean;
  loadError?: boolean;
}) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10">
      <PageHeader
        title="Configurações"
        description="Defina a data base e a renda mensal desejada."
      />
      <GoalForm
        initialGoal={initialGoal}
        preview={preview}
        loadError={loadError}
      />
    </div>
  );
}
