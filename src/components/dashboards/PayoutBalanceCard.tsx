import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { RefreshCw, TrendingUp, Layers, CheckCircle2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/services/api";
import { ServiceLogo } from "@/components/ServiceLogo";

export interface ServiceVolumeItem {
  serviceKey: string;
  serviceLabel: string;
  volume: number;
  count: number;
  isEnabled: boolean;
  routePath?: string;
}

const DEFAULT_FALLBACK_SERVICES: ServiceVolumeItem[] = [
  { serviceKey: "payout", serviceLabel: "Payout", volume: 0, count: 0, isEnabled: true, routePath: "/dashboard/payout" },
  { serviceKey: "pg", serviceLabel: "PG", volume: 0, count: 0, isEnabled: true, routePath: "/dashboard/pg" },
  { serviceKey: "pos", serviceLabel: "POS", volume: 0, count: 0, isEnabled: true, routePath: "/dashboard/pos" },
  { serviceKey: "upi_qr", serviceLabel: "UPI QR", volume: 0, count: 0, isEnabled: true, routePath: "/dashboard/upi-qr" },
  { serviceKey: "aeps", serviceLabel: "AEPS", volume: 0, count: 0, isEnabled: true, routePath: "/dashboard/aeps" },
  { serviceKey: "bbps", serviceLabel: "BBPS QR", volume: 0, count: 0, isEnabled: true, routePath: "/dashboard/bbps" },
  { serviceKey: "bbps_ab", serviceLabel: "BBPS AB", volume: 0, count: 0, isEnabled: true, routePath: "/dashboard/bbps-ab" },
  { serviceKey: "recharge", serviceLabel: "Recharge", volume: 0, count: 0, isEnabled: true, routePath: "/dashboard/recharge" },
];

export default function PayoutBalanceCard({ className = "" }: { className?: string }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [services, setServices] = useState<ServiceVolumeItem[]>(DEFAULT_FALLBACK_SERVICES);
  const [totalVolume, setTotalVolume] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Load today's live service volumes from backend
  const loadServiceVolumes = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch("/stats/services-today").catch(() => null);
      if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
        setServices(res.data);
        setTotalVolume(Number(res.totalVolume || 0));
      } else {
        // Fallback: try fetching service list and admin overview stats
        const [servicesRes, statsRes] = await Promise.all([
          apiFetch("/service-config").catch(() => null),
          apiFetch("/stats/admin").catch(() => null),
        ]);

        if (Array.isArray(servicesRes) && servicesRes.length > 0) {
          const enabledOnly = servicesRes.filter((s: any) => s.isEnabled !== false);
          const mapped = enabledOnly.map((s: any) => ({
            serviceKey: s.serviceKey,
            serviceLabel: s.serviceLabel || s.serviceKey.toUpperCase(),
            volume: 0,
            count: 0,
            isEnabled: true,
            routePath: s.routePath || `/dashboard/${s.serviceKey}`,
          }));

          // Prioritize payout & pg
          mapped.sort((a: any, b: any) => {
            const priority = ["payout", "pg", "pos", "upi_qr", "qr", "aeps", "bbps", "recharge"];
            const aIdx = priority.indexOf(a.serviceKey.toLowerCase());
            const bIdx = priority.indexOf(b.serviceKey.toLowerCase());
            if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
            if (aIdx !== -1) return -1;
            if (bIdx !== -1) return 1;
            return a.serviceLabel.localeCompare(b.serviceLabel);
          });

          setServices(mapped);
        }

        if (statsRes && typeof statsRes.todaysVolume === "number") {
          setTotalVolume(statsRes.todaysVolume);
        }
      }
    } catch (err) {
      console.warn("Could not load live service volumes:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadServiceVolumes();
  }, []);

  // Trigger live refresh
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await loadServiceVolumes(true);
      toast({
        title: "Service Volumes Synced",
        description: "Today's live volume and collections updated.",
      });
    } catch (err: any) {
      toast({
        title: "Sync Error",
        description: err?.message || "Using cached volumes.",
      });
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  const calculatedTotal = totalVolume > 0 
    ? totalVolume 
    : services.reduce((sum, item) => sum + Number(item.volume || 0), 0);

  return (
    <div
      className={`rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-sm hover:shadow-md transition-all ${className}`}
    >
      {/* Card Header matching user screenshot */}
      <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-border/50">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
            <TrendingUp className="w-4 h-4" />
          </div>
          <span className="font-heading font-extrabold text-xs sm:text-sm tracking-wider uppercase text-foreground">
            TODAY'S SERVICE VOLUMES
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary border border-border/60"
            title="Refresh today's live volumes"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 transition-transform ${
                isRefreshing ? "animate-spin text-indigo-500" : ""
              }`}
            />
          </Button>
        </div>
      </div>

      {/* List of Enabled Services & That Day's Total Collection / Volume */}
      <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-0.5 scrollbar-thin">
        {services.map((item) => (
          <div
            key={item.serviceKey}
            onClick={() => item.routePath && navigate(item.routePath)}
            className="group cursor-pointer flex items-center justify-between p-3 sm:px-4 sm:py-3 rounded-xl border border-border/70 bg-secondary/25 hover:bg-secondary/50 hover:border-indigo-500/40 transition-all"
            title={`View ${item.serviceLabel} details`}
          >
            <div className="flex items-center gap-2.5">
              <ServiceLogo serviceKey={item.serviceKey} className="w-6 h-6" />
              <span className="text-xs sm:text-sm font-bold uppercase tracking-wide text-foreground group-hover:text-indigo-500 transition-colors">
                {item.serviceLabel || item.serviceKey}
              </span>
              {item.count > 0 && (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-medium text-muted-foreground border-border/80">
                  {item.count} txn{item.count > 1 ? "s" : ""}
                </Badge>
              )}
            </div>

            <div className="text-right flex items-center gap-2">
              <span className="font-heading font-bold text-sm sm:text-base tracking-tight text-foreground font-mono">
                ₹{Number(item.volume || 0).toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
            </div>
          </div>
        ))}

        {services.length === 0 && !loading && (
          <div className="text-center py-6 text-xs text-muted-foreground">
            No active services enabled.
          </div>
        )}
      </div>

      {/* Total Volume Today Summary Footer */}
      <div className="mt-3.5 pt-3 border-t border-border/60 flex items-center justify-between text-xs">
        <span className="text-muted-foreground font-medium">Total Today's Volume</span>
        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm sm:text-base">
          ₹{calculatedTotal.toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </span>
      </div>

      {/* Manage Services Trigger */}
      <div className="mt-3 text-center">
        <button
          type="button"
          onClick={() => navigate("/dashboard/service-management")}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-500 hover:text-indigo-400 hover:underline"
        >
          <Layers className="w-3 h-3" /> Manage Services & Visibility
        </button>
      </div>
    </div>
  );
}

// Export alias for backward compatibility
export { PayoutBalanceCard as TodayServiceVolumeCard };
