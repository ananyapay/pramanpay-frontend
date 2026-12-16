import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Package, QrCode, Smartphone, Volume2, ArrowRight, ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/services/api";
import { isInventoryOnlyStaffAdmin } from "@/components/ProtectedRoute";
import AdminOverview from "@/components/dashboards/AdminOverview";
import SuperDistributorOverview from "@/components/dashboards/SuperDistributorOverview";
import MasterDistributorOverview from "@/components/dashboards/MasterDistributorOverview";
import DistributorOverview from "@/components/dashboards/DistributorOverview";
import RetailerOverview from "@/components/dashboards/RetailerOverview";

interface InventorySectionCard {
  key: "qr" | "pos" | "soundbox";
  title: string;
  description: string;
  href: string;
  enabled: boolean;
  icon: typeof Package;
  badgeClass: string;
}

function InventoryStaffOverview({ name }: { name: string }) {
  const { permissions } = useAuth();
  const [soundboxServiceEnabled, setSoundboxServiceEnabled] = useState(false);

  useEffect(() => {
    apiFetch("/service-config")
      .then((res) => {
        if (Array.isArray(res)) {
          const sb = res.find((s: any) => {
            const key = String(s.serviceKey || s.service_key || "").toLowerCase();
            return key === "sound_box" || key === "soundbox";
          });
          setSoundboxServiceEnabled(Boolean(sb && (sb.isEnabled === true || sb.is_enabled === true)));
        }
      })
      .catch(() => setSoundboxServiceEnabled(false));
  }, []);

  const sections: InventorySectionCard[] = [
    {
      key: "qr",
      title: "UPI QR Inventory",
      description: "Upload, assign, unassign and track static UPI QR stands & VPA codes.",
      href: "/dashboard/inventory?tab=qr-inventory",
      enabled: Boolean(permissions?.can_manage_qr_inventory),
      icon: QrCode,
      badgeClass: "bg-primary/10 text-primary",
    },
    {
      key: "pos",
      title: "POS Inventory",
      description: "Manage POS terminal stock, serial numbers, TID/MID & merchant allocations.",
      href: "/dashboard/inventory?tab=pos-inventory",
      enabled: Boolean(permissions?.can_manage_pos_inventory),
      icon: Smartphone,
      badgeClass: "bg-emerald-500/10 text-emerald-500",
    },
    {
      key: "soundbox",
      title: "SoundBox Devices",
      description: "Manage SoundBox device inventory & terminal deployments.",
      href: "/dashboard/inventory?tab=soundbox-inventory",
      enabled: soundboxServiceEnabled && Boolean(permissions?.can_manage_soundbox_inventory),
      icon: Volume2,
      badgeClass: "bg-amber-500/10 text-amber-500",
    },
  ];

  const allowedSections = sections.filter((s) => s.enabled);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Welcome, {name}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Inventory Management Workspace — access only to assigned inventory sections.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold w-fit">
          <ShieldCheck className="w-4 h-4" />
          <span>Inventory Access Active</span>
        </div>
      </div>

      {allowedSections.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <Package className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <h2 className="text-base font-semibold text-foreground">No Inventory Sub-Sections Assigned</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Contact your Master Admin to enable QR Inventory, POS Inventory, or SoundBox Inventory access.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {allowedSections.map((section) => {
            const Icon = section.icon;
            return (
              <Link
                key={section.key}
                to={section.href}
                className="group rounded-xl border border-border bg-card p-5 hover:border-primary/50 hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${section.badgeClass}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-foreground group-hover:text-primary transition-colors">
                      {section.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {section.description}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-border/60 text-xs font-semibold text-primary">
                  <span>Open {section.title}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function DashboardOverview() {
  const { role, profile, isMasterAdmin, permissions } = useAuth();
  const name = profile?.full_name || "User";

  switch (role) {
    case "admin":
      if (isInventoryOnlyStaffAdmin(role, isMasterAdmin, permissions)) {
        return <InventoryStaffOverview name={name} />;
      }
      return <AdminOverview name={name} />;
    case "super_distributor":
      return <SuperDistributorOverview name={name} />;
    case "master_distributor":
      return <MasterDistributorOverview name={name} />;
    case "distributor":
      return <DistributorOverview name={name} />;
    case "retailer":
      return <RetailerOverview name={name} />;
    default:
      return (
        <div className="flex items-center justify-center py-20">
          <p className="text-muted-foreground">Loading dashboard...</p>
        </div>
      );
  }
}
