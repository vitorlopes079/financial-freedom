import { DashboardPage } from "@/components/dashboard/dashboard-page";
import { getFinancialGoal } from "@/lib/goals";
import { listWealthSnapshots } from "@/lib/wealth-snapshots";

export const instant = false;

export default async function Home() {
  const [goalResult, snapshotResult] = await Promise.all([
    getFinancialGoal(),
    listWealthSnapshots(),
  ]);

  return (
    <DashboardPage
      goal={goalResult.ok ? goalResult.goal : null}
      snapshots={snapshotResult.ok ? snapshotResult.snapshots : []}
      loadError={!goalResult.ok || !snapshotResult.ok}
    />
  );
}
