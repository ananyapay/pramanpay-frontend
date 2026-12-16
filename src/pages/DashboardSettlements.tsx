import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Landmark, ArrowUpRight, Clock, CheckCircle2, AlertTriangle, XCircle, ShieldAlert,
  Settings2, Search, Filter, RefreshCw, Plus, FileText, ChevronLeft, ChevronRight,
  Building2, Banknote, ShieldCheck, HelpCircle, Lock, ArrowDownRight, Unlock,
  SlidersHorizontal, Upload, Download, ChevronUp, ChevronDown, UserCheck, Loader2,
  CreditCard, Smartphone, Zap
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { SearchableCombobox, type ComboboxOption, type ComboboxSuggestion } from "@/components/ui/searchable-combobox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  getPosSettlementSummary,
  getPosSettlementHolds,
  placeSettlementHold,
  releaseSettlementHold,
  getT0T1SettlementSettings,
  updateUserSettlementType,
  updateAllUserSettlementType,
  triggerT1Settlement,
  apiFetch
} from "@/services/api";

interface PosSummaryData {
  mainBalance: number;
  t1Balance: number;
  availableForSettlement: number;
  totalHoldAmount: number;
  activeHoldsCount: number;
  totalSettledAmount: number;
  completedSettlementsCount: number;
  totalPosVolume: number;
  totalPosCount: number;
  t0Volume: number;
  t0Count: number;
  t1Volume: number;
  t1Count: number;
}

interface PosHoldItem {
  id: string;
  userId: string;
  userName?: string;
  userPhone?: string;
  userEmail?: string;
  userUid?: string;
  userRole?: string;
  amount: number | string;
  grossAmount?: number;
  chargeAmount?: number;
  netAmount?: number;
  openingBalance?: number;
  closingBalance?: number;
  reason?: string;
  status: "active" | "released";
  service: "PG" | "POS";
  gateway: "pos";
  gatewayLabel: string;
  settlementType: string;
  settlementStatus: string;
  txnStatus?: string;
  reference?: string;
  beneficiary?: string;
  createdAt: string;
  releasedAt?: string;
}

export default function DashboardSettlements() {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const isAdmin = role === "admin";

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<PosSummaryData | null>(null);
  const [holds, setHolds] = useState<PosHoldItem[]>([]);
  const [posTransactions, setPosTransactions] = useState<any[]>([]);

  // T0/T1 settings for Admin tab
  const [t0Settings, setT0Settings] = useState<any[]>([]);
  const [t0Loading, setT0Loading] = useState(false);
  const [savingLimitUserId, setSavingLimitUserId] = useState<string | null>(null);

  // Filters
  const [typeFilter, setTypeFilter] = useState<"all" | "T0" | "T1">("all");
  const [holdStatusFilter, setHoldStatusFilter] = useState<"all" | "active" | "released">("active");
  const [holdSearch, setHoldSearch] = useState("");
  const [dateFilter, setDateFilter] = useState<string>("");

  // Place Hold Dialog
  const [holdModalOpen, setHoldModalOpen] = useState(false);
  const [selectedTargetUser, setSelectedTargetUser] = useState<ComboboxOption | null>(null);
  const [targetUserId, setTargetUserId] = useState("");
  const [holdAmount, setHoldAmount] = useState("");
  const [holdReason, setHoldReason] = useState("");
  const [submittingHold, setSubmittingHold] = useState(false);

  // Auto-Settle Action
  const [runningAutoSettle, setRunningAutoSettle] = useState(false);
  const [verifyingHoldId, setVerifyingHoldId] = useState<string | null>(null);

  // Pagination
  const [holdsPage, setHoldsPage] = useState(1);
  const holdsPerPage = 10;

  const [txnsPage, setTxnsPage] = useState(1);
  const txnsPerPage = 15;

  const refreshAll = useCallback(async () => {
    try {
      const [sumRes, holdsRes, txnsRes] = await Promise.all([
        getPosSettlementSummary().catch(() => null),
        getPosSettlementHolds({ settlementType: typeFilter !== "all" ? typeFilter : undefined }).catch(() => []),
        apiFetch(`/pos/transactions?limit=100`).catch(() => ({ data: { items: [] } })),
      ]);

      if (sumRes) setSummary(sumRes);
      if (Array.isArray(holdsRes)) setHolds(holdsRes);
      const posList = Array.isArray(txnsRes)
        ? txnsRes
        : Array.isArray(txnsRes?.data?.items)
        ? txnsRes.data.items
        : Array.isArray(txnsRes?.items)
        ? txnsRes.items
        : [];
      setPosTransactions(posList);

      if (isAdmin) {
        getT0T1SettlementSettings().then((res) => {
          if (Array.isArray(res?.users)) setT0Settings(res.users);
        }).catch(() => {});
      }
    } catch (err: any) {
      console.error("Failed to load POS settlement data:", err);
    } finally {
      setLoading(false);
    }
  }, [typeFilter, isAdmin]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Handle Verify Upstream Status
  const handleVerifyUpstream = async (holdId: string) => {
    setVerifyingHoldId(holdId);
    try {
      const res = await apiFetch(`/settlements/holds/${holdId}/verify-upstream`);
      if (res.canRelease) {
        toast({
          title: "Upstream Verified ✓",
          description: `Upstream Status: ${res.upstreamStatus}. Confirmed ready for settlement.`,
        });
      } else {
        toast({
          title: `Upstream Status (${res.upstreamStatus || "Pending"})`,
          description: res.reason || "Provider has not cleared transaction yet.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Verification Error",
        description: err.message || "Failed to query upstream POS switch",
        variant: "destructive",
      });
    } finally {
      setVerifyingHoldId(null);
    }
  };

  // Handle Release Hold
  const handleReleaseHold = async (holdId: string) => {
    if (!confirm("Release this POS settlement hold? Verified funds will be credited to merchant's Main Wallet.")) return;
    try {
      await releaseSettlementHold(holdId);
      toast({
        title: "POS Hold Released ✓",
        description: "Transaction confirmed. Funds credited to merchant Main Wallet.",
      });
      refreshAll();
    } catch (err: any) {
      toast({
        title: "Release Failed",
        description: err.message || "Could not release hold.",
        variant: "destructive",
      });
    }
  };

  // Handle Auto-Settle All
  const handleRunAutoSettleNow = async () => {
    if (!confirm("Run Auto-Settlement now for all active mature POS holds? Verified funds will be auto-credited to Main Wallet.")) return;
    setRunningAutoSettle(true);
    try {
      const res = await apiFetch("/settlements/auto-settle-all-mature", { method: "POST" });
      toast({
        title: "Auto-Settlement Executed",
        description: res.message || "Eligible holds verified and credited to Main Wallet.",
      });
      refreshAll();
    } catch (err: any) {
      toast({
        title: "Auto-Settlement Failed",
        description: err.message || "Failed to execute auto-settlement.",
        variant: "destructive",
      });
    } finally {
      setRunningAutoSettle(false);
    }
  };

  // Handle Place Manual Hold
  const handlePlaceHold = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveUserId = targetUserId || selectedTargetUser?.value;
    if (!effectiveUserId || !holdAmount || parseFloat(holdAmount) <= 0) {
      toast({ title: "Validation Error", description: "Select a user and enter a valid hold amount.", variant: "destructive" });
      return;
    }

    setSubmittingHold(true);
    try {
      await placeSettlementHold({
        targetUserId: effectiveUserId,
        amount: parseFloat(holdAmount),
        reason: `POS T+1 Administrative Hold - ${holdReason || "Manual Risk Inspection"}`,
      });
      toast({ title: "Hold Placed", description: `₹${holdAmount} placed on hold for POS merchant.` });
      setHoldModalOpen(false);
      setHoldAmount("");
      setHoldReason("");
      setSelectedTargetUser(null);
      setTargetUserId("");
      refreshAll();
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Could not place hold.", variant: "destructive" });
    } finally {
      setSubmittingHold(false);
    }
  };

  const matchesSelectedDate = (iso?: string | null) => {
    if (!dateFilter) return true;
    if (!iso) return false;
    const d = new Date(iso);
    if (isNaN(d.getTime())) return false;
    return d.toLocaleDateString("en-CA") === dateFilter;
  };

  // Filtered Holds
  const filteredHolds = useMemo(() => {
    return holds.filter((h) => {
      // Type filter
      if (typeFilter !== "all" && h.settlementType !== typeFilter) return false;

      // Status filter
      if (holdStatusFilter === "active" && h.status !== "active") return false;
      if (holdStatusFilter === "released" && h.status === "active") return false;

      // Date filter (for released holds check releasedAt first, fallback to createdAt)
      if (dateFilter) {
        const targetDate = holdStatusFilter === "released" ? (h.releasedAt || h.createdAt) : (h.status !== "active" && h.releasedAt ? h.releasedAt : h.createdAt);
        if (!matchesSelectedDate(targetDate) && !matchesSelectedDate(h.createdAt)) return false;
      }

      // Search filter
      if (holdSearch.trim()) {
        const q = holdSearch.toLowerCase();
        const matchUid = h.userUid?.toLowerCase().includes(q) || (h as any).uid?.toLowerCase().includes(q);
        const matchUser = h.userName?.toLowerCase().includes(q) || h.userEmail?.toLowerCase().includes(q) || h.userPhone?.includes(q);
        const matchRef = h.reference?.toLowerCase().includes(q);
        const matchReason = h.reason?.toLowerCase().includes(q);
        return matchUid || matchUser || matchRef || matchReason;
      }

      return true;
    });
  }, [holds, typeFilter, holdStatusFilter, holdSearch, dateFilter]);

  const paginatedHolds = useMemo(() => {
    const start = (holdsPage - 1) * holdsPerPage;
    return filteredHolds.slice(start, start + holdsPerPage);
  }, [filteredHolds, holdsPage]);

  const totalHoldsPages = Math.ceil(filteredHolds.length / holdsPerPage) || 1;

  // Filtered POS Transactions
  const filteredTxns = useMemo(() => {
    return posTransactions.filter((t) => {
      if (typeFilter !== "all") {
        const sType = t.settlementType || "T0";
        if (sType !== typeFilter) return false;
      }
      if (dateFilter && !matchesSelectedDate(t.createdAt || t.created_at)) return false;
      return true;
    });
  }, [posTransactions, typeFilter, dateFilter]);

  const paginatedTxns = useMemo(() => {
    const start = (txnsPage - 1) * txnsPerPage;
    return filteredTxns.slice(start, start + txnsPerPage);
  }, [filteredTxns, txnsPage]);

  const totalTxnsPages = Math.ceil(filteredTxns.length / txnsPerPage) || 1;

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
            <Smartphone className="w-6 h-6 text-primary" />
            POS Settlements &amp; Collections
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time settlement lifecycle, automated T+1 releases, active transaction holds, and terminal collections strictly for POS devices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Filter Selector */}
          <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg border border-border/80 text-xs font-semibold">
            <button
              type="button"
              onClick={() => { setTypeFilter("all"); setHoldsPage(1); setTxnsPage(1); }}
              className={`px-3 py-1.5 rounded-md transition-all ${
                typeFilter === "all"
                  ? "bg-primary text-primary-foreground shadow-sm font-bold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All Terminals
            </button>
            <button
              type="button"
              onClick={() => { setTypeFilter("T0"); setHoldsPage(1); setTxnsPage(1); }}
              className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                typeFilter === "T0"
                  ? "bg-emerald-600 text-white shadow-sm font-bold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Zap className="w-3.5 h-3.5" /> T0 Instant
            </button>
            <button
              type="button"
              onClick={() => { setTypeFilter("T1"); setHoldsPage(1); setTxnsPage(1); }}
              className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                typeFilter === "T1"
                  ? "bg-indigo-600 text-white shadow-sm font-bold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Clock className="w-3.5 h-3.5" /> T1 Batch
            </button>
          </div>

          <Button variant="outline" size="sm" onClick={refreshAll} className="h-9 gap-1.5 text-xs">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>

          {isAdmin && (
            <Button size="sm" onClick={() => setHoldModalOpen(true)} className="h-9 gap-1.5 text-xs bg-rose-600 hover:bg-rose-700 text-white">
              <Plus className="w-3.5 h-3.5" /> Place POS Hold
            </Button>
          )}
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Available Main Wallet */}
        <Card className="relative overflow-hidden border-primary/20 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
              <span>Main Wallet Balance</span>
              <Building2 className="w-4 h-4 text-primary" />
            </div>
            <CardTitle className="text-2xl font-black tracking-tight text-foreground">
              ₹{Number(summary?.mainBalance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground border-t border-border/40 pt-2">
              <span>Settlement Status</span>
              <span className="text-emerald-500 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Ready
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Active POS Holds */}
        <Card className="relative overflow-hidden border-amber-500/20 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
              <span>Active POS Holds (T+1)</span>
              <Lock className="w-4 h-4 text-amber-500" />
            </div>
            <CardTitle className="text-2xl font-black tracking-tight text-amber-500">
              ₹{Number(summary?.totalHoldAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground border-t border-border/40 pt-2">
              <span>Pending Holds</span>
              <span className="font-semibold text-foreground">{summary?.activeHoldsCount || 0} transaction(s)</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Total Settled POS Volume */}
        <Card className="relative overflow-hidden border-emerald-500/20 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
              <span>Total Settled POS Amount</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
            <CardTitle className="text-2xl font-black tracking-tight text-emerald-600 dark:text-emerald-400">
              ₹{Number(summary?.totalSettledAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground border-t border-border/40 pt-2">
              <span>Settled Count</span>
              <span className="font-semibold text-foreground">{summary?.completedSettlementsCount || 0} batches</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Total POS Volume & Breakdown */}
        <Card className="relative overflow-hidden border-indigo-500/20 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
              <span>Total POS Collections</span>
              <Smartphone className="w-4 h-4 text-indigo-500" />
            </div>
            <CardTitle className="text-2xl font-black tracking-tight text-indigo-600 dark:text-indigo-400">
              ₹{Number(summary?.totalPosVolume || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground border-t border-border/40 pt-2">
              <span>T0 Instant / T1 Batch</span>
              <span className="font-mono text-[10px] text-foreground font-semibold">
                T0: ₹{Math.round(summary?.t0Volume || 0).toLocaleString("en-IN")} | T1: ₹{Math.round(summary?.t1Volume || 0).toLocaleString("en-IN")}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs Section */}
      <Tabs defaultValue="holds" className="w-full">
        <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-flex bg-muted/60 p-1">
          <TabsTrigger value="holds" className="gap-2 text-xs">
            <ShieldAlert className="w-4 h-4 text-amber-500" />
            Active POS Holds ({filteredHolds.filter((h) => h.status === "active").length})
          </TabsTrigger>
          <TabsTrigger value="txns" className="gap-2 text-xs">
            <Smartphone className="w-4 h-4 text-primary" />
            All POS Transactions ({filteredTxns.length})
          </TabsTrigger>
          {isAdmin && (
            <TabsTrigger value="limits" className="gap-2 text-xs">
              <SlidersHorizontal className="w-4 h-4 text-indigo-500" />
              Merchant T0 / T1 Settings
            </TabsTrigger>
          )}
        </TabsList>

        {/* ─── TAB 1: ACTIVE POS HOLDS ────────────────────────────────────────────── */}
        <TabsContent value="holds" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-lg font-bold flex items-center gap-2">
                    <ShieldAlert className="w-5 h-5 text-amber-500" />
                    POS Settlement Holds &amp; Releases
                  </CardTitle>
                  <CardDescription>
                    Live overview of payments held in T+1 awaiting automated daily settlement or verified release.
                  </CardDescription>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Date Filter */}
                  <div className="flex items-center gap-1.5 bg-muted/60 px-2 py-1 rounded-lg border border-border/60">
                    <Input
                      type="date"
                      value={dateFilter}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDateFilter(val);
                        if (val && holdStatusFilter === "active") setHoldStatusFilter("all");
                        setHoldsPage(1);
                        setTxnsPage(1);
                      }}
                      className="h-7 w-[138px] text-xs bg-background border-border/70 px-2"
                      title="Filter settlements & transactions by date"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setDateFilter(new Date().toLocaleDateString("en-CA"));
                        if (holdStatusFilter === "active") setHoldStatusFilter("all");
                        setHoldsPage(1);
                        setTxnsPage(1);
                      }}
                      className="h-7 px-2 text-[11px] font-semibold"
                    >
                      Today
                    </Button>
                    {dateFilter && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => { setDateFilter(""); setHoldsPage(1); setTxnsPage(1); }}
                        className="h-7 px-2 text-[11px] text-rose-600 hover:text-rose-700 font-semibold"
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  {/* Status Filter */}
                  <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => { setHoldStatusFilter("active"); setHoldsPage(1); }}
                      className={`px-3 py-1.5 rounded-md transition-all ${
                        holdStatusFilter === "active"
                          ? "bg-amber-500 text-white shadow-sm font-bold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Active Holds ({holds.filter((h) => h.status === "active").length})
                    </button>
                    <button
                      type="button"
                      onClick={() => { setHoldStatusFilter("released"); setHoldsPage(1); }}
                      className={`px-3 py-1.5 rounded-md transition-all ${
                        holdStatusFilter === "released"
                          ? "bg-emerald-600 text-white shadow-sm font-bold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Released / Settled ({holds.filter((h) => h.status !== "active").length})
                    </button>
                    <button
                      type="button"
                      onClick={() => { setHoldStatusFilter("all"); setHoldsPage(1); }}
                      className={`px-3 py-1.5 rounded-md transition-all ${
                        holdStatusFilter === "all"
                          ? "bg-primary text-primary-foreground shadow-sm font-bold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      All ({holds.length})
                    </button>
                  </div>

                  {isAdmin && (
                    <Button
                      size="sm"
                      onClick={handleRunAutoSettleNow}
                      disabled={runningAutoSettle}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-8 gap-1.5 shadow-sm"
                    >
                      {runningAutoSettle ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Settling...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Auto-Settle All Active Holds
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>

              {/* Search Bar */}
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by UID, User, Order ID, Client Ref..."
                  value={holdSearch}
                  onChange={(e) => { setHoldSearch(e.target.value); setHoldsPage(1); }}
                  className="pl-9 text-xs h-9"
                />
              </div>
              {dateFilter && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/20 text-xs">
                  <span className="font-semibold text-foreground">
                    Showing records for <span className="font-mono text-primary">{dateFilter}</span>:
                  </span>
                  <div className="flex flex-wrap items-center gap-3 font-mono">
                    <span>
                      Filtered Records: <strong>{filteredHolds.length}</strong> (₹
                      {filteredHolds.reduce((s, h) => s + Number(h.amount || 0), 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                    </span>
                    <span className="text-muted-foreground">|</span>
                    <span>
                      POS Txns: <strong>{filteredTxns.length}</strong> (₹
                      {filteredTxns.reduce((s, t) => s + Number(t.amount || 0), 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                    </span>
                  </div>
                </div>
              )}
            </CardHeader>

            <CardContent>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/50 text-muted-foreground font-semibold uppercase tracking-wider border-b border-border">
                    <tr>
                      <th className="p-3">UID</th>
                      <th className="p-3">Merchant</th>
                      <th className="p-3">Gateway</th>
                      <th className="p-3 text-right">Gross Amount</th>
                      <th className="p-3 text-right">Net Credited</th>
                      <th className="p-3 text-center">Settlement Mode</th>
                      <th className="p-3 text-center">Status</th>
                      <th className="p-3">Reference / Order</th>
                      <th className="p-3">Beneficiary</th>
                      <th className="p-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedHolds.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="p-8 text-center text-muted-foreground">
                          No POS settlement holds found matching your criteria.
                        </td>
                      </tr>
                    ) : (
                      paginatedHolds.map((h) => {
                        const netAmt = Number(h.netAmount || h.amount || 0);
                        const grossAmt = Number(h.grossAmount || netAmt);
                        const isHoldActive = h.status === "active";
                        return (
                          <tr key={h.id} className="hover:bg-muted/30 transition-colors">
                            <td className="p-3 font-mono font-medium text-foreground">
                              {h.userUid || h.uid}
                            </td>
                            <td className="p-3">
                              <div className="font-semibold text-foreground">{h.userName}</div>
                              <div className="text-[11px] text-muted-foreground">{h.userPhone}</div>
                            </td>
                            <td className="p-3">
                              <Badge
                                variant="outline"
                                className="text-[10px] font-bold bg-indigo-500/10 text-indigo-600 border-indigo-500/30"
                              >
                                POS Terminal
                              </Badge>
                            </td>
                            <td className="p-3 text-right font-medium text-muted-foreground">
                              ₹{grossAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </td>
                            <td className="p-3 text-right font-bold text-foreground">
                              +₹{netAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </td>
                            <td className="p-3 text-center">
                              <Badge
                                variant="outline"
                                className={`text-[10px] font-bold ${
                                  isHoldActive
                                    ? "bg-amber-500/10 text-amber-600 border-amber-500/30"
                                    : "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                                }`}
                              >
                                {isHoldActive ? "T1 (ON HOLD)" : "T1 (SETTLED)"}
                              </Badge>
                            </td>
                            <td className="p-3 text-center">
                              <Badge
                                variant="outline"
                                className={`text-[10px] uppercase font-bold ${
                                  !isHoldActive || h.txnStatus === "SUCCESS"
                                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                                    : "bg-amber-500/10 text-amber-600 border-amber-500/30"
                                }`}
                              >
                                {!isHoldActive ? "SETTLED" : h.txnStatus || "AUTHORIZED"}
                              </Badge>
                            </td>
                            <td className="p-3 font-mono text-[11px] text-muted-foreground">
                              <div>{h.reference || h.id.slice(0, 8)}</div>
                              <div className="text-[10px] text-muted-foreground/80">
                                {new Date(h.createdAt).toLocaleDateString("en-IN")}
                              </div>
                            </td>
                            <td className="p-3 text-muted-foreground text-[11px]">
                              {h.beneficiary || "POS Terminal Wallet"}
                            </td>
                            <td className="p-3 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {isHoldActive ? (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => handleVerifyUpstream(h.id)}
                                      disabled={verifyingHoldId === h.id}
                                      className="h-7 text-[10px] gap-1"
                                    >
                                      {verifyingHoldId === h.id ? (
                                        <RefreshCw className="w-3 h-3 animate-spin" />
                                      ) : (
                                        <RefreshCw className="w-3 h-3" />
                                      )}
                                      Verify
                                    </Button>

                                    {isAdmin && (
                                      <Button
                                        size="sm"
                                        onClick={() => handleReleaseHold(h.id)}
                                        className="h-7 text-[10px] gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                                      >
                                        <Unlock className="w-3 h-3" /> Release
                                      </Button>
                                    )}
                                  </>
                                ) : (
                                  <span className="text-emerald-600 font-bold text-[11px] flex items-center gap-1">
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Released
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Holds Pagination */}
              {totalHoldsPages > 1 && (
                <div className="flex items-center justify-between pt-4 text-xs text-muted-foreground">
                  <div>
                    Page {holdsPage} of {totalHoldsPages} ({filteredHolds.length} total records)
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setHoldsPage((p) => Math.max(1, p - 1))}
                      disabled={holdsPage === 1}
                      className="h-8 gap-1 text-xs"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setHoldsPage((p) => Math.min(totalHoldsPages, p + 1))}
                      disabled={holdsPage === totalHoldsPages}
                      className="h-8 gap-1 text-xs"
                    >
                      Next <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TAB 2: ALL POS TRANSACTIONS ────────────────────────────────────────── */}
        <TabsContent value="txns" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-primary" />
                POS Pay-in Transactions Stream
              </CardTitle>
              <CardDescription>
                Consolidated live pay-in transactions for POS Terminals and card swipes.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/50 text-muted-foreground font-semibold uppercase tracking-wider border-b border-border">
                    <tr>
                      <th className="p-3">Reference / Order</th>
                      <th className="p-3">Gateway</th>
                      <th className="p-3 text-right">Gross Amount</th>
                      <th className="p-3 text-center">Settlement Mode</th>
                      <th className="p-3 text-center">Status</th>
                      <th className="p-3">Customer / Card</th>
                      <th className="p-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedTxns.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-muted-foreground">
                          No POS transactions found.
                        </td>
                      </tr>
                    ) : (
                      paginatedTxns.map((t) => {
                        const sType = String(t.settlementType || "T0").toUpperCase();
                        const isSettled = t.settlementStatus === "SETTLED" || (sType === "T0" && t.walletCredited);
                        const sStatus = isSettled ? "SETTLED" : "ON_HOLD";
                        return (
                          <tr key={t.id} className="hover:bg-muted/30 transition-colors">
                            <td className="p-3 font-mono font-medium text-foreground">
                              {t.txnId || t.refId || t.id.slice(0, 8)}
                              {t.rrNumber && <div className="text-[10px] text-muted-foreground">RRN: {t.rrNumber}</div>}
                            </td>
                            <td className="p-3">
                              <Badge
                                variant="outline"
                                className="text-[10px] font-bold bg-indigo-500/10 text-indigo-600 border-indigo-500/30"
                              >
                                POS Terminal
                              </Badge>
                            </td>
                            <td className="p-3 text-right font-bold text-foreground">
                              ₹{Number(t.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </td>
                            <td className="p-3 text-center">
                              <Badge
                                variant="outline"
                                className={`text-[10px] font-bold ${
                                  sStatus === "ON_HOLD"
                                    ? "bg-amber-500/10 text-amber-600 border-amber-500/30"
                                    : "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                                }`}
                              >
                                {sType} ({sStatus})
                              </Badge>
                            </td>
                            <td className="p-3 text-center">
                              <Badge
                                variant="outline"
                                className={`text-[10px] uppercase font-bold ${
                                  ["SUCCESS", "success", "COMPLETED", "completed"].includes(String(t.status || ""))
                                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                                    : "bg-amber-500/10 text-amber-600 border-amber-500/30"
                                }`}
                              >
                                {String(t.status || "SUCCESS").toUpperCase()}
                              </Badge>
                            </td>
                            <td className="p-3 text-muted-foreground">
                              <div className="font-medium text-foreground">{t.userName || t.user?.name || "Merchant"}</div>
                              <div className="text-[10px]">{t.formattedPan ? `**** ${t.formattedPan}` : t.paymentCardBrand || "Card Swipe"}</div>
                            </td>
                            <td className="p-3 font-mono text-[11px] text-muted-foreground">
                              {new Date(t.createdAt).toLocaleDateString("en-IN")}
                              <div className="text-[10px] opacity-70">
                                {new Date(t.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Transactions Pagination */}
              {totalTxnsPages > 1 && (
                <div className="flex items-center justify-between pt-4 text-xs text-muted-foreground">
                  <div>
                    Page {txnsPage} of {totalTxnsPages} ({filteredTxns.length} total records)
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setTxnsPage((p) => Math.max(1, p - 1))}
                      disabled={txnsPage === 1}
                      className="h-8 gap-1 text-xs"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setTxnsPage((p) => Math.min(totalTxnsPages, p + 1))}
                      disabled={txnsPage === totalTxnsPages}
                      className="h-8 gap-1 text-xs"
                    >
                      Next <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TAB 3: MERCHANT T0 / T1 SETTINGS (ADMIN ONLY) ────────────────────── */}
        {isAdmin && (
          <TabsContent value="limits" className="space-y-4 focus-visible:outline-none">
            <Card className="border-border shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-indigo-500" />
                  POS Merchant Settlement Configuration
                </CardTitle>
                <CardDescription className="text-xs">
                  Configure whether POS collections settle instantly to the merchant Main Wallet (T0) or are batched for next-day release (T1).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border border-border overflow-hidden">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                        <th className="py-2.5 px-4 text-left">Merchant</th>
                        <th className="py-2.5 px-4 text-left">Phone</th>
                        <th className="py-2.5 px-4 text-left">Role</th>
                        <th className="py-2.5 px-4 text-center">Settlement Mode</th>
                        <th className="py-2.5 px-4 text-right">T0 Daily Limit</th>
                        <th className="py-2.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {t0Settings.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-muted-foreground">
                            No merchants found.
                          </td>
                        </tr>
                      ) : (
                        t0Settings.map((u) => (
                          <tr key={u.userId} className="hover:bg-muted/30">
                            <td className="py-2.5 px-4 font-semibold text-foreground">
                              {u.fullName || u.email}
                              <div className="font-mono text-[10px] text-muted-foreground">UID: {u.uid || u.userId?.substring(0, 8)}</div>
                            </td>
                            <td className="py-2.5 px-4 font-mono text-muted-foreground">{u.phone || "-"}</td>
                            <td className="py-2.5 px-4">
                              <Badge variant="outline" className="text-[10px] uppercase font-mono">{u.role}</Badge>
                            </td>
                            <td className="py-2.5 px-4 text-center">
                              <Select
                                defaultValue={u.settlementType || "T0"}
                                onValueChange={async (val) => {
                                  try {
                                    await updateUserSettlementType({ targetUserId: u.userId, settlementType: val });
                                    toast({ title: "Updated", description: `Settlement mode set to ${val}.` });
                                  } catch (err: any) {
                                    toast({ title: "Error", description: err.message, variant: "destructive" });
                                  }
                                }}
                              >
                                <SelectTrigger className="w-24 h-7 text-xs mx-auto">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="T0" className="text-xs">T0 (Instant)</SelectItem>
                                  <SelectItem value="T1" className="text-xs">T1 (Next Day)</SelectItem>
                                </SelectContent>
                              </Select>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono font-medium">
                              ₹{Number(u.t0DailyLimit || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <span className="text-[11px] text-emerald-600 font-medium">Active</span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {/* Place Manual Hold Dialog (Admin Only) */}
      <Dialog open={holdModalOpen} onOpenChange={setHoldModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600">
              <Plus className="w-5 h-5" /> Place POS Settlement Hold
            </DialogTitle>
            <DialogDescription className="text-xs">
              Place a manual administrative hold on a merchant's POS collections for risk audit.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handlePlaceHold} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Select Merchant</Label>
              <SearchableCombobox
                onSelect={(opt) => {
                  setSelectedTargetUser(opt);
                  setTargetUserId(opt?.value || "");
                }}
                selectedOption={selectedTargetUser}
                placeholder="Search merchant name, phone, or email..."
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Hold Amount (₹)</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="e.g. 5000"
                value={holdAmount}
                onChange={(e) => setHoldAmount(e.target.value)}
                required
                className="text-xs h-9 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Hold Reason / Remark</Label>
              <Input
                placeholder="e.g. Chargeback inquiry or verification pending"
                value={holdReason}
                onChange={(e) => setHoldReason(e.target.value)}
                className="text-xs h-9"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setHoldModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submittingHold} className="bg-rose-600 hover:bg-rose-700 text-white">
                {submittingHold ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                Confirm POS Hold
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
