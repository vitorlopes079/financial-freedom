import { PortfolioPage } from "@/components/portfolio/portfolio-page";
import { listWealthSnapshots } from "@/lib/wealth-snapshots";

export const instant = false;

export default async function Patrimonio() {
  const loaded = await listWealthSnapshots();

  return (
    <PortfolioPage
      snapshots={loaded.ok ? loaded.snapshots : []}
      loadError={!loaded.ok}
    />
  );
}
