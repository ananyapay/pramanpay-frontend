import { cn } from "@/lib/utils";
import { ServiceLogo } from "@/components/ServiceLogo";
import type { PgGatewayKey } from "@/services/rateApi";

interface PgGatewayToggleProps {
  value: PgGatewayKey;
  onChange: (gw: PgGatewayKey) => void;
  compact?: boolean;
}

/**
 * Shared gateway switcher between CO PG1 and CS PG2
 * so both Payment Gateway endpoints can have independent rates displayed in one UI.
 */
export function PgGatewayToggle({ value, onChange, compact = false }: PgGatewayToggleProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-xl border border-border bg-muted/40 p-1 gap-1",
        compact && "rounded-lg p-0.5"
      )}
    >
      <button
        type="button"
        onClick={() => onChange("pg1")}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
          compact && "px-2.5 py-1 text-[11px]",
          value === "pg1"
            ? "bg-primary text-primary-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground hover:bg-background/70"
        )}
      >
        <ServiceLogo serviceKey="co_pg1" className="w-4 h-4" />
        <span>CO PG1</span>
      </button>
      <button
        type="button"
        onClick={() => onChange("pg2")}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
          compact && "px-2.5 py-1 text-[11px]",
          value === "pg2"
            ? "bg-emerald-600 text-white shadow-xs"
            : "text-muted-foreground hover:text-foreground hover:bg-background/70"
        )}
      >
        <ServiceLogo serviceKey="cs_pg2" className="w-4 h-4" />
        <span>CS PG2</span>
      </button>
    </div>
  );
}
