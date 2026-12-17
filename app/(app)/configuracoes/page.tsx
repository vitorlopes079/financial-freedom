import { SettingsPage } from "@/components/settings/settings-page";
import { getFinancialGoal } from "@/lib/goals";

export const instant = false;

export default async function Settings() {
  const loaded = await getFinancialGoal();

  return (
    <SettingsPage
      initialGoal={loaded.ok ? loaded.goal : null}
      loadError={!loaded.ok}
    />
  );
}
