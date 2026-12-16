import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Landmark, ArrowUpRight, Clock, CheckCircle2, AlertTriangle, XCircle, ShieldAlert,
  Settings2, Search, Filter, RefreshCw, Plus, FileText, ChevronLeft, ChevronRight,
  Building2, Banknote, ShieldCheck, HelpCircle, Lock, ArrowDownRight, Unlock,
  SlidersHorizontal, Upload, Download, ChevronUp, ChevronDown, UserCheck, Loader2,
  CreditCard, QrCode, Zap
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
  getPgSettlementSummary,
  getPgSettlementHolds,
  placeSettlementHold,
  releaseSettlementHold,
  apiFetch
} from "@/services/api";

interface PgSummaryData {
  mainBalance: number;
  t1Balance: number;
  availableForSettlement: number;
  totalHoldAmount: number;
  activeHoldsCount: number;
  totalSettledAmount: number;
  completedSettlementsCount: number;
  pg1ActiveAmount: number;
  pg1ActiveCount: number;
  pg2ActiveAmount: number;
  pg2ActiveCount: number;
  totalPgVolume: number;
  totalPgCount: number;
  pg1Volume: number;
  pg1Count: number;
  pg2Volume: number;
  pg2Count: number;
}

interface PgHoldItem {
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
  gateway: "pg1" | "pg2" | "pos";
  gatewayLabel: string;
  settlementType: string;
  settlementStatus: string;
  txnStatus?: string;
  reference?: string;
  beneficiary?: string;
  createdAt: string;
  releasedAt?: string;
}

export default function DashboardPGSettlement() {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const isAdmin = role === "admin";

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<PgSummaryData | null>(null);
  const [holds, setHolds] = useState<PgHoldItem[]>([]);
  const [pgTransactions, setPgTransactions] = useState<any[]>([]);

  // Filters
  const [gatewayFilter, setGatewayFilter] = useState<"all" | "pg1" | "pg2">("all");
  const [holdStatusFilter, setHoldStatusFilter] = useState<"all" | "active" | "released">("active");
  const [holdSearch, setHoldSearch] = useState("");
  const [dateFilter, setDateFilter] = useState<string>("");

  // Place Hold Dialog
  const [holdModalOpen, setHoldModalOpen] = useState(false);
  const [selectedTargetUser, setSelectedTargetUser] = useState<ComboboxOption | null>(null);
  const [targetUserId, setTargetUserId] = useState("");
  const [holdAmount, setHoldAmount] = useState("");
  const [holdReason, setHoldReason] = useState("");
  const [holdGateway, setHoldGateway] = useState<"pg1" | "pg2">("pg1");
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
        getPgSettlementSummary().catch(() => null),
        getPgSettlementHolds({ gateway: gatewayFilter !== "all" ? gatewayFilter : undefined }).catch(() => []),
        apiFetch(`/transactions?service=pg`).catch(() => []),
      ]);

      if (sumRes) setSummary(sumRes);
      if (Array.isArray(holdsRes)) setHolds(holdsRes);
      if (Array.isArray(txnsRes)) setPgTransactions(txnsRes);
    } catch (err: any) {
      console.error("Failed to load PG settlement data:", err);
    } finally {
      setLoading(false);
    }
  }, [gatewayFilter]);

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
          title: `Upstream Verification (${res.upstreamStatus || "Pending"})`,
          description: res.reason || "Provider has not confirmed payment yet.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Verification Error",
        description: err.message || "Failed to query upstream gateway",
        variant: "destructive",
      });
    } finally {
      setVerifyingHoldId(null);
    }
  };

  // Handle Release Hold
  const handleReleaseHold = async (holdId: string) => {
    if (!confirm("Release this PG settlement hold? Funds will be credited directly to merchant's Main Wallet.")) return;
    try {
      await releaseSettlementHold(holdId);
      toast({
        title: "Hold Released ✓",
        description: "Payment confirmed. Funds credited to merchant Main Wallet.",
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
    if (!confirm("Run Auto-Settlement now for all active PG holds? Verified funds will be auto-credited to merchant Main Wallets.")) return;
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
      const gLabel = holdGateway === "pg2" ? "CS PG2" : "CO PG1";
      await placeSettlementHold({
        targetUserId: effectiveUserId,
        amount: parseFloat(holdAmount),
        reason: `PG T+1 Administrative Hold (${gLabel}) - ${holdReason || "Manual Risk Inspection"}`,
      });
      toast({ title: "Hold Placed", description: `₹${holdAmount} placed on hold for user.` });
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
      // Gateway filter
      if (gatewayFilter !== "all" && h.gateway !== gatewayFilter) return false;

      // Status filter
      if (holdStatusFilter === "active" && h.status !== "active") return false;
      if (holdStatusFilter === "released" && h.status === "active") return false;

      // Date filter
      if (dateFilter) {
        const targetDate = holdStatusFilter === "released" ? (h.releasedAt || h.createdAt) : (h.status !== "active" && h.releasedAt ? h.releasedAt : h.createdAt);
        if (!matchesSelectedDate(targetDate) && !matchesSelectedDate(h.createdAt)) return false;
      }

      // Search filter
      if (holdSearch.trim()) {
        const q = holdSearch.toLowerCase();
        const matchUid = h.userUid?.toLowerCase().includes(q) || h.uid?.toLowerCase().includes(q);
        const matchUser = h.userName?.toLowerCase().includes(q) || h.userEmail?.toLowerCase().includes(q) || h.userPhone?.includes(q);
        const matchRef = h.reference?.toLowerCase().includes(q);
        const matchReason = h.reason?.toLowerCase().includes(q);
        return matchUid || matchUser || matchRef || matchReason;
      }

      return true;
    });
  }, [holds, gatewayFilter, holdStatusFilter, holdSearch, dateFilter]);

  // Paginated Holds
  const paginatedHolds = useMemo(() => {
    const start = (holdsPage - 1) * holdsPerPage;
    return filteredHolds.slice(start, start + holdsPerPage);
  }, [filteredHolds, holdsPage]);

  const totalHoldsPages = Math.ceil(filteredHolds.length / holdsPerPage) || 1;

  // Filtered PG Transactions
  const filteredTxns = useMemo(() => {
    return pgTransactions.filter((t) => {
      if (dateFilter && !matchesSelectedDate(t.createdAt || t.created_at)) return false;
      if (gatewayFilter === "all") return true;
      const prov = String(t.provider || "").toLowerCase();
      const cat = String(t.category || "").toLowerCase();
      const isPg2 = prov === "cs_pg2" || prov.includes("chalo") || cat.includes("cs pg2") || cat.includes("pg 2");
      return gatewayFilter === "pg2" ? isPg2 : !isPg2;
    });
  }, [pgTransactions, gatewayFilter, dateFilter]);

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
            <CreditCard className="w-6 h-6 text-primary" />
            PG Settlements &amp; Collections
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time settlement lifecycle, automated T+1 releases, active holds, and collection monitoring across CO PG1 and CS PG2.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Gateway Filter Selector */}
          <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg border border-border/80 text-xs font-semibold">
            <button
              type="button"
              onClick={() => { setGatewayFilter("all"); setHoldsPage(1); setTxnsPage(1); }}
              className={`px-3 py-1.5 rounded-md transition-all ${
                gatewayFilter === "all"
                  ? "bg-primary text-primary-foreground shadow-sm font-bold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All PG Gateways
            </button>
            <button
              type="button"
              onClick={() => { setGatewayFilter("pg1"); setHoldsPage(1); setTxnsPage(1); }}
              className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                gatewayFilter === "pg1"
                  ? "bg-blue-600 text-white shadow-sm font-bold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" /> CO PG1
            </button>
            <button
              type="button"
              onClick={() => { setGatewayFilter("pg2"); setHoldsPage(1); setTxnsPage(1); }}
              className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                gatewayFilter === "pg2"
                  ? "bg-purple-600 text-white shadow-sm font-bold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Zap className="w-3.5 h-3.5" /> CS PG2
            </button>
          </div>

          <Button variant="outline" size="sm" onClick={refreshAll} className="h-9 gap-1.5 text-xs">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>

          {isAdmin && (
            <Button size="sm" onClick={() => setHoldModalOpen(true)} className="h-9 gap-1.5 text-xs bg-rose-600 hover:bg-rose-700 text-white">
              <Plus className="w-3.5 h-3.5" /> Place PG Hold
            </Button>
          )}
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Available Balance */}
        <Card className="relative overflow-hidden border-primary/20 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
              Net Available Balance
              <Banknote className="w-4 h-4 text-emerald-500" />
            </CardDescription>
            <CardTitle className="text-3xl font-extrabold text-foreground">
              ₹{(summary?.availableForSettlement ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground flex items-center justify-between">
            <span>Main Usable Balance</span>
            <span className="text-emerald-600 font-medium flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> Ready
            </span>
          </CardContent>
        </Card>

        {/* Card 2: Active PG Holds */}
        <Card className="relative overflow-hidden border-rose-500/20 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
              Active PG Holds
              <Lock className="w-4 h-4 text-rose-500" />
            </CardDescription>
            <CardTitle className="text-3xl font-extrabold text-rose-600">
              ₹{(summary?.totalHoldAmount ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground flex items-center justify-between">
            <span>{summary?.activeHoldsCount ?? 0} active hold(s)</span>
            <span className="text-rose-500 text-[11px] font-semibold">T+1 Locked</span>
          </CardContent>
        </Card>

        {/* Card 3: Total PG Settled */}
        <Card className="relative overflow-hidden border-emerald-500/20 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
              Total PG Settled
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </CardDescription>
            <CardTitle className="text-3xl font-extrabold text-emerald-600">
              ₹{(summary?.totalSettledAmount ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground flex items-center justify-between">
            <span>{summary?.completedSettlementsCount ?? 0} holds released</span>
            <span className="text-emerald-600 text-[11px] font-medium">Credited</span>
          </CardContent>
        </Card>

        {/* Card 4: Total PG Pay-in Volume */}
        <Card className="relative overflow-hidden border-purple-500/20 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
              Total PG Collections
              <Zap className="w-4 h-4 text-purple-500" />
            </CardDescription>
            <CardTitle className="text-3xl font-extrabold text-purple-600">
              ₹{(summary?.totalPgVolume ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground flex items-center justify-between">
            <span>{summary?.totalPgCount ?? 0} successful pay-in transactions</span>
            <span className="text-purple-600 text-[11px] font-medium">CO + CS</span>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs Section */}
      <Tabs defaultValue="holds" className="w-full">
        <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-flex bg-muted/60 p-1">
          <TabsTrigger value="holds" className="gap-2 text-xs">
            <ShieldAlert className="w-4 h-4 text-amber-500" />
            Active PG Holds ({filteredHolds.filter(h => h.status === "active").length})
          </TabsTrigger>
          <TabsTrigger value="txns" className="gap-2 text-xs">
            <CreditCard className="w-4 h-4 text-primary" />
            All PG Transactions ({filteredTxns.length})
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Active PG Holds */}
        <TabsContent value="holds" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-lg font-bold flex items-center gap-2">
                    <ShieldAlert className="w-5 h-5 text-amber-500" />
                    PG Settlement Holds &amp; Releases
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
                      PG Txns: <strong>{filteredTxns.length}</strong> (₹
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
                          No PG settlement holds found matching your criteria.
                        </td>
                      </tr>
                    ) : (
                      paginatedHolds.map((h) => {
                        const isPg2 = h.gateway === "pg2";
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
                                className={`text-[10px] font-bold ${
                                  isPg2
                                    ? "bg-purple-500/10 text-purple-600 border-purple-500/30"
                                    : "bg-blue-500/10 text-blue-600 border-blue-500/30"
                                }`}
                              >
                                {isPg2 ? "CS PG2" : "CO PG1"}
                              </Badge>
                            </td>
                            <td className="p-3 text-right font-medium text-muted-foreground">
                              ₹{(h.grossAmount || Number(h.amount)).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </td>
                            <td className="p-3 text-right font-bold text-foreground">
                              +₹{(h.netAmount || Number(h.amount)).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </td>
                            <td className="p-3 text-center">
                              <Badge
                                variant="outline"
                                className={`text-[10px] font-bold ${
                                  h.status === "active"
                                    ? "bg-amber-500/10 text-amber-600 border-amber-500/30"
                                    : "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                                }`}
                              >
                                {h.status === "active" ? "T1 (ON HOLD)" : "T1 (SETTLED)"}
                              </Badge>
                            </td>
                            <td className="p-3 text-center">
                              <Badge
                                variant="outline"
                                className={`text-[10px] uppercase font-bold ${
                                  h.status === "released" || h.txnStatus === "SUCCESS"
                                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                                    : "bg-amber-500/10 text-amber-600 border-amber-500/30"
                                }`}
                              >
                                {h.status === "released" ? "SETTLED" : h.txnStatus || "AUTHORIZED"}
                              </Badge>
                            </td>
                            <td className="p-3 font-mono text-[11px] text-muted-foreground">
                              <div>{h.reference || h.id.slice(0, 8)}</div>
                              <div className="text-[10px] text-muted-foreground/80">
                                {new Date(h.createdAt).toLocaleDateString("en-IN")}
                              </div>
                            </td>
                            <td className="p-3 text-muted-foreground text-[11px]">
                              {h.beneficiary || `${h.gatewayLabel} Wallet`}
                            </td>
                            <td className="p-3 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {h.status === "active" ? (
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

        {/* Tab 2: All PG Transactions */}
        <TabsContent value="txns" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-primary" />
                PG Pay-in Transactions Stream
              </CardTitle>
              <CardDescription>
                Consolidated live pay-in transactions for {gatewayFilter === "all" ? "both CO PG1 and CS PG2" : gatewayFilter === "pg1" ? "CO PG1" : "CS PG2"}.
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
                          No PG transactions found.
                        </td>
                      </tr>
                    ) : (
                      paginatedTxns.map((t) => {
                        const prov = String(t.provider || "").toLowerCase();
                        const isPg2 = prov === "cs_pg2" || prov.includes("chalo");
                        const sType = String(t.settlementType || "T0").toUpperCase();
                        const sStatus = String(t.settlementStatus || "SETTLED").toUpperCase();
                        return (
                          <tr key={t.id} className="hover:bg-muted/30 transition-colors">
                            <td className="p-3 font-mono font-medium text-foreground">
                              {t.clientRefId || t.refId || t.id.slice(0, 8)}
                            </td>
                            <td className="p-3">
                              <Badge
                                variant="outline"
                                className={`text-[10px] font-bold ${
                                  isPg2
                                    ? "bg-purple-500/10 text-purple-600 border-purple-500/30"
                                    : "bg-blue-500/10 text-blue-600 border-blue-500/30"
                                }`}
                              >
                                {isPg2 ? "CS PG2" : "CO PG1"}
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
                                  String(t.status).toLowerCase() === "success" || String(t.status).toLowerCase() === "completed"
                                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                                    : "bg-amber-500/10 text-amber-600 border-amber-500/30"
                                }`}
                              >
                                {t.status || "SUCCESS"}
                              </Badge>
                            </td>
                            <td className="p-3 text-muted-foreground">
                              {t.sender || t.consumer || "Customer"}
                            </td>
                            <td className="p-3 text-muted-foreground whitespace-nowrap">
                              {new Date(t.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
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
      </Tabs>

      {/* Place PG Hold Modal */}
      <Dialog open={holdModalOpen} onOpenChange={setHoldModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-500" />
              Place PG Settlement Hold
            </DialogTitle>
            <DialogDescription>
              Place an administrative T+1 hold on a user's PG collections. Funds will be locked in their T1 balance until released.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handlePlaceHold} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">User UUID / User</Label>
              <Input
                placeholder="User ID or PP UID..."
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
                className="text-xs h-9"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">PG Gateway</Label>
              <Select value={holdGateway} onValueChange={(v: "pg1" | "pg2") => setHoldGateway(v)}>
                <SelectTrigger className="text-xs h-9">
                  <SelectValue placeholder="Select Gateway" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pg1">CO PG1 (Standard Gateway)</SelectItem>
                  <SelectItem value="pg2">CS PG2 (ChaloSafar Gateway)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Hold Amount (₹)</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="e.g. 5000"
                value={holdAmount}
                onChange={(e) => setHoldAmount(e.target.value)}
                className="text-xs h-9"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Reason for Hold</Label>
              <Input
                placeholder="e.g. Risk inspection / Chargeback investigation"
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
                {submittingHold ? "Placing Hold..." : "Confirm & Place Hold"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
