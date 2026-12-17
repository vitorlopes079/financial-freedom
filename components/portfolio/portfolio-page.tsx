import { PageHeader } from "@/components/layout/page-header";
import { PortfolioPanel } from "@/components/portfolio/portfolio-panel";
import type { Snapshot } from "@/lib/finance/snapshots";

export function PortfolioPage({
  snapshots = [],
  preview = false,
  loadError = false,
}: {
  snapshots?: Snapshot[];
  preview?: boolean;
  loadError?: boolean;
}) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10">
      <PageHeader
        title="Patrimônio"
        description="Registre o valor total da carteira em cada data."
      />
      <PortfolioPanel
        initialSnapshots={snapshots}
        preview={preview}
        loadError={loadError}
      />
    </div>
  );
}
