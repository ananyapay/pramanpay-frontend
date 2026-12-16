import { useState, useEffect, useCallback, useMemo } from "react";
import { apiFetch } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TableScrollContainer } from "@/components/ui/table-scroll-container";
import { useToast } from "@/hooks/use-toast";
import {
  RefreshCw, Search, Webhook, Copy, CheckCircle2, ExternalLink,
  CreditCard, ChevronLeft, ChevronRight, Lock, AlertCircle, Code2, Clock
} from "lucide-react";

export interface PosTxnItem {
  id: string;
  txnId: string;
  mid: string | null;
  tid: string | null;
  deviceSerial: string | null;
  amount: string | number;
  currencyCode: string;
  paymentMode: string | null;
  paymentCardType: string | null;
  paymentCardBrand: string | null;
  subType: string | null;
  classification: string | null;
  rrNumber: string | null;
  postingDate: string | null;
  status: string;
  authCode: string | null;
  batchNumber: string | null;
  customerName: string | null;
  customerReceiptUrl: string | null;
  formattedPan: string | null;
  settlementStatus: string | null;
  txnType: string | null;
  creditedAmount: string | number | null;
  chargeAmount: string | number | null;
  netCreditAmount: string | number | null;
  settlementType: string | null;
  walletCredited: boolean;
  source: string;
  createdAt: string;
}

export function PosIntegrationPanel() {
  const { toast } = useToast();
  const { role, isMasterAdmin } = useAuth();
  const isAdminView = role === "admin" || isMasterAdmin;

  // Transactions state
  const [items, setItems] = useState<PosTxnItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const getTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const [startDate, setStartDate] = useState(getTodayStr);
  const [endDate, setEndDate] = useState(getTodayStr);
  const [integrationConfigured, setIntegrationConfigured] = useState(true);

  // Webhook config state
  const [callbackUrl, setCallbackUrl] = useState("");
  const [savedCallbackUrl, setSavedCallbackUrl] = useState("");
  const [accountPassword, setAccountPassword] = useState("");
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [inboundUrls, setInboundUrls] = useState<string[]>([]);
  const [lastStatus, setLastStatus] = useState<number | null>(null);
  const [lastAttemptAt, setLastAttemptAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [showPayloadPreview, setShowPayloadPreview] = useState(false);

  // Stats calculation for 4 summary KPI cards
  const stats = useMemo(() => {
    let totalGross = 0;
    let totalCount = items.length;
    let successGross = 0;
    let successCount = 0;
    let pendingGross = 0;
    let pendingCount = 0;
    let failedGross = 0;
    let failedCount = 0;
    let holdGross = 0;
    let holdCount = 0;

    items.forEach((t) => {
      const amt = Number(t.amount || 0);
      const st = String(t.status || "").toUpperCase();
      const sType = String(t.settlementType || "T0").toUpperCase();
      const sStatus = String(t.settlementStatus || "").toUpperCase();
      const isHold = sType === "T1" && sStatus !== "SETTLED";

      totalGross += amt;

      if (st === "SUCCESS") {
        successGross += amt;
        successCount++;
        if (isHold) {
          holdGross += amt;
          holdCount++;
        }
      } else if (st === "PENDING" || st === "INITIATED") {
        pendingGross += amt;
        pendingCount++;
      } else if (st === "FAILED" || st === "REJECTED" || st === "FAILURE") {
        failedGross += amt;
        failedCount++;
      }
    });

    return {
      totalGross,
      totalCount,
      successGross,
      successCount,
      pendingGross,
      pendingCount,
      failedGross,
      failedCount,
      holdGross,
      holdCount,
    };
  }, [items]);

  const exportExcel = () => {
    if (items.length === 0) {
      toast({ title: "No transactions to export" });
      return;
    }
    const headers = [
      "DATE & TIME",
      "TRANSACTION ID",
      "TID / MID",
      "RRN / AUTH",
      "SETTLEMENT TYPE",
      "CARD",
      "SUBTYPE",
      "GROSS AMOUNT (₹)",
      "MDR CHARGE (₹)",
      "MDR %",
      "NET AMOUNT (₹)",
      "STATUS",
      "RECEIPT"
    ];

    const rows = items.map((t) => {
      const gross = Number(t.amount || 0);
      const fee = Number(t.chargeAmount || 0);
      const mdrPct = gross > 0 && fee > 0 ? ((fee / gross) * 100).toFixed(2) + "%" : "0.00%";
      const net = Number(t.netCreditAmount || t.creditedAmount || (gross - fee));
      const isT1 = String(t.settlementType || "T0").toUpperCase() === "T1";
      const sStatus = String(t.settlementStatus || "").toUpperCase();
      const isHold = isT1 && sStatus !== "SETTLED";

      return [
        new Date(t.postingDate || t.createdAt).toLocaleString("en-IN"),
        t.txnId,
        `${t.tid || "—"} / ${t.mid || "—"}`,
        `${t.rrNumber || "—"} / ${t.authCode || "—"}`,
        isHold ? "T1 (ON HOLD)" : `${isT1 ? "T1" : "T0"} (SETTLED)`,
        [t.paymentCardBrand, t.paymentCardType || t.paymentMode].filter(Boolean).join(" · ") || "CARD",
        t.subType || t.classification || "Consumer",
        gross.toFixed(2),
        fee.toFixed(2),
        mdrPct,
        net.toFixed(2),
        t.status,
        t.customerReceiptUrl || "—"
      ];
    });

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `POS_Transactions_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const loadTransactions = useCallback(async (targetPage = page) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        limit: String(limit),
      });
      if (statusFilter && statusFilter !== "ALL") qs.set("status", statusFilter);
      if (search.trim()) qs.set("search", search.trim());
      if (startDate) qs.set("start_date", startDate);
      if (endDate) qs.set("end_date", endDate);

      const res = await apiFetch(`/pos/transactions?${qs.toString()}`);
      if (res?.success) {
        setItems(res.data?.items || []);
        setTotalItems(res.data?.pagination?.totalItems || 0);
        setTotalPages(res.data?.pagination?.totalPages || 1);
        setIntegrationConfigured(Boolean(res.meta?.integrationConfigured));
      }
    } catch (err: any) {
      toast({
        title: "Failed to load POS transactions",
        description: err?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [page, limit, statusFilter, search, startDate, endDate, toast]);

  const loadWebhookConfig = useCallback(async () => {
    try {
      const res = await apiFetch("/pos/webhook-config");
      if (res?.success) {
        setCallbackUrl(res.callbackUrl || "");
        setSavedCallbackUrl(res.callbackUrl || "");
        setInboundUrls(res.inboundWebhookUrls || []);
        setLastStatus(res.lastStatus ?? null);
        setLastAttemptAt(res.lastAttemptAt ?? null);
        setLastError(res.lastError ?? null);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    loadTransactions(page);
  }, [loadTransactions, page]);

  useEffect(() => {
    if (isAdminView) {
      loadWebhookConfig();
    }
  }, [isAdminView, loadWebhookConfig]);

  const handleSyncUpstream = async () => {
    setSyncing(true);
    try {
      const res = await apiFetch("/pos/transactions/sync", {
        method: "POST",
        body: JSON.stringify({
          page: 1,
          limit,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          status: statusFilter !== "ALL" ? statusFilter : undefined,
        }),
      });
      if (res?.success) {
        const count = Array.isArray(res.data?.items) ? res.data.items.length : 0;
        toast({
          title: "POS Sync Complete",
          description: `Synced ${count} transaction(s) from POS gateway.`,
        });
        setPage(1);
        await loadTransactions(1);
      }
    } catch (err: any) {
      toast({
        title: "POS Sync Failed",
        description: err?.message || "Could not sync POS transactions.",
        variant: "destructive",
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountPassword) {
      toast({
        title: "Password Required",
        description: "Enter your account password to update or clear the callback URL.",
        variant: "destructive",
      });
      return;
    }
    setSavingWebhook(true);
    try {
      const res = await apiFetch("/pos/webhook-config", {
        method: "POST",
        body: JSON.stringify({
          callbackUrl: callbackUrl.trim(),
          password: accountPassword,
        }),
      });
      if (res?.success) {
        setSavedCallbackUrl(res.callbackUrl || "");
        setAccountPassword("");
        toast({
          title: "Callback Updated",
          description: res.message || "Callback configuration saved.",
        });
        loadWebhookConfig();
      }
    } catch (err: any) {
      toast({
        title: "Update Failed",
        description: err?.message || "Could not save callback URL.",
        variant: "destructive",
      });
    } finally {
      setSavingWebhook(false);
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied", description: text });
  };

  return (
    <div className="space-y-6">
      {!integrationConfigured && isAdminView && (
        <div className="flex items-start gap-3 p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">POS Upstream Credentials Not Configured</p>
            <p className="opacity-90 mt-0.5">
              Set <code className="font-mono">POS_CLIENT_ID</code> and <code className="font-mono">POS_CLIENT_PASSWORD</code> in backend environment to enable live gateway transaction sync.
            </p>
          </div>
        </div>
      )}

      {/* TRANSACTIONS FILTER + SYNC BAR */}
      <Card className="border border-border/80 shadow-sm bg-card">
        <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-primary" />
              POS Transactions
            </CardTitle>
            <CardDescription className="text-xs">
              Track POS terminal transactions, monitor payment statuses, review MDR charges, and track T0/T1 wallet settlements.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={exportExcel}
              className="text-xs font-semibold h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs"
            >
              Export Excel
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleSyncUpstream}
              disabled={syncing}
              className="text-xs font-semibold h-9 rounded-lg"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Syncing..." : "Sync"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* POS 4 Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl p-4 bg-card border border-border shadow-xs flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-300">
                <CreditCard className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">TOTAL TRANSACTIONS</p>
                <p className="text-xl font-extrabold text-foreground tracking-tight font-mono">
                  ₹{stats.totalGross.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p className="text-[11px] text-muted-foreground font-medium mt-0.5">
                  {stats.totalCount} record(s)
                </p>
              </div>
            </div>

            <div className="rounded-2xl p-4 bg-emerald-500/10 border border-emerald-500/20 shadow-xs flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">SUCCESS</p>
                <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight font-mono">
                  ₹{stats.successGross.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <div className="text-[11px] text-muted-foreground font-medium mt-0.5">
                  <span>{stats.successCount} record(s)</span>
                  {stats.holdCount > 0 && (
                    <span className="block text-amber-600 dark:text-amber-400 font-semibold">
                      Hold: ₹{stats.holdGross.toLocaleString("en-IN", { minimumFractionDigits: 2 })} ({stats.holdCount} hold)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-2xl p-4 bg-amber-500/10 border border-amber-500/20 shadow-xs flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">PENDING</p>
                <p className="text-xl font-extrabold text-amber-600 dark:text-amber-400 tracking-tight font-mono">
                  {stats.pendingCount > 0
                    ? `₹${stats.pendingGross.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
                    : "0"}
                </p>
                <p className="text-[11px] text-muted-foreground font-medium mt-0.5">
                  {stats.pendingCount > 0 ? `${stats.pendingCount} record(s)` : "Awaiting authorization"}
                </p>
              </div>
            </div>

            <div className="rounded-2xl p-4 bg-rose-500/10 border border-rose-500/20 shadow-xs flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider">FAILED</p>
                <p className="text-xl font-extrabold text-rose-600 dark:text-rose-400 tracking-tight font-mono">
                  {stats.failedCount > 0
                    ? `₹${stats.failedGross.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
                    : "0"}
                </p>
                <p className="text-[11px] text-muted-foreground font-medium mt-0.5">
                  {stats.failedCount > 0 ? `${stats.failedCount} record(s)` : "Failed transactions"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 pt-1">
            <div className="relative flex-1">
              <Label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
                Txn ID / TID / MID / RRN
              </Label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search Txn ID, TID, MID, RRN..."
                  className="pl-8 h-9 text-xs"
                />
              </div>
            </div>

            <div className="w-full sm:w-44">
              <Label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
                Status
              </Label>
              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  setStatusFilter(val);
                }}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  <SelectItem value="SUCCESS">SUCCESS</SelectItem>
                  <SelectItem value="PENDING">PENDING</SelectItem>
                  <SelectItem value="FAILED">FAILED</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="w-full sm:w-36">
              <Label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
                From Date
              </Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="w-full sm:w-36">
              <Label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
                To Date
              </Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5 self-end">
              <Button
                size="sm"
                onClick={() => {
                  setPage(1);
                  loadTransactions(1);
                }}
                className="h-9 px-4 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs"
              >
                Apply
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("ALL");
                  setStartDate(getTodayStr());
                  setEndDate(getTodayStr());
                  setPage(1);
                  loadTransactions(1);
                }}
                className="h-9 px-3 text-xs font-semibold"
              >
                Clear
              </Button>
            </div>
          </div>

          <TableScrollContainer className="border rounded-xl border-border/70">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/50 text-muted-foreground uppercase text-[10px] font-bold border-b border-border">
                <tr>
                  <th className="px-3.5 py-2.5">DATE &amp; TIME</th>
                  <th className="px-3.5 py-2.5">TRANSACTION ID</th>
                  <th className="px-3.5 py-2.5">TID / MID</th>
                  <th className="px-3.5 py-2.5">RRN / AUTH</th>
                  <th className="px-3.5 py-2.5">SETTLEMENT TYPE</th>
                  <th className="px-3.5 py-2.5">CARD</th>
                  <th className="px-3.5 py-2.5">SUBTYPE</th>
                  <th className="px-3.5 py-2.5 text-right">GROSS AMOUNT</th>
                  <th className="px-3.5 py-2.5 text-right">MDR CHARGE</th>
                  <th className="px-3.5 py-2.5 text-right">MDR %</th>
                  <th className="px-3.5 py-2.5 text-right">NET AMOUNT</th>
                  <th className="px-3.5 py-2.5 text-center">STATUS</th>
                  <th className="px-3.5 py-2.5 text-center">RECEIPT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {loading ? (
                  <tr>
                    <td colSpan={13} className="text-center py-10 text-muted-foreground">
                      Loading POS transactions...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="text-center py-10 text-muted-foreground">
                      No POS transactions found. Click <b>Sync POS Transactions</b> or wait for incoming POS webhooks.
                    </td>
                  </tr>
                ) : (
                  items.map((t) => {
                    const gross = Number(t.amount || 0);
                    const fee = Number(t.chargeAmount || 0);
                    const mdrPct = gross > 0 && fee > 0 ? ((fee / gross) * 100).toFixed(2) + "%" : "0.00%";
                    const net = Number(t.netCreditAmount || t.creditedAmount || (gross - fee));
                    const isT1 = String(t.settlementType || "T0").toUpperCase() === "T1";
                    const sStatus = String(t.settlementStatus || "").toUpperCase();
                    const isHold = isT1 && sStatus !== "SETTLED";
                    const cardDisplay = [t.paymentCardBrand, t.paymentCardType || t.paymentMode].filter(Boolean).join(" · ") || "CARD";
                    const subType = t.subType || t.classification || "Consumer";

                    return (
                      <tr key={t.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-3.5 py-3 text-muted-foreground whitespace-nowrap">
                          {new Date(t.postingDate || t.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                        </td>
                        <td className="px-3.5 py-3 font-mono font-bold text-foreground">
                          {t.txnId}
                        </td>
                        <td className="px-3.5 py-3 font-mono text-[11px] whitespace-nowrap">
                          {t.tid || "—"} / {t.mid || "—"}
                        </td>
                        <td className="px-3.5 py-3 font-mono text-[11px] whitespace-nowrap">
                          {t.rrNumber || "—"} / {t.authCode || "—"}
                        </td>
                        <td className="px-3.5 py-3">
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                              isHold
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
                                : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                            }`}
                          >
                            {isT1 ? "T1" : "T0"} {isHold ? "(ON HOLD)" : "(SETTLED)"}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 font-semibold text-foreground whitespace-nowrap">
                          {cardDisplay}
                        </td>
                        <td className="px-3.5 py-3 text-muted-foreground">
                          {subType}
                        </td>
                        <td className="px-3.5 py-3 text-right font-bold text-foreground whitespace-nowrap">
                          ₹{gross.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-3.5 py-3 text-right font-mono text-amber-600 dark:text-amber-400 whitespace-nowrap">
                          ₹{fee.toFixed(2)}
                        </td>
                        <td className="px-3.5 py-3 text-right font-mono text-muted-foreground whitespace-nowrap">
                          {mdrPct}
                        </td>
                        <td className="px-3.5 py-3 text-right font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          ₹{net.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-3.5 py-3 text-center">
                          <Badge
                            variant={t.status === "SUCCESS" ? "default" : t.status === "FAILED" ? "destructive" : "secondary"}
                            className="text-[10px]"
                          >
                            {t.status}
                          </Badge>
                        </td>
                        <td className="px-3.5 py-3 text-center">
                          {t.customerReceiptUrl ? (
                            <a
                              href={t.customerReceiptUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-primary hover:underline font-semibold"
                            >
                              Receipt <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </TableScrollContainer>

          <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
            <div className="flex items-center gap-2">
              <span>Rows:</span>
              <Select
                value={String(limit)}
                onValueChange={(v) => {
                  setLimit(Number(v));
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-7 w-16 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="20">20</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <span>
                Page {page} of {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* API CALLBACK WEBHOOK CONFIGURATION (Hidden as requested) */}
      {false && isAdminView && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border border-border/80 shadow-sm bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Webhook className="w-4 h-4 text-primary" />
              API Callback Webhook
            </CardTitle>
            <CardDescription className="text-xs">
              Configure your Customer Callback URL where processed POS transaction payloads are delivered.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-3 rounded-lg bg-muted/40 border border-border/70 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-muted-foreground">Current Callback URL</span>
                <Badge variant={savedCallbackUrl ? "default" : "secondary"} className="text-[10px]">
                  {savedCallbackUrl ? "Configured" : "Not set"}
                </Badge>
              </div>
              {savedCallbackUrl && (
                <p className="font-mono text-[11px] break-all text-foreground">{savedCallbackUrl}</p>
              )}
              {lastAttemptAt && (
                <p className="text-[10px] text-muted-foreground">
                  Last attempt: {new Date(lastAttemptAt).toLocaleString("en-IN")} · Status: {lastStatus ?? "—"}
                  {lastError ? ` · Error: ${lastError}` : ""}
                </p>
              )}
            </div>

            <form onSubmit={handleSaveWebhook} className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Customer Callback URL (POS/QR)</Label>
                <Input
                  value={callbackUrl}
                  onChange={(e) => setCallbackUrl(e.target.value)}
                  placeholder="https://your-domain.com/transaction-callback"
                  className="h-9 text-xs font-mono"
                />
                <p className="text-[10px] text-muted-foreground">
                  Leaving the field empty and saving will clear the callback.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold flex items-center gap-1.5">
                  <Lock className="w-3 h-3 text-muted-foreground" /> Account Password *
                </Label>
                <Input
                  type="password"
                  value={accountPassword}
                  onChange={(e) => setAccountPassword(e.target.value)}
                  placeholder="Enter your account password to confirm"
                  className="h-9 text-xs"
                />
              </div>

              <Button type="submit" size="sm" disabled={savingWebhook} className="w-full h-9 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                {savingWebhook ? "Saving..." : "Save Configuration"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border border-border/80 shadow-sm bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Code2 className="w-4 h-4 text-primary" />
              Inbound Webhook &amp; Payload Spec
            </CardTitle>
            <CardDescription className="text-xs">
              Configure these PramanPay endpoints on your POS switch to receive real-time callbacks.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {inboundUrls.map((url) => (
              <div key={url} className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-muted/40 border border-border/70">
                <span className="font-mono text-[11px] truncate text-foreground">{url}</span>
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs shrink-0" onClick={() => copyText(url)}>
                  <Copy className="w-3.5 h-3.5 mr-1" /> Copy
                </Button>
              </div>
            ))}

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full h-8 text-xs"
              onClick={() => setShowPayloadPreview((v) => !v)}
            >
              {showPayloadPreview ? "Hide Callback Payload Preview" : "Show Callback Payload Preview"}
            </Button>

            {showPayloadPreview && (
              <pre className="p-3 rounded-lg bg-muted/70 border border-border text-[10px] font-mono overflow-x-auto max-h-56 text-foreground">
{`{
  "txnId": "240318123456",
  "mid": "MID12345",
  "tid": "TID12345",
  "amount": 1000,
  "currencyCode": "INR",
  "paymentMode": "CARD",
  "paymentCardType": "Credit",
  "paymentCardBrand": "VISA",
  "subType": "Consumer",
  "classification": "Classic",
  "rrNumber": "123456789012",
  "deviceSerial": "SN001",
  "postingDate": "2026-03-18T10:20:30.000Z",
  "status": "SUCCESS",
  "authCode": "ABC123",
  "batchNumber": "B001",
  "customerName": "John Doe",
  "customerReceiptUrl": "https://example.com/receipt",
  "formattedPan": "4111XXXXXXXX1111",
  "settlementStatus": "SETTLED",
  "txnType": "SALE",
  "creditedAmount": 985,
  "holdWalletBalanceAfter": 985,
  "walletBalanceAfter": 15230
}`}
              </pre>
            )}
          </CardContent>
        </Card>
      </div>
      )}
    </div>
  );
}
