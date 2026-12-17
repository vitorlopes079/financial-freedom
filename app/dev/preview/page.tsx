import { DashboardPage } from "@/components/dashboard/dashboard-page";

export default function DevPreview() {
  return (
    <DashboardPage
      preview
      goal={null}
      snapshots={[]}
      settingsHref="/dev/preview/configuracoes"
      portfolioHref="/dev/preview/patrimonio"
    />
  );
}