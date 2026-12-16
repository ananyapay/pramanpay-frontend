import { PosIntegrationPanel } from "@/components/pos/PosIntegrationPanel";
import usePageTitle from "@/hooks/usePageTitle";

export default function DashboardPOS() {
  usePageTitle("POS Portal");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-heading text-foreground tracking-tight">POS Portal</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Live POS terminal transactions, gateway sync, and callback webhook configuration.
        </p>
      </div>

      <PosIntegrationPanel />
    </div>
  );
}
