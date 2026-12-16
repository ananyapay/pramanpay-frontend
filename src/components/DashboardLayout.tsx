import { Outlet, useLocation } from "react-router-dom";
import DashboardSidebar from "@/components/DashboardSidebar";
import ErrorBoundary from "@/components/ErrorBoundary";
import { Bell, User, LogOut, Menu, Zap, Clock, AlertTriangle } from "lucide-react";
import { apiFetch } from "@/services/api";
import { Button } from "@/components/ui/button";
import NotificationBell from "@/components/NotificationBell";
import AnnouncementBannerModal from "@/components/AnnouncementBannerModal";
import KycBonusModal from "@/components/KycBonusModal";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/contexts/AuthContext";
import { useState, useEffect } from "react";
import usePageTitle from "@/hooks/usePageTitle";
const ROLE_LABELS: Record<string, string> = {
  admin: "Super Admin",
  super_distributor: "Super Distributor",
  master_distributor: "Master Distributor",
  distributor: "Distributor",
  retailer: "Retailer",
};

export default function DashboardLayout() {
  const { profile, role, signOut, settlementType, isT0Enabled } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingPosRent, setPendingPosRent] = useState<{
    pending: boolean;
    monthKey: string;
    posCount: number;
    perPosRent: number;
    totalRent: number;
  } | null>(null);
  const location = useLocation();

  useEffect(() => {
    apiFetch("/auth/me")
      .then((res) => {
        if (res?.pendingPosRent?.pending) {
          setPendingPosRent(res.pendingPosRent);
        } else {
          setPendingPosRent(null);
        }
      })
      .catch(() => {});
  }, [location.pathname]);

  const isT1User = settlementType?.toUpperCase() === "T1" || isT0Enabled === false;

  const dashTitle = (() => {
    // /dashboard/<module>
    const parts = location.pathname.split("/").filter(Boolean);
    const moduleKey = parts[1] || "";
    if (!moduleKey) return "Dashboard";
    const pretty = moduleKey.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
    return `Dashboard - ${pretty}`;
  })();

  usePageTitle(`PramanPay | ${dashTitle}`);

  const impersonatedAs = sessionStorage.getItem("impersonated_as");

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar — hidden on mobile */}
      <div className="hidden lg:block">
        <DashboardSidebar />
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 lg:h-16 border-b border-border flex items-center justify-between px-3 sm:px-6 shrink-0 bg-white dark:bg-card text-foreground">
          {/* Left: hamburger + search */}
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {/* Mobile hamburger */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden shrink-0 text-foreground">
                  <Menu className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-[270px]">
                <DashboardSidebar onNavigate={() => setMobileOpen(false)} />
              </SheetContent>
            </Sheet>

            <div className="lg:hidden flex items-center gap-1.5 sm:gap-2 min-w-0">
              <img src="/pramanpay-logo.png" alt="PramanPay" className="h-6 w-6 sm:h-7 sm:w-7 object-contain rounded-md shrink-0" />
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-foreground truncate">PramanPay</span>
            </div>

            {impersonatedAs && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] bg-amber-400 text-black px-2 py-0.5 rounded font-black border border-black/30 shadow-sm">
                Impersonating: {impersonatedAs}
              </span>
            )}
          </div>

          {/* Right: Mode Badge (View Only) + bell + profile + logout */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Live Settlement Mode Indicator Badge */}
            <div
              className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-bold border transition-colors cursor-default select-none shadow-xs whitespace-nowrap ${
                isT1User
                  ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                  : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
              }`}
              title={`Settlement Mode: ${isT1User ? "T+1 Working Mode" : "T+0 Instant Mode"} (Configured by Admin)`}
            >
              {isT1User ? (
                <>
                  <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="tracking-wide">T1 Mode</span>
                </>
              ) : (
                <>
                  <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="tracking-wide">T0 Mode</span>
                </>
              )}
            </div>

            <NotificationBell />
            <div className="flex items-center gap-2 pl-1.5 sm:pl-3 border-l border-border">
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <User className="w-4 h-4 text-primary" />
              </div>
              <div className="hidden md:block">
                <div className="text-sm font-semibold text-foreground truncate max-w-[120px]">{profile?.full_name || "User"}</div>
                <div className="text-xs font-medium text-muted-foreground">{role ? ROLE_LABELS[role] : "Loading..."}</div>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={signOut} title="Sign out" className="text-muted-foreground hover:bg-muted hover:text-foreground">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-4 lg:p-6 overflow-auto">
          {pendingPosRent?.pending && (
            <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 flex items-start sm:items-center gap-3 text-rose-700 dark:text-rose-300 shadow-xs">
              <AlertTriangle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5 sm:mt-0" />
              <div className="text-xs sm:text-sm font-medium leading-relaxed">
                <strong className="font-bold">POS Monthly Rent Pending ({pendingPosRent.monthKey}):</strong>{" "}
                ₹{pendingPosRent.totalRent.toLocaleString("en-IN", { minimumFractionDigits: 2 })} for{" "}
                {pendingPosRent.posCount} POS machine(s) is due. Please add funds to your Main Wallet — it will be auto-debited as soon as balance is available.
              </div>
            </div>
          )}
          <AnnouncementBannerModal />
          <KycBonusModal />
          <ErrorBoundary fallbackTitle="This page encountered a temporary issue">
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
