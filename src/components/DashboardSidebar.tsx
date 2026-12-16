import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Users, Wallet, ArrowLeftRight, Settings,
  Shield, Zap, ChevronLeft, Fingerprint, Send, Receipt, CreditCard, BarChart3,
  FileText, Smartphone, Banknote, Building2, CreditCard as CreditCardIcon,
  Plane, Package, ShieldCheck, Landmark, Radio, Box, QrCode, FileSpreadsheet,
  Settings2, ChevronDown, UserCog, User, KeyRound, Lock, Award, SlidersHorizontal,
  MessageCircle, Activity, Gauge, Clock, RefreshCw,
} from "lucide-react";
import { useState, useEffect } from "react";
import { apiFetch } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { isInventoryOnlyStaffAdmin } from "@/components/ProtectedRoute";
import { sortServicesByPreferredOrder } from "@/lib/serviceOrder";
import { ServiceLogo } from "@/components/ServiceLogo";
import { getRateSettingPathForService } from "@/services/rateApi";

type AppRole = "admin" | "super_distributor" | "master_distributor" | "distributor" | "retailer";

interface NavItem {
  label: string;
  icon: typeof LayoutDashboard;
  path: string;
  minRole?: AppRole;
  allowedRoles?: AppRole[];
  section?: string;
  serviceKey?: string;
  permissionKey?: string;
  masterOnly?: boolean;
}

const ROLE_LEVEL: Record<AppRole, number> = {
  admin: 1, super_distributor: 2, master_distributor: 3, distributor: 4, retailer: 5,
};

const ICON_MAP: Record<string, typeof LayoutDashboard> = {
  aeps: Fingerprint, bbps: Receipt, bbps_ab: Receipt, dmt: Send, recharge: Smartphone,
  loan: Banknote, credit_card: CreditCard, cc_bill_pay: CreditCardIcon,
  payout: ArrowLeftRight, payout_qr: ArrowLeftRight, matm: Radio, bank_account: Building2, pan: FileText,
  ppi_wallet: Wallet, travel_booking: Plane, travel_package: Package,
  insurance: ShieldCheck, pg: Shield, co_pg1: CreditCard, cs_pg2: QrCode, pos: Landmark, sound_box: Box,
  qr: QrCode, upi_qr: QrCode,
};

const staticItems: NavItem[] = [
  { label: "Overview", icon: LayoutDashboard, path: "/dashboard", section: "Main" },
  { label: "Users", icon: Users, path: "/dashboard/users", minRole: "distributor", section: "Main", permissionKey: "can_manage_users" },
  { label: "Wallet & Funds", icon: Wallet, path: "/dashboard/wallet", section: "Main" },
  { label: "Fund Requests", icon: Banknote, path: "/dashboard/fund-requests", section: "Main" },
  { label: "Transactions", icon: ArrowLeftRight, path: "/dashboard/transactions", section: "Main" },
  { label: "My Inventory", icon: Package, path: "/dashboard/my-inventory", allowedRoles: ["retailer"], section: "Main" },
];

const managementItems: NavItem[] = [
  { label: "Staff Mgmt", icon: UserCog, path: "/dashboard/staff-management", allowedRoles: ["admin"], section: "Management", masterOnly: true },
  { label: "Rate Setting", icon: SlidersHorizontal, path: "/dashboard/rate-setting", minRole: "distributor", section: "Management" },
  { label: "Set Limits", icon: Gauge, path: "/dashboard/set-limit", minRole: "distributor", section: "Management" },
  { label: "Reconciliation", icon: RefreshCw, path: "/dashboard/reconciliation", allowedRoles: ["admin"], section: "Management" },
  { label: "Inventory", icon: Package, path: "/dashboard/inventory", allowedRoles: ["admin"], section: "Management", permissionKey: "can_manage_inventory" },
  { label: "KYC Approvals", icon: FileText, path: "/dashboard/kyc", allowedRoles: ["admin"], section: "Management" },
  { label: "Service Mgmt", icon: Settings2, path: "/dashboard/service-management", allowedRoles: ["admin"], section: "Management", permissionKey: "can_manage_services" },
  { label: "Security", icon: Shield, path: "/dashboard/security", allowedRoles: ["admin"], section: "Management", permissionKey: "can_manage_security" },
  { label: "System Logs", icon: Activity, path: "/dashboard/system-logs", allowedRoles: ["admin"], section: "Management" },
  { label: "Settings", icon: Settings, path: "/dashboard/settings", allowedRoles: ["admin"], section: "Management", permissionKey: "can_manage_settings" },
];

const userSettingsItems: NavItem[] = [
  { label: "KYC Verification", icon: FileText, path: "/dashboard/kyc", section: "Setting", allowedRoles: ["super_distributor", "master_distributor", "distributor", "retailer"] },
  { label: "Charges", icon: BarChart3, path: "/dashboard/commission-plan", section: "Setting", allowedRoles: ["super_distributor", "master_distributor", "distributor", "retailer"] },
  { label: "Profile", icon: User, path: "/dashboard/profile", section: "Setting", allowedRoles: ["super_distributor", "master_distributor", "distributor", "retailer"] },
  { label: "TPIN", icon: KeyRound, path: "/dashboard/tpin", section: "Setting", allowedRoles: ["super_distributor", "master_distributor", "distributor", "retailer"] },
  { label: "Change Password", icon: Lock, path: "/dashboard/change-password", section: "Setting", allowedRoles: ["super_distributor", "master_distributor", "distributor", "retailer"] },
];

interface ServiceSubItem {
  label: string;
  path: string;
  icon: typeof LayoutDashboard;
  logoKey?: string;
}

function getServiceSubItems(
  serviceKey: string,
  serviceLabel: string,
  baseRoute: string,
  role: string | null,
  pgAccess?: { hasCoPg1: boolean; hasCsPg2: boolean },
  canQrInventory = true,
  canManageRates = false
): ServiceSubItem[] {
  const Icon = ICON_MAP[serviceKey] || Zap;
  const isAdmin = role === "admin";
  let items: ServiceSubItem[] = [];

  if (serviceKey === "pos") {
    items = [
      ...(!isAdmin ? [{ label: "POS Portal", path: baseRoute, icon: Package, logoKey: "pos" }] : []),
      ...(canManageRates ? [{ label: "Set Rate", path: getRateSettingPathForService("pos"), icon: SlidersHorizontal }] : []),
      { label: "POS Report", path: "/dashboard/reports?type=service_pos", icon: BarChart3 },
      { label: "POS Ledger", path: "/dashboard/reports?type=ledger_pos", icon: FileSpreadsheet },
      { label: "POS Settlement", path: "/dashboard/settlements", icon: Landmark },
    ];
  } else if (serviceKey === "aeps") {
    items = [
      ...(!isAdmin ? [
        { label: "AEPS Terminal", path: baseRoute, icon: Icon, logoKey: "aeps" },
        { label: "AEPS Cash Withdrawal", path: `${baseRoute}?action=withdrawal`, icon: Banknote },
      ] : []),
      ...(canManageRates ? [{ label: "Set Rate", path: getRateSettingPathForService("aeps"), icon: SlidersHorizontal }] : []),
      { label: "AEPS Report", path: "/dashboard/reports?type=service_aeps", icon: BarChart3 },
      { label: "AEPS Ledger", path: "/dashboard/reports?type=ledger_aeps", icon: FileSpreadsheet },
    ];
  } else if (serviceKey === "bbps") {
    items = [
      ...(!isAdmin ? [{ label: "BBPS QR Pay", path: baseRoute, icon: Icon, logoKey: "bbps" }] : []),
      ...(canManageRates ? [{ label: "BBPS QR Rate Setting", path: getRateSettingPathForService("bbps"), icon: SlidersHorizontal }] : []),
      { label: "BBPS QR Report", path: "/dashboard/reports?type=service_bbps", icon: BarChart3 },
      { label: "BBPS QR Ledger", path: "/dashboard/reports?type=ledger_bbps", icon: FileSpreadsheet },
    ];
  } else if (serviceKey === "bbps_ab") {
    items = [
      ...(!isAdmin ? [{ label: "BBPS AB Pay", path: baseRoute, icon: Icon, logoKey: "bbps_ab" }] : []),
      ...(canManageRates ? [{ label: "BBPS AB Rate Setting", path: getRateSettingPathForService("bbps_ab"), icon: SlidersHorizontal }] : []),
      { label: "BBPS AB Report", path: "/dashboard/reports?type=service_bbps_ab", icon: BarChart3 },
      { label: "BBPS AB Ledger", path: "/dashboard/reports?type=ledger_bbps_ab", icon: FileSpreadsheet },
    ];
  } else if (serviceKey === "payout") {
    items = [
      ...(!isAdmin ? [{ label: "Payout AB Portal", path: baseRoute, icon: Icon, logoKey: "payout" }] : []),
      ...(canManageRates ? [{ label: "Payout AB Rate Setting", path: getRateSettingPathForService("payout"), icon: SlidersHorizontal }] : []),
      { label: "Payout AB Report", path: "/dashboard/reports?type=service_payout", icon: BarChart3 },
      { label: "Payout AB Ledger", path: "/dashboard/reports?type=ledger_payout", icon: FileSpreadsheet },
    ];
  } else if (serviceKey === "payout_qr") {
    items = [
      ...(!isAdmin ? [{ label: "Payout QR Portal", path: "/dashboard/payout-qr", icon: Icon, logoKey: "payout_qr" }] : []),
      ...(canManageRates ? [{ label: "Payout QR Rate Setting", path: getRateSettingPathForService("payout_qr"), icon: SlidersHorizontal }] : []),
      { label: "Payout QR Report", path: "/dashboard/reports?type=service_payout_qr", icon: BarChart3 },
      { label: "Payout QR Ledger", path: "/dashboard/reports?type=ledger_payout_qr", icon: FileSpreadsheet },
    ];
  } else if (serviceKey === "pg") {
    items = [
      ...(!isAdmin ? [{ label: "PG Portal", path: baseRoute, icon: Icon, logoKey: "pg" }] : []),
      ...(pgAccess?.hasCoPg1
        ? [
            ...(!isAdmin ? [{ label: "CO PG1", path: `${baseRoute}?gateway=pg1`, icon: CreditCard, logoKey: "co_pg1" }] : []),
            ...(canManageRates ? [{ label: "CO PG1 Rate Setting", path: getRateSettingPathForService("co_pg1", "pg1"), icon: SlidersHorizontal }] : []),
          ]
        : []),
      ...(pgAccess?.hasCsPg2
        ? [
            ...(!isAdmin ? [{ label: "CS PG2", path: `${baseRoute}?gateway=pg2`, icon: QrCode, logoKey: "cs_pg2" }] : []),
            ...(canManageRates ? [{ label: "CS PG2 Rate Setting", path: getRateSettingPathForService("cs_pg2", "pg2"), icon: SlidersHorizontal }] : []),
          ]
        : []),
      ...(!pgAccess?.hasCoPg1 && !pgAccess?.hasCsPg2 && canManageRates
        ? [{ label: "PG Rate Setting", path: getRateSettingPathForService("pg"), icon: SlidersHorizontal }]
        : []),
      { label: "PG Report", path: `/dashboard/reports?type=service_${serviceKey}`, icon: BarChart3 },
      { label: "PG Ledger", path: `/dashboard/reports?type=ledger_${serviceKey}`, icon: FileSpreadsheet },
      { label: "PG Settlement", path: "/dashboard/pg-settlement", icon: Landmark },
    ];
  } else if (serviceKey === "recharge") {
    items = [
      ...(!isAdmin ? [{ label: "Recharge Portal", path: baseRoute, icon: Icon, logoKey: "recharge" }] : []),
      ...(canManageRates ? [{ label: "Set Rate", path: getRateSettingPathForService("recharge"), icon: SlidersHorizontal }] : []),
      { label: "Recharge Report", path: "/dashboard/reports?type=service_recharge", icon: BarChart3 },
      { label: "Recharge Ledger", path: "/dashboard/reports?type=ledger_recharge", icon: FileSpreadsheet },
    ];
  } else if (serviceKey === "qr" || serviceKey === "upi_qr") {
    items = [
      ...(!isAdmin ? [{ label: "QR Portal", path: baseRoute, icon: Icon, logoKey: "upi_qr" }] : []),
      ...(role === "admin" && canQrInventory ? [{ label: "QR Inventory", path: "/dashboard/inventory?tab=qr-inventory", icon: Package }] : []),
      ...(canManageRates ? [{ label: "UPI QR Rate Setting", path: getRateSettingPathForService("upi_qr"), icon: SlidersHorizontal }] : []),
      { label: "QR Report", path: `/dashboard/reports?type=service_${serviceKey}`, icon: BarChart3 },
      { label: "QR Ledger", path: `/dashboard/reports?type=ledger_${serviceKey}`, icon: FileSpreadsheet },
    ];
  } else {
    items = [
      ...(!isAdmin ? [{ label: serviceLabel, path: baseRoute, icon: Icon, logoKey: serviceKey }] : []),
      ...(canManageRates ? [{ label: `${serviceLabel} Rate Setting`, path: getRateSettingPathForService(serviceKey), icon: SlidersHorizontal }] : []),
      { label: `${serviceLabel} Report`, path: `/dashboard/reports?type=service_${serviceKey}`, icon: BarChart3 },
      { label: `${serviceLabel} Ledger`, path: `/dashboard/reports?type=ledger_${serviceKey}`, icon: FileSpreadsheet },
    ];
  }

  return items;
}

interface Props {
  onNavigate?: () => void;
}

export default function DashboardSidebar({ onNavigate }: Props) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const { user, role, isMasterAdmin, permissions, walletBalance, adminHoldBalance, t1HoldBalance } = useAuth();

  const [serviceItems, setServiceItems] = useState<NavItem[]>([]);
  const [pgAccess, setPgAccess] = useState<{ hasCoPg1: boolean; hasCsPg2: boolean }>({ hasCoPg1: false, hasCsPg2: false });
  const [openServiceSections, setOpenServiceSections] = useState<Record<string, boolean>>({});
  const [reportsOpen, setReportsOpen] = useState(false);
  const [userSettingsOpen, setUserSettingsOpen] = useState(false);

  const isAdmin = role === "admin";
  const isDistributorHierarchy = role === "super_distributor" || role === "master_distributor" || role === "distributor";
  const isInventoryOnlyStaff = isInventoryOnlyStaffAdmin(role, isMasterAdmin, permissions);
  const canQrInventory = isMasterAdmin || Boolean(permissions?.can_manage_inventory && permissions?.can_manage_qr_inventory);
  const canManageRates = isAdmin && !isInventoryOnlyStaff;
  const canViewReports = isAdmin ? (isMasterAdmin || (permissions as any).can_view_reports) : true;

  useEffect(() => {
    const fetchServices = async () => {
      if (!user) return;
      // Super Distributor, Master Distributor, Distributor, and Inventory-only staff should never see services
      if (isDistributorHierarchy || isInventoryOnlyStaff) {
        setServiceItems([]);
        return;
      }
      try {
        const services = await apiFetch("/users/services");
        if (services) {
          const hasLegacyPg = services.some((s: any) => s.serviceKey === "pg");
          const hasCoPg1 = hasLegacyPg || services.some((s: any) => s.serviceKey === "co_pg1");
          const hasCsPg2 = hasLegacyPg || services.some((s: any) => s.serviceKey === "cs_pg2");
          setPgAccess({ hasCoPg1, hasCsPg2 });

          const visibleServices = services.filter(
            (s: any) =>
              s.serviceKey !== "penny_drop" &&
              s.serviceKey !== "pennydrop" &&
              s.serviceKey !== "pg" &&
              s.serviceKey !== "co_pg1" &&
              s.serviceKey !== "cs_pg2"
          );
          const items: NavItem[] = visibleServices.map((s: any) => ({
            label: s.serviceLabel,
            icon: ICON_MAP[s.serviceKey] || Zap,
            path: s.routePath,
            serviceKey: s.serviceKey,
            section: "Services",
          }));

          if (hasCoPg1 || hasCsPg2) {
            items.push({
              label: "PG",
              icon: ICON_MAP.pg || Shield,
              path: "/dashboard/pg",
              serviceKey: "pg",
              section: "Services",
            });
          }

          setServiceItems(sortServicesByPreferredOrder(items));
        }
      } catch (err) {
        console.error("Error fetching services for sidebar:", err);
      }
    };

    fetchServices();
    window.addEventListener("PramanPay_services_updated", fetchServices);
    return () => {
      window.removeEventListener("PramanPay_services_updated", fetchServices);
    };
  }, [user, role, isDistributorHierarchy, isInventoryOnlyStaff]);

  const toggleServiceSection = (key: string) => {
    setOpenServiceSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const nonServiceItems = [...staticItems, ...managementItems, ...userSettingsItems].filter((item) => {
    if (!role) return false;
    if (isInventoryOnlyStaff) {
      return item.path === "/dashboard" || item.path === "/dashboard/inventory";
    }
    if (item.masterOnly && !isMasterAdmin) return false;
    if (item.allowedRoles && !item.allowedRoles.includes(role)) return false;
    if (item.minRole && ROLE_LEVEL[role] > ROLE_LEVEL[item.minRole]) return false;
    if (isAdmin && !isMasterAdmin && item.permissionKey) {
      if (!(permissions as any)[item.permissionKey]) return false;
    }
    return true;
  });

  const sections: { name: string; items: NavItem[] }[] = [];
  let lastSection = "";
  for (const item of nonServiceItems) {
    if (item.section !== lastSection) {
      sections.push({ name: item.section || "", items: [] });
      lastSection = item.section || "";
    }
    sections[sections.length - 1].items.push(item);
  }

  const renderNavLink = (item: NavItem) => {
    const isActive = location.pathname === item.path;
    return (
      <Link key={item.path} to={item.path} onClick={onNavigate}
        className={cn(
          "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all",
          isActive ? "bg-sidebar-accent text-sidebar-primary" : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
        )}
        title={collapsed ? item.label : undefined}
      >
        <item.icon className="w-4.5 h-4.5 shrink-0" />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  return (
    <aside className={cn("h-screen sticky top-0 flex flex-col border-r border-sidebar-border bg-sidebar transition-all duration-300", collapsed ? "w-[68px]" : "w-[250px]")}>
      <div className="flex items-center gap-2.5 px-4 h-16 border-b border-sidebar-border shrink-0">
        <img
          src="/pramanpay-logo.png"
          alt="PramanPay"
          className={cn("h-8 w-8 object-contain rounded-lg shrink-0", collapsed && "mx-auto")}
        />
        {!collapsed && (
          <div className="flex flex-col leading-none min-w-0">
            <span className="font-extrabold text-base tracking-tight text-foreground truncate">
              PramanPay
            </span>
            <span className="text-[9px] font-semibold text-primary uppercase tracking-widest mt-0.5">
              Digital Payments
            </span>
          </div>
        )}
      </div>

      {/* Live Wallet & Admin Hold Status Card in Sidebar */}
      {!collapsed ? (
        <div className="mx-3 mt-3 mb-1 p-2.5 rounded-xl bg-gradient-to-br from-sidebar-accent/70 to-sidebar-accent/30 border border-sidebar-border shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground mb-1">
            <span className="flex items-center gap-1.5 font-bold text-foreground">
              <Wallet className="w-3.5 h-3.5 text-primary" />
              Main Wallet
            </span>
            <Link
              to="/dashboard/wallet"
              onClick={onNavigate}
              className="text-[10px] text-primary hover:underline font-semibold"
            >
              View
            </Link>
          </div>
          <div className="text-base font-bold font-mono text-foreground tracking-tight">
            ₹{Number(walletBalance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>

          {Number(adminHoldBalance || 0) > 0 && (
            <div className="mt-2 pt-1.5 border-t border-rose-500/25 flex items-center justify-between text-[10.5px] text-rose-600 dark:text-rose-400 font-medium">
              <span className="flex items-center gap-1 font-semibold" title="Amount locked by Admin. Cannot be spent.">
                <Lock className="w-3 h-3 text-rose-500" />
                Admin Hold:
              </span>
              <span className="font-mono font-bold">
                ₹{Number(adminHoldBalance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}

          {!isAdmin && Number(t1HoldBalance || 0) > 0 && (
            <div className="mt-1 pt-1 border-t border-amber-500/20 flex items-center justify-between text-[10.5px] text-amber-600 dark:text-amber-400 font-medium">
              <span className="flex items-center gap-1 font-semibold" title="Settles next day (T+1)">
                <Clock className="w-3 h-3 text-amber-500" />
                T+1 Hold:
              </span>
              <span className="font-mono font-bold">
                ₹{Number(t1HoldBalance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div
          className="my-2 flex justify-center"
          title={`Main Wallet: ₹${Number(walletBalance || 0).toLocaleString("en-IN")} ${
            Number(adminHoldBalance || 0) > 0
              ? `| Admin Hold: ₹${Number(adminHoldBalance || 0).toLocaleString("en-IN")}`
              : ""
          }`}
        >
          <Link
            to="/dashboard/wallet"
            onClick={onNavigate}
            className="relative p-2 rounded-lg hover:bg-sidebar-accent/50 text-sidebar-foreground"
          >
            <Wallet className="w-4 h-4 text-primary" />
            {Number(adminHoldBalance || 0) > 0 && (
              <span
                className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-sidebar"
                title="Active Admin Hold"
              />
            )}
          </Link>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
        {sections.map((section) => (
          <div key={section.name}>
            {section.name === "Setting" && !isAdmin ? (
              <div className="mb-2">
                {!collapsed && (
                  <div className="px-3 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
                    Settings
                  </div>
                )}
                {collapsed && <div className="mx-3 my-2 border-t border-sidebar-border" />}
                <button
                  type="button"
                  onClick={() => setUserSettingsOpen(!userSettingsOpen)}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all w-full mt-1",
                    userSettingsOpen
                      ? "bg-sidebar-accent/30 text-sidebar-primary"
                      : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
                  )}
                  title={collapsed ? "Settings" : undefined}
                >
                  <Settings className="w-4.5 h-4.5 shrink-0" />
                  {!collapsed && (
                    <>
                      <span className="truncate flex-1 text-left font-bold">Settings</span>
                      <ChevronDown
                        className={cn("w-4 h-4 shrink-0 transition-transform", userSettingsOpen && "rotate-180")}
                      />
                    </>
                  )}
                </button>
                {userSettingsOpen && !collapsed && (
                  <div className="ml-3 pl-3 border-l border-sidebar-border/50 space-y-0.5 mt-0.5 mb-1.5">
                    {section.items.map((item) => {
                      const isActive = location.pathname === item.path;
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          onClick={onNavigate}
                          className={cn(
                            "flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                            isActive
                              ? "bg-sidebar-accent text-sidebar-primary font-bold"
                              : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
                          )}
                        >
                          <item.icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
                {userSettingsOpen && collapsed && (
                  <div className="space-y-0.5 mt-0.5">
                    {section.items.map((item) => {
                      const isActive = location.pathname === item.path;
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          onClick={onNavigate}
                          className={cn(
                            "flex items-center justify-center px-3 py-2 rounded-lg transition-all",
                            isActive
                              ? "bg-sidebar-accent text-sidebar-primary"
                              : "text-sidebar-foreground hover:bg-sidebar-accent/50"
                          )}
                          title={item.label}
                        >
                          <item.icon className="w-4 h-4 shrink-0" />
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <>
                {!collapsed && (
                  <div className="px-3 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
                    {section.name}
                  </div>
                )}
                {collapsed && section.name !== "Main" && <div className="mx-3 my-2 border-t border-sidebar-border" />}

                {section.items.map((item) => renderNavLink(item))}
              </>
            )}

            {/* Inject Enabled Dynamic Service Sections & Reports Dropdown RIGHT AFTER Main */}
            {section.name === "Main" && (
              <>
                {/* 1. Dynamic Enabled Services Sections (available for Admin and Retailers; hidden for distributor hierarchy) */}
                {!isDistributorHierarchy && !isInventoryOnlyStaff && serviceItems.length > 0 && (
                  <div className="mb-1">
                    {!collapsed && (
                      <div className="px-3 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
                        Services
                      </div>
                    )}
                    {collapsed && <div className="mx-3 my-2 border-t border-sidebar-border" />}
                    {serviceItems.map((svc) => {
                      const subItems = getServiceSubItems(svc.serviceKey || "", svc.label, svc.path, role, pgAccess, canQrInventory, canManageRates);
                      const isOpen = Boolean(openServiceSections[svc.serviceKey || ""]);

                      return (
                        <div key={svc.serviceKey} className="mb-0.5">
                          <button
                            onClick={() => toggleServiceSection(svc.serviceKey || "")}
                            className={cn(
                              "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all w-full",
                              isOpen ? "bg-sidebar-accent/40 text-sidebar-primary" : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
                            )}
                            title={collapsed ? svc.label : undefined}
                          >
                            <ServiceLogo serviceKey={svc.serviceKey} className="w-5 h-5" />
                            {!collapsed && (
                              <>
                                <span className="truncate flex-1 text-left font-semibold">{svc.label}</span>
                                <ChevronDown className={cn("w-4 h-4 shrink-0 transition-transform", isOpen && "rotate-180")} />
                              </>
                            )}
                          </button>

                          {isOpen && !collapsed && (
                            <div className="ml-3 pl-3 border-l border-sidebar-border/50 space-y-0.5 mt-0.5 mb-1.5">
                              {subItems.map((sub) => {
                                const currentUrl = location.pathname + location.search;
                                const isActive = currentUrl === sub.path || (sub.path.includes("?") && currentUrl === sub.path);
                                return (
                                  <Link
                                    key={sub.path + sub.label}
                                    to={sub.path}
                                    onClick={onNavigate}
                                    className={cn(
                                      "flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                                      isActive ? "bg-sidebar-accent text-sidebar-primary font-bold" : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
                                    )}
                                  >
                                    {sub.logoKey ? (
                                      <ServiceLogo serviceKey={sub.logoKey} className="w-4 h-4" />
                                    ) : (
                                      <sub.icon className="w-3.5 h-3.5 shrink-0" />
                                    )}
                                    <span className="truncate">{sub.label}</span>
                                  </Link>
                                );
                              })}
                            </div>
                          )}

                          {isOpen && collapsed && (
                            <div className="space-y-0.5 mt-0.5">
                              {subItems.map((sub) => {
                                const currentUrl = location.pathname + location.search;
                                const isActive = currentUrl === sub.path;
                                return (
                                  <Link
                                    key={sub.path + sub.label}
                                    to={sub.path}
                                    onClick={onNavigate}
                                    className={cn(
                                      "flex items-center justify-center px-3 py-2 rounded-lg transition-all",
                                      isActive ? "bg-sidebar-accent text-sidebar-primary" : "text-sidebar-foreground hover:bg-sidebar-accent/50"
                                    )}
                                    title={sub.label}
                                  >
                                    {sub.logoKey ? (
                                      <ServiceLogo serviceKey={sub.logoKey} className="w-4 h-4" />
                                    ) : (
                                      <sub.icon className="w-4 h-4 shrink-0" />
                                    )}
                                  </Link>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 2. Reports Dropdown */}
                {canViewReports && (
                  <div className="mb-2">
                    {!collapsed && <div className="px-3 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">Overall Reports</div>}
                    {collapsed && <div className="mx-3 my-2 border-t border-sidebar-border" />}
                    <button onClick={() => setReportsOpen(!reportsOpen)}
                      className={cn("flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all w-full mt-1",
                        reportsOpen ? "bg-sidebar-accent/30 text-sidebar-primary" : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
                      )}
                      title={collapsed ? "Overall Reports" : undefined}
                    >
                      <FileSpreadsheet className="w-4.5 h-4.5 shrink-0" />
                      {!collapsed && (
                        <><span className="truncate flex-1 text-left font-bold">Overall Reports</span><ChevronDown className={cn("w-4 h-4 shrink-0 transition-transform", reportsOpen && "rotate-180")} /></>
                      )}
                    </button>
                    {reportsOpen && !collapsed && (
                      <div className="ml-3 pl-3 border-l border-sidebar-border/50 space-y-0.5 mt-0.5">
                        {[
                          { label: "Wallet Ledger", path: "/dashboard/reports?type=wallet_ledger", icon: Wallet },
                          { label: "Hold Ledger", path: "/dashboard/reports?type=hold_ledger", icon: Clock },
                          { label: "Fund Requests", path: "/dashboard/reports?type=fund_requests", icon: Banknote },
                          { label: "Commission Report", path: "/dashboard/reports?type=commissions", icon: FileSpreadsheet },
                          ...(isAdmin ? [
                            { label: "KYC Report", path: "/dashboard/reports?type=kyc", icon: FileText },
                            { label: "Rental Report", path: "/dashboard/reports?type=pos_rental", icon: FileSpreadsheet },
                          ] : []),
                          ...(!isDistributorHierarchy ? serviceItems.map(s => ({
                            label: `${s.label} Report`,
                            path: `/dashboard/reports?type=service_${s.serviceKey}`,
                            icon: s.icon,
                            serviceKey: s.serviceKey
                          })) : [])
                        ].map((item: any) => {
                          const isActive = location.pathname + location.search === item.path;
                          return (
                            <Link key={item.path} to={item.path} onClick={onNavigate}
                              className={cn("flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                                isActive ? "bg-sidebar-accent text-sidebar-primary" : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
                              )}>
                              {item.serviceKey ? (
                                <ServiceLogo serviceKey={item.serviceKey} className="w-4 h-4" />
                              ) : (
                                <item.icon className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span className="truncate">{item.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                    {reportsOpen && collapsed && (
                      <div className="space-y-0.5 mt-0.5">
                        {[
                          { label: "Wallet Ledger", path: "/dashboard/reports?type=wallet_ledger", icon: Wallet },
                          { label: "Hold Ledger", path: "/dashboard/reports?type=hold_ledger", icon: Clock },
                          { label: "Fund Requests", path: "/dashboard/reports?type=fund_requests", icon: Banknote },
                          { label: "Commission Report", path: "/dashboard/reports?type=commissions", icon: FileSpreadsheet },
                          ...(isAdmin ? [
                            { label: "KYC Report", path: "/dashboard/reports?type=kyc", icon: FileText },
                            { label: "Rental Report", path: "/dashboard/reports?type=pos_rental", icon: FileSpreadsheet },
                          ] : []),
                          ...(!isDistributorHierarchy ? serviceItems.map(s => ({
                            label: `${s.label} Report`,
                            path: `/dashboard/reports?type=service_${s.serviceKey}`,
                            icon: s.icon,
                            serviceKey: s.serviceKey
                          })) : [])
                        ].map((item: any) => {
                          const isActive = location.pathname + location.search === item.path;
                          return (
                            <Link key={item.path} to={item.path} onClick={onNavigate}
                              className={cn("flex items-center justify-center px-3 py-2 rounded-lg transition-all",
                                isActive ? "bg-sidebar-accent text-sidebar-primary" : "text-sidebar-foreground hover:bg-sidebar-accent/50"
                              )}
                              title={item.label}>
                              {item.serviceKey ? (
                                <ServiceLogo serviceKey={item.serviceKey} className="w-4 h-4" />
                              ) : (
                                <item.icon className="w-4 h-4 shrink-0" />
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        ))}

        {/* Support link at bottom */}
        <div className="mt-auto pt-2">
          {!collapsed && (
            <div className="px-3 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">Help</div>
          )}
          {collapsed && <div className="mx-3 my-2 border-t border-sidebar-border" />}
          {renderNavLink({ label: "Contact Support", icon: MessageCircle, path: "/dashboard/support", section: "Help" })}
        </div>
      </nav>

      <button onClick={() => setCollapsed(!collapsed)}
        className="hidden lg:flex items-center justify-center h-12 border-t border-sidebar-border text-sidebar-foreground hover:text-foreground transition-colors">
        <ChevronLeft className={cn("w-5 h-5 transition-transform", collapsed && "rotate-180")} />
      </button>
    </aside>
  );
}
