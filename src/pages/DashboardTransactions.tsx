import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { apiFetch } from "@/services/api";
import {
  ArrowLeftRight,
  Search,
  Filter,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Terminal,
  Copy,
  Check,
  RefreshCw,
  ShieldCheck,
  Layers,
  Calendar,
  Loader2,
  ExternalLink,
  Info,
  AlertCircle,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { downloadCSV, downloadExcel } from "@/lib/csv-export";
import { TableScrollContainer } from "@/components/ui/table-scroll-container";
import { SearchableCombobox, type ComboboxOption, type ComboboxSuggestion } from "@/components/ui/searchable-combobox";
import TransactionLogDrawer, {
  buildTransactionFullLog,
  copyTextToClipboard,
} from "@/components/dashboards/TransactionLogDrawer";

const statusConfig: Record<string, { icon: any; className: string; label: string }> = {
  Success: { icon: CheckCircle2, className: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20", label: "Success" },
  Pending: { icon: Clock, className: "text-amber-500 bg-amber-500/10 border-amber-500/20", label: "Pending" },
  Failed: { icon: XCircle, className: "text-rose-500 bg-rose-500/10 border-rose-500/20", label: "Failed" },
};

const tabs = ["All", "Success", "Pending", "Failed"] as const;

export interface UserServiceItem {
  serviceKey: string;
  serviceLabel: string;
  isEnabled?: boolean;
}

export default function TransactionsPage() {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  // Filters State
  const initialService = searchParams.get("service") || "all";
  const [selectedService, setSelectedService] = useState<string>(initialService);
  const [activeTab, setActiveTab] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  
  // Date filter defaults to ALL TIME
  const getTodayLocalDate = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  };
  const [dateFilter, setDateFilter] = useState<string>("today");
  const [customFromDate, setCustomFromDate] = useState<string>(() => getTodayLocalDate());
  const [customToDate, setCustomToDate] = useState<string>(() => getTodayLocalDate());
  const [selectedUser, setSelectedUser] = useState<string>("all");
  const [usersList, setUsersList] = useState<Array<{ id: string; name: string; role: string; phone?: string; email?: string }>>([]);

  // Data State
  const [transactions, setTransactions] = useState<any[]>([]);
  const [userServices, setUserServices] = useState<UserServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Live Status Inspector State
  const [inspectInput, setInspectInput] = useState<string>("");
  const [inspecting, setInspecting] = useState(false);
  const [inspectResult, setInspectResult] = useState<any | null>(null);
  const [inspectModalOpen, setInspectModalOpen] = useState(false);

  // Transaction Log Drawer States
  const [selectedLogTxn, setSelectedLogTxn] = useState<any | null>(null);
  const [logDrawerOpen, setLogDrawerOpen] = useState(false);
  const [copiedRowId, setCopiedRowId] = useState<string | null>(null);

  // 1. Fetch user's enabled services
  useEffect(() => {
    const fetchUserServices = async () => {
      try {
        const [userSvcRes, masterSvcRes] = await Promise.all([
          apiFetch("/users/services").catch(() => []),
          apiFetch("/service-config").catch(() => []),
        ]);

        let available: UserServiceItem[] = [];

        if (Array.isArray(userSvcRes) && userSvcRes.length > 0) {
          available = userSvcRes.filter((s: any) => s.isEnabled !== false);
        } else if (Array.isArray(masterSvcRes) && masterSvcRes.length > 0) {
          available = masterSvcRes.filter((s: any) => s.isEnabled !== false);
        }

        // Deduplicate & ensure priority order
        const map = new Map<string, UserServiceItem>();
        available.forEach((s) => {
          const rawKey = (s.serviceKey || "").toLowerCase();
          const key = rawKey === "co_pg1" || rawKey === "cs_pg2" ? "pg" : rawKey;
          if (key && !map.has(key)) {
            map.set(key, {
              serviceKey: key,
              serviceLabel: key === "pg" ? "PG (Payment Gateway)" : (s.serviceLabel || key.toUpperCase()),
            });
          }
        });

        // Always ensure core services exist if user has access
        if (!map.has("payout")) map.set("payout", { serviceKey: "payout", serviceLabel: "Payout" });
        if (!map.has("pg")) map.set("pg", { serviceKey: "pg", serviceLabel: "PG (Payment Gateway)" });
        if (!map.has("pos")) map.set("pos", { serviceKey: "pos", serviceLabel: "POS" });

        const sorted = Array.from(map.values()).sort((a, b) => {
          const priority = ["payout", "pg", "pos", "upi_qr", "qr", "aeps", "bbps", "bbps_ab", "recharge"];
          const aIdx = priority.indexOf(a.serviceKey);
          const bIdx = priority.indexOf(b.serviceKey);
          if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
          if (aIdx !== -1) return -1;
          if (bIdx !== -1) return 1;
          return a.serviceLabel.localeCompare(b.serviceLabel);
        });

        setUserServices(sorted);
      } catch (err) {
        console.warn("Could not fetch user enabled services:", err);
      }
    };
    fetchUserServices();
  }, []);

  // 1b. Fetch active users list for Admin User Filter
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await apiFetch("/users").catch(() => []);
        if (Array.isArray(res) && res.length > 0) {
          setUsersList(
            res.map((u: any) => ({
              id: u.userId || u.id,
              name: u.fullName || u.name || "User",
              role: u.role || "retailer",
              phone: u.phone || u.mobile_number || "",
              email: u.email || "",
            }))
          );
        }
      } catch {
        // Non-admin roles will not fetch all users
      }
    };
    fetchUsers();
  }, []);

  const userComboboxOptions: ComboboxOption[] = useMemo(() => {
    const opts: ComboboxOption[] = [
      {
        value: "all",
        label: "All Users & Merchants",
        sublabel: "Show transactions for all accounts",
        badge: "ALL",
      },
    ];
    usersList.forEach((u) => {
      opts.push({
        value: u.id,
        label: `${u.name} (${u.role})`,
        sublabel: u.phone ? `Phone: ${u.phone}${u.email ? ` • ${u.email}` : ""}` : u.email || "",
        badge: (u.role || "").toUpperCase(),
        searchTerms: [u.name, u.phone || "", u.email || "", u.role, u.id],
      });
    });
    return opts;
  }, [usersList]);

  const userSuggestions: ComboboxSuggestion[] = useMemo(() => {
    const sugs: ComboboxSuggestion[] = [
      { value: "all", label: "All Users & Merchants", shortName: "ALL" },
    ];
    usersList.slice(0, 4).forEach((u) => {
      sugs.push({
        value: u.id,
        label: u.name,
        shortName: (u.name || "U").split(" ")[0],
      });
    });
    return sugs;
  }, [usersList]);

  // 2. Fetch Transactions from backend
  const fetchTransactions = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const statusParam = activeTab === "All" ? "" : activeTab.toLowerCase();
      const serviceParam = selectedService === "all" ? "" : selectedService.toLowerCase();

      const queryParts = [];
      if (statusParam) queryParts.push(`status=${encodeURIComponent(statusParam)}`);
      if (serviceParam) queryParts.push(`service=${encodeURIComponent(serviceParam)}`);
      if (selectedUser !== "all") queryParts.push(`userId=${encodeURIComponent(selectedUser)}`);
      queryParts.push("limit=200");

      const url = `/transactions?${queryParts.join("&")}`;
      const data = await apiFetch(url);

      if (Array.isArray(data)) {
        setTransactions(
          data.map((t: any) => {
            const rawStatus = (t.status || "pending").toLowerCase();
            const isSuccess = rawStatus === "success" || rawStatus === "completed" || rawStatus === "settled" || rawStatus === "approved";
            const isFailed = rawStatus === "failed" || rawStatus === "rejected" || rawStatus === "failure" || rawStatus === "cancelled";
            const normStatus = isSuccess ? "Success" : isFailed ? "Failed" : "Pending";

            return {
              ...t,
              _raw: t,
              id: t.txnId || t.id,
              clientRef: t.clientRefId || t.refId || t.id,
              rrNumber: t.rrNumber || t.rrn || t.upstreamRrn || t.refId,
              type: t.serviceType || "standard",
              user: t.userName || "Direct User",
              userRole: t.userRole || "User",
              beneficiary: t.beneficiary || t.consumer || t.sender || "—",
              bank: t.bank || "—",
              rawAmount: Number(t.amount || 0),
              openingBalance: t.openingBalance !== undefined ? Number(t.openingBalance) : 0,
              closingBalance: t.closingBalance !== undefined ? Number(t.closingBalance) : 0,
              amountFormatted: `₹${Number(t.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
              feeFormatted: `₹${Number(t.fee || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
              status: normStatus,
              rawStatus: t.status,
              createdAtDate: new Date(t.createdAt),
              dateFormatted: new Date(t.createdAt).toLocaleString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              }),
              direction:
                t.direction ||
                (["credit", "payin", "pos", "pg", "upi_qr", "upi-qr", "qr", "qr_load", "qr_fund", "qr_fund_credit", "sale", "deposit", "top_up", "refund"].includes(
                  String(t.serviceType || t.type || "").toLowerCase()
                )
                  ? "in"
                  : "out"),
            };
          })
        );
      }
    } catch (err) {
      console.error("Error fetching transactions:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [activeTab, selectedService, selectedUser]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  // Handle URL param changes for service
  const handleServiceChange = (serviceKey: string) => {
    setSelectedService(serviceKey);
    if (serviceKey === "all") {
      searchParams.delete("service");
    } else {
      searchParams.set("service", serviceKey);
    }
    setSearchParams(searchParams, { replace: true });
  };

  // 3. Client-side date and search filtering
  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          (t.id || "").toLowerCase().includes(q) ||
          (t.clientRef || "").toLowerCase().includes(q) ||
          (t.beneficiary || "").toLowerCase().includes(q) ||
          (t.user || "").toLowerCase().includes(q) ||
          (t.bank || "").toLowerCase().includes(q) ||
          (t.type || "").toLowerCase().includes(q) ||
          String(t.rawAmount || "").includes(q);

        if (!matchesSearch) return false;
      }

      // Accurate Date Range Filter
      if (dateFilter !== "all") {
        const txnTime = new Date(t.createdAtDate || t.createdAt).getTime();
        const now = new Date();

        if (dateFilter === "today") {
          const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
          const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
          if (txnTime < todayStart || txnTime > todayEnd) return false;
        } else if (dateFilter === "yesterday") {
          const yesterdayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0).getTime();
          const yesterdayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999).getTime();
          if (txnTime < yesterdayStart || txnTime > yesterdayEnd) return false;
        } else if (dateFilter === "7days") {
          const sevenDaysAgo = new Date();
          sevenDaysAgo.setDate(now.getDate() - 7);
          sevenDaysAgo.setHours(0, 0, 0, 0);
          if (txnTime < sevenDaysAgo.getTime()) return false;
        } else if (dateFilter === "month") {
          const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0).getTime();
          if (txnTime < monthStart) return false;
        } else if (dateFilter === "custom") {
          if (customFromDate) {
            const [fy, fm, fd] = customFromDate.split("-").map(Number);
            const fTime = new Date(fy, fm - 1, fd, 0, 0, 0, 0).getTime();
            if (txnTime < fTime) return false;
          }
          if (customToDate) {
            const [ty, tm, td] = customToDate.split("-").map(Number);
            const tTime = new Date(ty, tm - 1, td, 23, 59, 59, 999).getTime();
            if (txnTime > tTime) return false;
          }
        }
      }

      return true;
    });
  }, [transactions, searchQuery, dateFilter, customFromDate, customToDate]);

  // 4. Status Stats (based on current service & date filter)
  const stats = useMemo(() => {
    return {
      total: filteredTransactions.length,
      success: filteredTransactions.filter((t) => t.status === "Success").length,
      pending: filteredTransactions.filter((t) => t.status === "Pending").length,
      failed: filteredTransactions.filter((t) => t.status === "Failed").length,
      totalVolume: filteredTransactions.reduce((sum, t) => sum + (t.rawAmount || 0), 0),
    };
  }, [filteredTransactions]);

  // 5. Live Status Inspector Execution
  const handleInspectStatus = async (refToInspect?: string) => {
    const target = (refToInspect || inspectInput).trim();
    if (!target) {
      toast({
        title: "Reference Required",
        description: "Please enter a transaction ID, clientRef, or UTR to inspect.",
        variant: "destructive",
      });
      return;
    }

    setInspectInput(target);
    setInspecting(true);
    setInspectResult(null);
    setInspectModalOpen(true);

    try {
      const res = await apiFetch(`/transactions/inspect/${encodeURIComponent(target)}`);
      setInspectResult(res);

      if (res && res.success) {
        // Refresh local table so if status changed it updates immediately
        fetchTransactions(true);
      }
    } catch (err: any) {
      setInspectResult({
        success: false,
        message: err?.message || `Reference '${target}' not found on platform switch.`,
      });
    } finally {
      setInspecting(false);
    }
  };

  // 6. Refresh Button
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetchTransactions(true);
      toast({
        title: "Transactions Refreshed",
        description: "Latest live transaction records updated.",
      });
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  // 7. Export CSV / Excel
  const handleExportCSV = (format: "excel" | "csv" = "excel") => {
    if (filteredTransactions.length === 0) {
      toast({ title: "No Data", description: "No transactions to export for the current filters." });
      return;
    }

    const exportRows = filteredTransactions.map((t) => {
      const openBal = Number(t.openingBalance || 0);
      const closeBal = Number(t.closingBalance || 0);
      const sign = t.direction === "in" ? "+" : "-";
      return {
        "TXN ID": t.id,
        "User Name": t.user,
        "Date": t.dateFormatted,
        "Role": t.userRole,
        "Client Reference": t.clientRef || "-",
        "Service Type": t.type,
        "Beneficiary": t.beneficiary || "-",
        "Bank": t.bank || "-",
        "Opening Balance": openBal ? openBal.toFixed(2) : "0.00",
        "Amount": `${sign}${t.amountFormatted.replace(/[^0-9.]/g, "")}`,
        "Closing Balance": closeBal ? closeBal.toFixed(2) : "0.00",
        "Status": t.status,
      };
    });

    const fileBase = `pramanpay_transactions_${selectedService}`;
    if (format === "excel") {
      downloadExcel(exportRows, fileBase);
    } else {
      downloadCSV(exportRows, fileBase);
    }

    toast({
      title: `${format.toUpperCase()} Exported`,
      description: `${filteredTransactions.length} transaction records exported successfully.`,
    });
  };

  return (
    <div className="space-y-6">
      {/* ─── PAGE HEADER & ACTIONS ────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-heading font-bold text-foreground">Transactions Hub</h1>
            <Badge variant="outline" className="text-xs font-semibold px-2.5 py-0.5 bg-primary/5 text-primary border-primary/20">
              Live Gateway Feed
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time transaction history, service-wise filters, and instant status verification.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="h-9 gap-1.5 border-border hover:bg-secondary"
            title="Refresh transactions"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-primary" : ""}`} />
            <span>Refresh</span>
          </Button>

          <Button
            variant="default"
            size="sm"
            onClick={() => handleExportCSV("excel")}
            className="h-9 gap-1.5 shadow-sm bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExportCSV("csv")}
            className="h-9 gap-1.5 border-border hover:bg-secondary font-semibold"
          >
            <span>CSV</span>
          </Button>
        </div>
      </div>

      {/* ─── LIVE STATUS INSPECTOR BAR (Requested Feature) ──────────────────── */}
      <div className="rounded-2xl bg-gradient-card border border-border p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 border border-blue-500/20 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-heading font-bold text-sm text-foreground">Live Status Inspector</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-500 border border-blue-500/20">
                  Universal Switch Query
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Verify real-time settlement status of any clientRef, UTR, or Transaction ID across all services.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-80">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="e.g. ABSR_TXN_1793... / clientRef / UTR"
                value={inspectInput}
                onChange={(e) => setInspectInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleInspectStatus();
                }}
                className="pl-8 text-xs font-mono h-10 bg-secondary/40 border-border"
              />
            </div>
            <Button
              onClick={() => handleInspectStatus()}
              disabled={inspecting || !inspectInput.trim()}
              className="h-10 px-5 shrink-0 bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm"
            >
              {inspecting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify Status"}
            </Button>
          </div>
        </div>
      </div>

      {/* ─── STATS SUMMARY CARDS ─────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: "Total Transactions", value: stats.total, sub: `₹${stats.totalVolume.toLocaleString("en-IN")}`, className: "text-primary" },
          { label: "Successful", value: stats.success, sub: "Completed & Settled", className: "text-emerald-500" },
          { label: "Pending", value: stats.pending, sub: "Processing / In-Flight", className: "text-amber-500" },
          { label: "Failed", value: stats.failed, sub: "Rejected or Returned", className: "text-rose-500" },
        ].map((s) => (
          <div key={s.label} className="p-4 rounded-xl bg-gradient-card border border-border shadow-xs">
            <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{s.label}</div>
            <div className={`text-2xl font-heading font-extrabold mt-1 ${s.className}`}>{s.value}</div>
            <div className="text-[11px] text-muted-foreground mt-0.5 truncate">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* ─── FILTERS TOOLBAR (Services Dropdown + Status Tabs + Date + Search) ─ */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 rounded-xl bg-card border border-border">
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* 0. User / Merchant Filter Dropdown */}
          {usersList.length > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-primary" /> User:
              </span>
              <div className="w-[230px]">
                <SearchableCombobox
                  options={userComboboxOptions}
                  value={selectedUser}
                  onChange={setSelectedUser}
                  placeholder="All Users & Merchants"
                  searchPlaceholder="Search name, phone, role..."
                  emptyText="No matching users found"
                  suggestions={userSuggestions}
                  suggestionsTitle="Quick Suggestions"
                  triggerClassName="h-9 text-xs font-medium bg-secondary/40 border-border"
                />
              </div>
            </div>
          )}

          {/* 1. Services Filter Dropdown (Requested Feature) */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-primary" /> Service:
            </span>
            <Select value={selectedService} onValueChange={handleServiceChange}>
              <SelectTrigger className="h-9 min-w-[150px] text-xs font-medium bg-secondary/40 border-border">
                <SelectValue placeholder="All Services" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Services</SelectItem>
                {userServices.map((svc) => (
                  <SelectItem key={svc.serviceKey} value={svc.serviceKey} className="capitalize text-xs">
                    {svc.serviceLabel}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 2. Status Tabs */}
          <div className="flex gap-1 p-1 rounded-lg bg-secondary/50 border border-border/60">
            {tabs.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
                  activeTab === tab
                    ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* 3. Date Range Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <Select value={dateFilter} onValueChange={setDateFilter}>
              <SelectTrigger className="h-9 w-[130px] text-xs font-medium bg-secondary/40 border-border">
                <Calendar className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
                <SelectValue placeholder="Date Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="yesterday">Yesterday</SelectItem>
                <SelectItem value="7days">Last 7 Days</SelectItem>
                <SelectItem value="month">This Month</SelectItem>
                <SelectItem value="custom">Custom Range</SelectItem>
              </SelectContent>
            </Select>

            {dateFilter === "custom" && (
              <div className="flex items-center gap-1.5 animate-in fade-in-50 duration-200">
                <Input
                  type="date"
                  value={customFromDate}
                  onChange={(e) => setCustomFromDate(e.target.value)}
                  className="h-9 text-xs w-32 bg-secondary/40 border-border"
                  title="Start Date"
                />
                <span className="text-xs text-muted-foreground">to</span>
                <Input
                  type="date"
                  value={customToDate}
                  onChange={(e) => setCustomToDate(e.target.value)}
                  className="h-9 text-xs w-32 bg-secondary/40 border-border"
                  title="End Date"
                />
              </div>
            )}
          </div>
        </div>

        {/* 4. Real-time Search Box */}
        <div className="relative w-full lg:w-72">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            type="text"
            placeholder="Filter by TXN, beneficiary, user..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 pr-7 h-9 text-xs bg-secondary/40 border-border"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs font-bold"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* ─── TRANSACTIONS DATA TABLE ──────────────────────────────────────── */}
      <div className="rounded-2xl bg-gradient-card border border-border overflow-hidden shadow-sm">
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-primary" />
            <h2 className="font-heading font-semibold text-foreground text-sm sm:text-base">Transaction Records</h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-secondary text-foreground">
              {filteredTransactions.length}
            </span>
          </div>

          {selectedService !== "all" && (
            <Badge variant="outline" className="capitalize text-xs font-semibold border-primary/30 text-primary">
              Filtered: {selectedService}
            </Badge>
          )}
        </div>

        <TableScrollContainer>
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <Loader2 className="w-8 h-8 animate-spin text-primary mb-3" />
              <p className="text-sm font-medium">Fetching real-time transactions...</p>
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="text-center py-20 px-4">
              <div className="w-12 h-12 rounded-full bg-secondary/50 flex items-center justify-center mx-auto mb-3 text-muted-foreground">
                <Info className="w-6 h-6" />
              </div>
              <p className="text-base font-semibold text-foreground">No transactions found</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                No transaction records match the current filters. Try switching the service filter or search query.
              </p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/20">
                  <th className="py-3 px-4 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider w-8"></th>
                  <th className="py-3 px-4 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    TXN Reference / ID
                  </th>
                  <th className="py-3 px-4 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Service
                  </th>
                  <th className="py-3 px-4 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Beneficiary / Target
                  </th>
                  <th className="py-3 px-4 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    User
                  </th>
                  <th className="py-3 px-4 text-right text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Opening Balance
                  </th>
                  <th className="py-3 px-4 text-right text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Credit / Debit Amount
                  </th>
                  <th className="py-3 px-4 text-right text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Closing Balance
                  </th>
                  <th className="py-3 px-4 text-center text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Status
                  </th>
                  <th className="py-3 px-4 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Date & Time
                  </th>
                  <th className="py-3 px-4 text-right text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filteredTransactions.map((txn) => {
                  const cfg = statusConfig[txn.status] || statusConfig.Pending;
                  return (
                    <tr key={txn.id} className="hover:bg-secondary/30 transition-colors">
                      <td className="py-3 px-4">
                        {txn.direction === "in" ? (
                          <div className="w-6 h-6 rounded-md bg-emerald-500/10 text-emerald-500 flex items-center justify-center" title="Credit / Payin">
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          </div>
                        ) : (
                          <div className="w-6 h-6 rounded-md bg-rose-500/10 text-rose-500 flex items-center justify-center" title="Debit / Payout">
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-mono text-xs font-bold text-foreground truncate max-w-[160px]" title={txn.clientRef}>
                          {txn.clientRef}
                        </div>
                        {txn.rrNumber && txn.rrNumber !== "—" && txn.rrNumber !== txn.clientRef ? (
                          <div className="text-[10px] font-mono text-primary font-semibold truncate max-w-[160px]" title={`Upstream RRN: ${txn.rrNumber}`}>
                            RRN: {txn.rrNumber}
                          </div>
                        ) : txn.clientRef !== txn.id ? (
                          <div className="text-[10px] font-mono text-muted-foreground truncate max-w-[160px]" title={txn.id}>
                            ID: {txn.id}
                          </div>
                        ) : null}
                      </td>

                      <td className="py-3 px-4">
                        <span className="capitalize px-2 py-0.5 rounded-md text-[11px] font-bold bg-secondary text-foreground border border-border">
                          {txn.type.replace(/_/g, " ")}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="text-xs font-semibold text-foreground truncate max-w-[170px]" title={txn.beneficiary}>
                          {txn.beneficiary}
                        </div>
                        {txn.bank && txn.bank !== "—" && (
                          <div className="text-[10px] text-muted-foreground truncate max-w-[170px]">
                            {txn.bank}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div className="text-xs font-medium text-foreground">{txn.user}</div>
                        <div className="text-[10px] text-muted-foreground capitalize">{txn.userRole}</div>
                      </td>

                      {/* Opening Balance */}
                      <td className="py-3 px-4 text-right">
                        <span className="font-mono text-xs text-muted-foreground">
                          ₹{Number(txn.openingBalance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </span>
                      </td>

                      {/* Credit / Debit Amount: Green for Credit (+), Red for Debit (-) */}
                      <td className="py-3 px-4 text-right">
                        <span
                          className={`font-mono font-bold text-xs sm:text-sm ${
                            txn.direction === "in" ? "text-emerald-500" : "text-rose-500"
                          }`}
                        >
                          {txn.direction === "in" ? "+" : "-"}₹{Number(txn.rawAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </span>
                      </td>

                      {/* Closing Balance */}
                      <td className="py-3 px-4 text-right">
                        <span className="font-mono text-xs font-semibold text-foreground">
                          ₹{Number(txn.closingBalance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </span>
                      </td>

                      {/* Status: Green for Success, Red for Failed, Amber for Pending */}
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            txn.status === "Success"
                              ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                              : txn.status === "Failed"
                              ? "bg-rose-500/10 text-rose-500 border-rose-500/20"
                              : "bg-amber-500/10 text-amber-500 border-amber-500/20"
                          }`}
                        >
                          <cfg.icon className="w-3 h-3" />
                          {cfg.label}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-xs text-muted-foreground whitespace-nowrap">
                        {txn.dateFormatted}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Live Inspect Button */}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs font-semibold text-blue-500 hover:text-blue-600 hover:bg-blue-500/10"
                            title="Inspect live status with gateway switch"
                            onClick={() => handleInspectStatus(txn.clientRef || txn.id)}
                          >
                            Inspect
                          </Button>

                          {/* Technical Log Drawer Button */}
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs font-semibold gap-1 border-primary/40 hover:bg-primary/10 hover:text-primary text-foreground"
                            onClick={() => {
                              setSelectedLogTxn(txn);
                              setLogDrawerOpen(true);
                            }}
                          >
                            <Terminal className="w-3 h-3 text-primary" />
                            <span>Log</span>
                          </Button>

                          {/* 1-Click Copy */}
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                            title="Copy transaction log payload"
                            onClick={async () => {
                              const fullLog = buildTransactionFullLog(txn, txn.type);
                              const ok = await copyTextToClipboard(JSON.stringify(fullLog, null, 2));
                              if (ok) {
                                setCopiedRowId(txn.id);
                                toast({ title: "Copied!", description: `Log for ${txn.clientRef || txn.id} copied.` });
                                setTimeout(() => setCopiedRowId(null), 2000);
                              }
                            }}
                          >
                            {copiedRowId === txn.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </TableScrollContainer>
      </div>

      {/* ─── LIVE STATUS INSPECTOR MODAL ──────────────────────────────────── */}
      <Dialog open={inspectModalOpen} onOpenChange={setInspectModalOpen}>
        <DialogContent className="sm:max-w-md bg-card border-border shadow-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-foreground font-heading text-base font-bold">
              <ShieldCheck className="w-5 h-5 text-blue-500" />
              Live Status Inspection Result
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Direct verification report from banking switch & ledger.
            </DialogDescription>
          </DialogHeader>

          <div className="py-3">
            {inspecting ? (
              <div className="flex flex-col items-center justify-center py-10 text-muted-foreground space-y-2">
                <Loader2 className="w-7 h-7 animate-spin text-blue-500" />
                <p className="text-xs font-medium">Querying upstream banking gateway & switch...</p>
              </div>
            ) : inspectResult ? (
              <div className="space-y-3.5">
                {inspectResult.success ? (
                  <div className="p-4 rounded-xl border border-border bg-secondary/25 space-y-3">
                    <div className="flex items-center justify-between pb-2.5 border-b border-border/60">
                      <span className="text-xs font-semibold text-muted-foreground">Verified Status</span>
                      {(() => {
                        const s = String(inspectResult.status || "").toUpperCase();
                        const isSuccess = s === "SUCCESS" || s === "COMPLETED" || s === "SETTLED" || s === "APPROVED";
                        const isFailed = s === "FAILED" || s === "REJECTED" || s === "FAILURE";
                        return (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              isSuccess
                                ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                                : isFailed
                                ? "bg-rose-500/10 text-rose-500 border border-rose-500/20"
                                : "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                            }`}
                          >
                            {isSuccess ? <CheckCircle2 className="w-3.5 h-3.5" /> : isFailed ? <XCircle className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                            {s || "PENDING"}
                          </span>
                        );
                      })()}
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Client Reference:</span>
                        <span className="font-mono font-bold text-foreground">{inspectResult.clientRef || inspectInput}</span>
                      </div>

                      {inspectResult.service && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Service:</span>
                          <span className="capitalize font-semibold text-foreground">{inspectResult.service}</span>
                        </div>
                      )}

                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Amount:</span>
                        <span className="font-mono font-bold text-foreground text-sm">
                          ₹{Number(inspectResult.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">UTR / Bank Ref:</span>
                        <span className="font-mono font-semibold text-foreground">{inspectResult.utr || "—"}</span>
                      </div>

                      {inspectResult.beneficiary && inspectResult.beneficiary !== "—" && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Beneficiary:</span>
                          <span className="font-medium text-foreground">{inspectResult.beneficiary}</span>
                        </div>
                      )}

                      {inspectResult.date && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Timestamp:</span>
                          <span className="text-muted-foreground">
                            {new Date(inspectResult.date).toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}
                    </div>

                    {inspectResult.message && (
                      <div className="p-2.5 rounded-lg bg-secondary/50 border border-border text-[11px] text-muted-foreground">
                        {inspectResult.message}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/5 flex items-start gap-3 text-destructive">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold">Status Check Failed</div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {inspectResult.message || "Transaction reference could not be verified on the gateway."}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2">
            <Button variant="outline" size="sm" onClick={() => setInspectModalOpen(false)}>
              Close
            </Button>
            {inspectResult?.success && (
              <Button
                size="sm"
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                onClick={async () => {
                  await copyTextToClipboard(JSON.stringify(inspectResult, null, 2));
                  toast({ title: "Copied!", description: "Inspection details copied to clipboard." });
                }}
              >
                <Copy className="w-3.5 h-3.5 mr-1" /> Copy Details
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── TRANSACTION LOG SIDE DRAWER ─────────────────────────────────── */}
      <TransactionLogDrawer
        open={logDrawerOpen}
        onOpenChange={setLogDrawerOpen}
        transaction={selectedLogTxn}
        reportType={selectedLogTxn?.type}
      />
    </div>
  );
}
