import { useState, useEffect, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  Wallet, ArrowUpRight, ArrowDownRight, Plus, Clock,
  CheckCircle2, Send, ArrowDownLeft, RefreshCw, CreditCard, Download, Lock, Building2,
  Check, ChevronsUpDown, Search, QrCode
} from "lucide-react";
import { SearchableCombobox, type ComboboxOption, type ComboboxSuggestion } from "@/components/ui/searchable-combobox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useToast } from "@/hooks/use-toast";
import { downloadCSV, downloadExcel } from "@/lib/csv-export";
import { apiFetch } from "@/services/api";
import { TPinDialog } from "@/components/TPinDialog";
import { cn } from "@/lib/utils";
import { TableScrollContainer } from "@/components/ui/table-scroll-container";
type AppRole = "admin" | "super_distributor" | "master_distributor" | "distributor" | "retailer";

const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Admin",
  super_distributor: "Super Distributor",
  master_distributor: "Master Distributor",
  distributor: "Distributor",
  retailer: "Retailer",
};

interface WalletData {
  balance: number;
  e_wallet_balance?: number;
  eWalletBalance?: number;
  t1HoldBalance?: number;
  t1Balance?: number;
  adminHoldBalance?: number;
}

interface TxnRow {
  id: string;
  from_user_id: string | null;
  to_user_id: string;
  amount: number;
  type: string;
  description: string | null;
  from_balance_after: number | null;
  to_balance_after: number;
  created_at: string;
  cardClassification?: string;
  mdrDisplay?: string;
  openingBalance?: number;
  closingBalance?: number;
  opening_balance?: number;
  closing_balance?: number;
  direction?: string;
  isCredit?: boolean;
  is_credit?: boolean;
}

interface DownlineUser {
  user_id: string;
  full_name: string;
  role: AppRole;
}

interface QrSummaryData {
  totalCollections: number;
  totalCount: number;
  todayCollections: number;
  todayCount: number;
  requests: any[];
}

export function isWalletCredit(t: any, currentUserId?: string): boolean {
  const typeStr = String(t.type || t.serviceType || t.service_type || "").toLowerCase().trim();
  const descStr = String(t.description || "").toLowerCase().trim();

  // Explicit collection / pay-in types are always credits/inflows
  if (
    typeStr.includes("payin") ||
    typeStr.includes("collection") ||
    typeStr === "pos" ||
    typeStr === "pg" ||
    typeStr === "co_pg1" ||
    typeStr === "cs_pg2" ||
    typeStr.includes("qr_fund") ||
    typeStr === "upi_qr"
  ) {
    return true;
  }

  if (t.isCredit !== undefined) return Boolean(t.isCredit);
  if (t.is_credit !== undefined) return Boolean(t.is_credit);
  if (t.direction === "out") return false;
  if (t.direction === "in") return true;

  const rawAmt = Number(t.amount || 0);

  const DEBIT_TYPES = [
    "payout_transfer", "payout", "payout_debit", "payout_fee",
    "bbps_bill_payment", "bbps_payment", "bbps_debit", "bbps",
    "bbps_ab_payment", "bbps_ab", "bbpsab",
    "cc_bill_payment", "cc_bill_debit", "cc_payment", "ccbill",
    "penny_drop", "penny_drop_verification", "account_verification",
    "admin_debit", "debit", "fund_deduct", "fund_debit", "manual_debit",
    "recharge", "recharge_payment", "dmt_transfer", "dmt_payment",
    "withdrawal", "bank_withdrawal",
    "admin_debit", "admin_qr_debit",
    "admin_wallet_hold", "settlement_overpayment_debit"
  ];
  if (DEBIT_TYPES.includes(typeStr)) return false;

  const CREDIT_TYPES = [
    "admin_wallet_unhold",
    "admin_credit", "admin_qr_credit",
    "qr_fund_credit", "qr_fund", "upi_qr", "upi-qr", "qr", "qr_load", "qr_credit",
    "pg_payin_collection", "pg_payin_t1_hold", "pg", "payin", "pg_credit",
    "pos_collection", "pos_t1_hold", "pos", "pos_credit",
    "t1_auto_settlement", "t1_settlement",
    "top_up", "admin_top_up", "admin_credit", "deposit", "credit", "fund_credit",
    "refund", "payout_refund", "bbps_refund", "cc_bill_refund",
    "commission", "aeps_credit"
  ];
  if (CREDIT_TYPES.includes(typeStr)) return true;

  if (
    descStr.startsWith("payout to") ||
    descStr.includes("payout") ||
    descStr.includes("bill payment") ||
    descStr.includes("penny drop") ||
    descStr.includes("debit") ||
    descStr.includes("deducted")
  ) {
    return false;
  }
  if (
    descStr.includes("pay-in") ||
    descStr.includes("collection") ||
    descStr.includes("approved") ||
    descStr.includes("credited") ||
    descStr.includes("top-up") ||
    descStr.includes("refund") ||
    descStr.includes("settlement")
  ) {
    return true;
  }

  const fromId = t.from_user_id || t.fromUserId;
  const toId = t.to_user_id || t.toUserId;
  if (currentUserId) {
    if (fromId === currentUserId && toId !== currentUserId) return false;
    if (toId === currentUserId && fromId && fromId !== currentUserId) return true;
  }

  return false;
}

export function resolveWalletServiceLabel(typeStr?: string, descStr?: string): string {
  const t = String(typeStr || "").toLowerCase().trim();
  const d = String(descStr || "").toLowerCase().trim();

  if (t.includes("t1_auto_settlement") || t.includes("t1_settlement") || d.includes("t+1 daily") || d.includes("auto-settlement")) {
    return "T+1 Daily Settlement";
  }
  if (t === "admin_wallet_hold" || d.includes("admin hold") || d.includes("placed on hold by admin")) {
    return "Admin Wallet Hold";
  }
  if (t === "admin_wallet_unhold" || d.includes("admin unhold") || d.includes("released by admin")) {
    return "Admin Wallet Unhold";
  }
  if (t === "admin_credit" || d.includes("manual admin credit") || (t.includes("admin") && t.includes("credit"))) {
    return "Admin Manual Credit";
  }
  if (t === "admin_debit" || d.includes("manual admin debit") || (t.includes("admin") && t.includes("debit"))) {
    return "Admin Manual Debit";
  }
  if (t === "admin_qr_credit" || d.includes("qr wallet") && d.includes("credit")) {
    return "Admin QR Credit";
  }
  if (t === "admin_qr_debit" || d.includes("qr wallet") && d.includes("debit")) {
    return "Admin QR Debit";
  }
  if (t === "settlement_overpayment_debit" || d.includes("audit reversal") || d.includes("overpayment")) {
    return "Settlement Audit Reversal";
  }
  if (t.includes("payout") || d.startsWith("payout to") || d.includes("payout transfer")) {
    return "Payout Transfer";
  }
  if (t.includes("penny_drop") || d.includes("penny drop")) {
    return "Penny Drop Verification";
  }
  if (
    t.includes("bbps_ab") ||
    d.includes("bbps ab") ||
    d.includes("bbps_ab") ||
    d.includes("bbps-ab") ||
    d.includes("abheepay") ||
    d.includes("bbpsab")
  ) {
    return "Bharat Connect (BBPS AB)";
  }
  if (t.includes("bbps") || d.includes("bbps")) {
    return "Bharat Connect (BBPS QR)";
  }
  if (t.includes("cc_bill") || d.includes("credit card bill")) {
    return "Credit Card Bill Pay";
  }
  if (t.includes("qr") || d.includes("upi qr")) {
    return "UPI QR Pay";
  }
  if (t.includes("pg") || d.includes("payment gateway") || d.includes("pg pay-in")) {
    return "Payment Gateway (PG)";
  }
  if (t.includes("pos") || d.includes("pos collection")) {
    return "POS Terminal";
  }
  if (t.includes("top_up") || d.includes("top-up") || d.includes("admin credit")) {
    return "Fund Top-up";
  }
  if (t.includes("deposit") || d.includes("deposit")) {
    return "Bank Deposit";
  }
  if (t.includes("transfer") || d.includes("fund transfer")) {
    return "Fund Transfer";
  }
  if (t.includes("recharge")) {
    return "Mobile / DTH Recharge";
  }
  if (t.includes("dmt")) {
    return "DMT Money Transfer";
  }
  if (t.includes("aeps")) {
    return "AePS Banking";
  }
  if (t.includes("refund")) {
    return "Refund Credit";
  }
  if (t) {
    return t.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return "General Wallet";
}

export function isCardBrandBadge(str: string): boolean {
  return /RUPAY|VISA|MASTERCARD|AMEX|DINERS|UPI QR|CARD/i.test(str);
}

export default function DashboardWallet() {
  const { user, role, adminHoldBalance: authAdminHold, t1HoldBalance: authT1Hold } = useAuth();
  const { toast } = useToast();
  const isAdmin = role === "admin";
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [transactions, setTransactions] = useState<TxnRow[]>([]);
  const [qrSummary, setQrSummary] = useState<QrSummaryData>({
    totalCollections: 0,
    totalCount: 0,
    todayCollections: 0,
    todayCount: 0,
    requests: [],
  });
  const [qrReportModalOpen, setQrReportModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [downlineUsers, setDownlineUsers] = useState<DownlineUser[]>([]);

  // Dialog states
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [pgOpen, setPgOpen] = useState(false);
  const [bankDepositOpen, setBankDepositOpen] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Top-up form (admin only)
  const [topUpTarget, setTopUpTarget] = useState("");
  const [topUpAmount, setTopUpAmount] = useState("");
  const [topUpDesc, setTopUpDesc] = useState("");
  const [allUsers, setAllUsers] = useState<DownlineUser[]>([]);

  const topUpUserOptions: ComboboxOption[] = useMemo(() => {
    return allUsers.map((u) => ({
      value: u.user_id,
      label: `${u.full_name} (${ROLE_LABELS[u.role as AppRole] || u.role})`,
      sublabel: `User ID: ${u.user_id.slice(0, 8)}...`,
      badge: (ROLE_LABELS[u.role as AppRole] || u.role)?.toUpperCase(),
      searchTerms: [u.full_name, u.role, u.user_id],
    }));
  }, [allUsers]);

  const topUpUserSuggestions: ComboboxSuggestion[] = useMemo(() => {
    return allUsers.slice(0, 4).map((u) => ({
      value: u.user_id,
      label: u.full_name,
      shortName: (u.full_name || "U").split(" ")[0],
    }));
  }, [allUsers]);

  // Transfer form
  const [transferTarget, setTransferTarget] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferDesc, setTransferDesc] = useState("");
  const [tpinOpen, setTpinOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // PG form
  const [pgAmount, setPgAmount] = useState("");

  // Bank deposit form (admin self top-up)
  const [bankAmount, setBankAmount] = useState("");
  const [bankRef, setBankRef] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankDesc, setBankDesc] = useState("");
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState("all");
  const [ledgerServiceFilter, setLedgerServiceFilter] = useState("all");
  const [ledgerSearch, setLedgerSearch] = useState("");

  const fetchWallet = useCallback(async () => {
    try {
      const data = await apiFetch("/wallet");
      if (data) {
        setWallet({
          balance: data.balance,
          e_wallet_balance: data.eWalletBalance,
          eWalletBalance: data.eWalletBalance,
          t1HoldBalance: data.t1HoldBalance,
          t1Balance: data.t1HoldBalance ?? data.t1Balance,
          adminHoldBalance: data.adminHoldBalance,
        });
      }
    } catch (err) {
      console.error("Error fetching wallet:", err);
    }
  }, []);

  const fetchTransactions = useCallback(async () => {
    try {
      const data = await apiFetch("/wallet/transactions");
      if (Array.isArray(data)) {
        setTransactions(data.map((t: any) => ({
          ...t,
          from_user_id: t.fromUserId || t.from_user_id,
          to_user_id: t.toUserId || t.to_user_id,
          from_balance_after: t.fromBalanceAfter ?? t.from_balance_after,
          to_balance_after: t.toBalanceAfter ?? t.to_balance_after,
          created_at: t.createdAt || t.created_at,
        })));
      }
    } catch (err) {
      console.error("Error fetching transactions:", err);
    }
  }, []);

  const fetchQrSummary = useCallback(async () => {
    try {
      const res = await apiFetch("/qr/summary");
      if (res && res.success) {
        setQrSummary({
          totalCollections: Number(res.totalCollections || 0),
          totalCount: Number(res.totalCount || 0),
          todayCollections: Number(res.todayCollections || 0),
          todayCount: Number(res.todayCount || 0),
          requests: Array.isArray(res.requests) ? res.requests : [],
        });
      }
    } catch (err) {
      console.warn("Error fetching QR summary:", err);
    }
  }, []);

  const fetchDownlineUsers = useCallback(async () => {
    try {
      const data = await apiFetch("/users/downline");
      if (data) {
        setAllUsers(data);
        setDownlineUsers(data); // Backend already filters for downline
      }
    } catch (err) {
      console.error("Error fetching downline users:", err);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await Promise.all([fetchWallet(), fetchTransactions(), fetchQrSummary(), fetchDownlineUsers()]);
      setLoading(false);
    };
    load();

    // Auto-refresh wallet data periodically and on window focus
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchWallet();
        fetchTransactions();
        fetchQrSummary();
      }
    }, 20000);

    const handleFocus = () => {
      if (document.visibilityState === "visible") {
        fetchWallet();
        fetchTransactions();
        fetchQrSummary();
      }
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [fetchWallet, fetchTransactions, fetchQrSummary, fetchDownlineUsers]);

  // Realtime removed, switching to refresh after actions

  const handleTopUp = async () => {
    console.log(`[Wallet UI] Admin Top-up click. Target: ${topUpTarget}, Amount: ${topUpAmount}`);
    if (!topUpTarget || !topUpAmount || parseFloat(topUpAmount) <= 0) {
      console.warn(`[Wallet UI] Validation failed for top-up`);
      toast({ title: "Invalid input", description: "Select user and enter a valid amount.", variant: "destructive" });
      return;
    }
    setProcessing(true);
    try {
      console.log(`[Wallet UI] Calling POST /wallet/top-up for user ${topUpTarget}`);
      await apiFetch("/wallet/top-up", {
        method: "POST",
        body: JSON.stringify({ to_user_id: topUpTarget, amount: parseFloat(topUpAmount), description: topUpDesc || "Admin top-up" }),
      });
      toast({ title: "Top-up successful", description: `₹${parseFloat(topUpAmount).toLocaleString("en-IN")} added.` });
      setTopUpOpen(false);
      setTopUpTarget(""); setTopUpAmount(""); setTopUpDesc("");
      fetchWallet(); fetchTransactions();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  const handleTransferClick = () => {
    if (!transferTarget || !transferAmount || parseFloat(transferAmount) <= 0) {
      toast({ title: "Invalid input", description: "Select user and enter a valid amount.", variant: "destructive" });
      return;
    }
    setTpinOpen(true);
  };

  const processTransfer = async () => {
    setProcessing(true);
    try {
      console.log(`[Wallet UI] Calling POST /wallet/transfer to user ${transferTarget}`);
      await apiFetch("/wallet/transfer", {
        method: "POST",
        body: JSON.stringify({ to_user_id: transferTarget, amount: parseFloat(transferAmount), description: transferDesc || "Fund transfer" }),
      });
      toast({ title: "Transfer successful", description: `₹${parseFloat(transferAmount).toLocaleString("en-IN")} transferred.` });
      setTransferOpen(false);
      setTransferTarget(""); setTransferAmount(""); setTransferDesc("");
      fetchWallet(); fetchTransactions();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  const handlePGPayment = async () => {
    console.log(`[Wallet UI] PG Add Fund click. Amount: ${pgAmount}`);
    const amt = parseFloat(pgAmount);
    if (!amt || amt <= 0) {
      console.warn(`[Wallet UI] Validation failed for PG payment`);
      toast({ title: "Invalid amount", variant: "destructive" });
      return;
    }
    setProcessing(true);
    try {
      console.log(`[Wallet UI] Calling POST /wallet/pg-add`);
      await apiFetch("/wallet/pg-add", {
        method: "POST",
        body: JSON.stringify({ amount: amt }),
      });
      toast({ title: "Payment Successful!", description: `₹${amt.toLocaleString("en-IN")} added to your Main Wallet via PG.` });
      setPgOpen(false);
      setPgAmount("");
      fetchWallet(); fetchTransactions();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  const handleBankDeposit = async () => {
    console.log(`[Wallet UI] Bank Deposit click. Amount: ${bankAmount}, Ref: ${bankRef}`);
    const amt = parseFloat(bankAmount);
    if (!amt || amt <= 0 || !bankRef.trim()) {
      console.warn(`[Wallet UI] Validation failed for bank deposit`);
      toast({ title: "Invalid input", description: "Enter a valid amount and bank reference.", variant: "destructive" });
      return;
    }
    setProcessing(true);
    try {
      console.log(`[Wallet UI] Calling POST /wallet/bank-topup`);
      await apiFetch("/wallet/bank-topup", {
        method: "POST",
        body: JSON.stringify({ amount: amt, bank_reference: bankRef.trim(), bank_name: bankName.trim(), description: bankDesc.trim() }),
      });
      toast({ title: "Bank Deposit Recorded", description: `₹${amt.toLocaleString("en-IN")} added to your wallet.` });
      setBankDepositOpen(false);
      setBankAmount(""); setBankRef(""); setBankName(""); setBankDesc("");
      fetchWallet(); fetchTransactions();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  const handleExportLedger = (format: "excel" | "csv" = "excel") => {
    const dataToExport = filteredLedger.length > 0 ? filteredLedger : transactions;
    if (!dataToExport.length) {
      toast({ title: "No data to export", variant: "destructive" });
      return;
    }
    const exportRows = dataToExport.map((t) => {
      const isCredit = isWalletCredit(t, user?.id);
      const absAmt = Math.abs(Number(t.amount || 0));
      const hasOpening = t.openingBalance != null || t.opening_balance != null;
      const hasClosing = t.closingBalance != null || t.closing_balance != null;
      const closingBal = hasClosing
        ? Number(t.closingBalance ?? t.closing_balance)
        : (isCredit
          ? Number(t.to_balance_after ?? t.toBalanceAfter ?? 0)
          : Number(t.from_balance_after ?? t.fromBalanceAfter ?? t.to_balance_after ?? t.toBalanceAfter ?? 0));
      const isHoldEntry = t.type === "pos_t1_hold" || t.type === "pg_payin_t1_hold";
      const openingBal = hasOpening
        ? Number(t.openingBalance ?? t.opening_balance)
        : isHoldEntry
          ? closingBal
          : (isCredit ? Math.max(0, closingBal - absAmt) : closingBal + absAmt);
      const cleanCard = (t.cardClassification || "-")
        .replace(/[\u2022\u2023\u25E6\u2043\u2219]/g, "*")
        .replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D—–]/g, "-");
      return {
        Type: isCredit ? "Credit" : "Debit",
        Card_Classification: cleanCard,
        Opening_Balance: openingBal.toFixed(2),
        Amount: `${isCredit ? "+" : "-"}${absAmt.toFixed(2)}`,
        Closing_Balance: closingBal.toFixed(2),
        Direction: isCredit ? "Credit" : "Debit",
        Status: "Success",
        Description: (t.description || "").replace(/₹/g, "").replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D—–]/g, "-"),
        Date: new Date(t.created_at || t.createdAt || Date.now()).toLocaleString("en-IN"),
      };
    });

    const fileBase = `wallet_ledger_${ledgerServiceFilter}_${new Date().toISOString().slice(0, 10)}`;
    if (format === "excel") {
      downloadExcel(exportRows, fileBase);
    } else {
      downloadCSV(exportRows, fileBase);
    }
    toast({
      title: `${format.toUpperCase()} Exported`,
      description: `${exportRows.length} ledger records downloaded successfully.`,
    });
  };

  const filteredLedger = transactions.filter((t) => {
    const isCredit = isWalletCredit(t, user?.id);
    if (ledgerStatusFilter === "credit" && !isCredit) return false;
    if (ledgerStatusFilter === "debit" && isCredit) return false;
    if (ledgerStatusFilter === "top_up" && String(t.type || "").toLowerCase() !== "top_up") return false;

    // Service Filter
    if (ledgerServiceFilter !== "all") {
      const sf = ledgerServiceFilter.toLowerCase();
      const typeStr = (t.type || "").toLowerCase();
      const descStr = (t.description || "").toLowerCase();
      const refStr = (t.reference || "").toLowerCase();
      const cardStr = (t.cardClassification || "").toLowerCase();
      if (sf === "qr" || sf === "upi_qr") {
        if (!typeStr.includes("qr") && !descStr.includes("qr") && !cardStr.includes("qr")) {
          return false;
        }
      } else if (!typeStr.includes(sf) && !descStr.includes(sf) && !refStr.includes(sf) && !cardStr.includes(sf)) {
        return false;
      }
    }

    // Real-time Search
    if (ledgerSearch.trim()) {
      const q = ledgerSearch.toLowerCase().trim();
      const match =
        (t.description || "").toLowerCase().includes(q) ||
        (t.type || "").toLowerCase().includes(q) ||
        (t.reference || "").toLowerCase().includes(q) ||
        (t.cardClassification || "").toLowerCase().includes(q) ||
        String(t.amount).includes(q) ||
        (t.id || "").toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const formatINR = (v: number) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const todayCredits = transactions
    .filter((t) => isWalletCredit(t, user?.id) && new Date(t.created_at || t.createdAt || Date.now()).toDateString() === new Date().toDateString())
    .reduce((sum, t) => sum + Math.abs(Number(t.amount || 0)), 0);

  const todayDebits = transactions
    .filter((t) => !isWalletCredit(t, user?.id) && new Date(t.created_at || t.createdAt || Date.now()).toDateString() === new Date().toDateString())
    .reduce((sum, t) => sum + Math.abs(Number(t.amount || 0)), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Wallet & Funds</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage wallets, fund transfers, and ledger.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {isAdmin && (
            <Button variant="hero" size="sm" onClick={() => setBankDepositOpen(true)}>
              <Building2 className="w-4 h-4 mr-1" /> Add Fund (Bank)
            </Button>
          )}
          {isAdmin && (
            <Button variant="outline" size="sm" onClick={() => setTopUpOpen(true)}>
              <Plus className="w-4 h-4 mr-1" /> Top Up User
            </Button>
          )}
          {role !== "retailer" && (
            <Button variant="outline" size="sm" onClick={() => setTransferOpen(true)}>
              <Send className="w-4 h-4 mr-1" /> Transfer
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={handleExportLedger}>
            <Download className="w-4 h-4 mr-1" /> Export
          </Button>
        </div>
      </div>

      {/* Wallet Cards */}
      <div className={`grid grid-cols-1 gap-4 ${isAdmin ? "sm:grid-cols-3" : "sm:grid-cols-5"}`}>
        <div className="p-5 rounded-xl bg-gradient-card border border-border flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Main Wallet</span>
              <Wallet className="w-5 h-5 text-primary" />
            </div>
            <div className="text-2xl font-heading font-bold text-foreground">
              {loading ? "..." : formatINR(wallet?.balance ?? 0)}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">Available instantly</p>
          </div>

          {/* Admin Hold Balance Sub-Card */}
          {Math.max(Number(wallet?.adminHoldBalance || 0), Number(authAdminHold || 0)) > 0 && (
            <div className="mt-3 pt-2.5 pb-1 border-t border-rose-500/30 flex items-center justify-between text-rose-600 dark:text-rose-400 bg-rose-500/[0.08] -mx-5 px-5 rounded-md">
              <div className="flex items-center gap-1.5" title="Amount placed on hold by Admin. Locked from use.">
                <Lock className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
                <span className="text-[11px] font-bold tracking-tight uppercase">Admin Hold:</span>
              </div>
              <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400">
                {loading ? "..." : formatINR(Math.max(Number(wallet?.adminHoldBalance || 0), Number(authAdminHold || 0)))}
              </span>
            </div>
          )}
        </div>

        {/* Card 2: Hold Wallet (Dedicated T1 Collections Wallet) */}
        {!isAdmin && (
          <Link
            to="/dashboard/reports?type=hold_ledger"
            className="p-5 rounded-xl bg-gradient-card border border-amber-500/30 hover:border-amber-500/60 transition-all hover:shadow-md group relative overflow-hidden flex flex-col justify-between"
            title="Click to open Hold Ledger"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amber-500" /> Hold Wallet
                </span>
                <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-600 border-amber-500/30 flex items-center gap-1">
                  <span>Hold Ledger</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Badge>
              </div>
              <div className="text-2xl font-heading font-bold text-amber-600 dark:text-amber-400 font-mono">
                {loading
                  ? "..."
                  : formatINR(
                      Math.max(
                        Number(wallet?.t1HoldBalance || 0),
                        Number(wallet?.t1Balance || 0),
                        Number(authT1Hold || 0)
                      )
                    )}
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">Settles daily at 11:30 AM to Main Wallet</p>
            </div>
            <div className="mt-2 pt-2 border-t border-amber-500/20 flex items-center justify-between text-[10px] text-amber-600 dark:text-amber-400 font-medium">
              <span>T+1 Next-Day Settle</span>
              <span className="underline">View Ledger &rarr;</span>
            </div>
          </Link>
        )}

        {/* Card 3: QR Wallet (Replaced E-Wallet) - Retailers only */}
        {!isAdmin && (
          <div
            onClick={() => {
              setLedgerServiceFilter("qr");
              setLedgerStatusFilter("all");
              setQrReportModalOpen(true);
            }}
            className="p-5 rounded-xl bg-gradient-card border border-border cursor-pointer hover:border-primary/50 transition-all hover:shadow-md group relative overflow-hidden"
            title="Click to view QR Collections Report"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-primary" /> QR Wallet
              </span>
              <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20 flex items-center gap-1">
                <span>Report</span>
                <ArrowUpRight className="w-3 h-3" />
              </Badge>
            </div>
            <div className="text-2xl font-heading font-bold text-foreground group-hover:text-primary transition-colors">
              {loading ? "..." : formatINR(qrSummary.totalCollections)}
            </div>
            <div className="flex items-center justify-between gap-2 mt-1 text-[10px]">
              <span className="text-emerald-500 font-semibold">
                Today: {formatINR(qrSummary.todayCollections)}
              </span>
              <span className="text-muted-foreground">
                {qrSummary.totalCount} collections (Tap to view)
              </span>
            </div>
          </div>
        )}

        <div className="p-5 rounded-xl bg-gradient-card border border-border">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Today's Credits</span>
            <ArrowDownLeft className="w-5 h-5 text-success" />
          </div>
          <div className="text-2xl font-heading font-bold text-foreground">
            {loading ? "..." : formatINR(todayCredits)}
          </div>
          <div className="flex items-center gap-1 mt-1 text-[10px] text-success">
            <ArrowUpRight className="w-3 h-3" /> Received today
          </div>
        </div>
        <div className="p-5 rounded-xl bg-gradient-card border border-border">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Today's Debits</span>
            <ArrowUpRight className="w-5 h-5 text-destructive" />
          </div>
          <div className="text-2xl font-heading font-bold text-foreground">
            {loading ? "..." : formatINR(todayDebits)}
          </div>
          <div className="flex items-center gap-1 mt-1 text-[10px] text-destructive">
            <ArrowDownRight className="w-3 h-3" /> Sent today
          </div>
        </div>
      </div>



      {/* Ledger */}
      <Card>
        <CardHeader className="space-y-3 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" /> Transaction Ledger
            </CardTitle>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                Showing {filteredLedger.length} of {transactions.length} records
              </span>
              <Button size="sm" variant="default" onClick={() => handleExportLedger("excel")} className="h-8 text-xs font-semibold gap-1 bg-emerald-600 hover:bg-emerald-700 text-white">
                <Download className="w-3.5 h-3.5" /> Export Excel
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleExportLedger("csv")} className="h-8 text-xs font-semibold gap-1">
                CSV
              </Button>
            </div>
          </div>

          {/* Filter Toolbar: Status Tabs, Service Filter & Real-time Search */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border/60">
            {/* Status Type Tabs */}
            <div className="flex items-center gap-1.5 bg-muted/40 p-1 rounded-lg border border-border">
              <button
                type="button"
                onClick={() => setLedgerStatusFilter("all")}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                  ledgerStatusFilter === "all" ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setLedgerStatusFilter("credit")}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                  ledgerStatusFilter === "credit" ? "bg-emerald-600 text-white shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Credits (+)
              </button>
              <button
                type="button"
                onClick={() => setLedgerStatusFilter("debit")}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                  ledgerStatusFilter === "debit" ? "bg-rose-600 text-white shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Debits (-)
              </button>
            </div>

            {/* Service Select Filter */}
            <div className="w-44">
              <Select value={ledgerServiceFilter} onValueChange={setLedgerServiceFilter}>
                <SelectTrigger className="h-8 text-xs bg-card border-border">
                  <SelectValue placeholder="All Services" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Services</SelectItem>
                  <SelectItem value="admin_credit">Admin Manual Credit</SelectItem>
                  <SelectItem value="admin_debit">Admin Manual Debit</SelectItem>
                  <SelectItem value="qr">UPI QR (Collections)</SelectItem>
                  <SelectItem value="pg">PG (Payment Gateway)</SelectItem>
                  <SelectItem value="payout">Payout</SelectItem>
                  <SelectItem value="pos">POS</SelectItem>
                  <SelectItem value="aeps">AEPS</SelectItem>
                  <SelectItem value="bbps">BBPS QR</SelectItem>
                  <SelectItem value="bbps_ab">BBPS AB</SelectItem>
                  <SelectItem value="recharge">Recharge</SelectItem>
                  <SelectItem value="top_up">Top Up</SelectItem>
                  <SelectItem value="transfer">Downline Transfer</SelectItem>
                  <SelectItem value="deposit">Bank Deposit</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Search ledger by description, ref, or amount..."
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                className="h-8 text-xs pl-8 pr-7 bg-card border-border"
              />
              {ledgerSearch && (
                <button
                  type="button"
                  onClick={() => setLedgerSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs font-bold"
                >
                  ×
                </button>
              )}
            </div>

            {(ledgerStatusFilter !== "all" || ledgerServiceFilter !== "all" || ledgerSearch) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setLedgerStatusFilter("all");
                  setLedgerServiceFilter("all");
                  setLedgerSearch("");
                }}
                className="h-8 text-xs text-muted-foreground hover:text-foreground px-2"
              >
                Reset
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-center py-8 text-muted-foreground">Loading...</p>
          ) : filteredLedger.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground">No transactions matching selected filters.</p>
          ) : (
            <TableScrollContainer>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground text-xs uppercase tracking-wider">
                    <th className="text-left py-2.5 font-semibold">Type</th>
                    <th className="text-left py-2.5 font-semibold">Card Classification</th>
                    <th className="text-left py-2.5 font-semibold">Card Number</th>
                    <th className="text-right py-2.5 font-semibold">MDR (%) / Fee</th>
                    <th className="text-right py-2.5 font-semibold">Opening Balance</th>
                    <th className="text-right py-2.5 font-semibold">Credit / Debit Amount</th>
                    <th className="text-right py-2.5 font-semibold">Closing Balance</th>
                    <th className="text-left py-2.5 font-semibold hidden sm:table-cell">Description</th>
                    <th className="text-left py-2.5 font-semibold">Date & Time</th>
                    <th className="text-center py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {filteredLedger.map((t) => {
                    const isCredit = isWalletCredit(t, user?.id);
                    const absAmt = Math.abs(Number(t.amount || 0));
                    const hasOpening = t.openingBalance != null || t.opening_balance != null;
                    const hasClosing = t.closingBalance != null || t.closing_balance != null;
                    const closingBal = hasClosing
                      ? Number(t.closingBalance ?? t.closing_balance)
                      : (isCredit
                        ? Number(t.to_balance_after ?? t.toBalanceAfter ?? 0)
                        : Number(t.from_balance_after ?? t.fromBalanceAfter ?? t.to_balance_after ?? t.toBalanceAfter ?? 0));
                    const isHoldEntry = t.type === "pos_t1_hold" || t.type === "pg_payin_t1_hold";
                    const openingBal = hasOpening
                      ? Number(t.openingBalance ?? t.opening_balance)
                      : isHoldEntry
                        ? closingBal
                        : (isCredit ? Math.max(0, closingBal - absAmt) : closingBal + absAmt);

                    const cardCls = (() => {
                      if (t.cardClassification && t.cardClassification !== "—") return t.cardClassification;
                      const desc = String(t.description || "");
                      const cardMatch = desc.match(/\((RUPAY|VISA|MASTERCARD|AMEX|DINERS|CARD)[^)]*\)/i);
                      if (cardMatch && cardMatch[0]) return cardMatch[0].replace(/[()]/g, "").trim();
                      const qrMatch = desc.match(/UPI QR Pay-in \(([^)]+)\)/i);
                      if (qrMatch) return `UPI QR (${qrMatch[1]})`;
                      if (desc.includes("UPI QR")) return "UPI QR (DBDK)";
                      const bMatch = desc.match(/\b(RUPAY|VISA|MASTERCARD|AMEX)\b/i);
                      if (bMatch) return `${bMatch[1].toUpperCase()} Card`;
                      return resolveWalletServiceLabel(t.type, desc);
                    })();

                    const mdrInfo = (() => {
                      if (t.mdrDisplay && t.mdrDisplay !== "—") return t.mdrDisplay;
                      if (t.mdrPercent != null && Number(t.mdrPercent) >= 0) {
                        return `${t.mdrPercent}% (₹${Number(t.chargeAmount || 0).toFixed(2)})`;
                      }
                      if (t.chargeAmount != null && Number(t.chargeAmount) > 0) {
                        return `₹${Number(t.chargeAmount).toFixed(2)}`;
                      }
                      const desc = String(t.description || "");
                      const rateMatch = desc.match(/Rate\s*(?:T[01])?:\s*([0-9.]+)%/i) || desc.match(/\(([0-9.]+)%\)/i) || desc.match(/MDR:\s*([0-9.]+)%/i);
                      const feeMatch = desc.match(/Fee:\s*₹?\s*([0-9.]+)/i) || desc.match(/Charges?:\s*₹?\s*([0-9.]+)/i);
                      if (rateMatch && feeMatch) return `${rateMatch[1]}% (₹${feeMatch[1]})`;
                      if (rateMatch) return `${rateMatch[1]}%`;
                      if (feeMatch) return `₹${feeMatch[1]}`;
                      const grossMatch = desc.match(/Gross:\s*₹?\s*([0-9.]+)/i);
                      const netMatch = desc.match(/Net:\s*₹?\s*([0-9.]+)/i);
                      if (grossMatch && netMatch) {
                        const g = parseFloat(grossMatch[1]);
                        const n = parseFloat(netMatch[1]);
                        if (g > n) {
                          const f = Math.round((g - n) * 100) / 100;
                          const r = Math.round(((f / g) * 100) * 100) / 100;
                          return `${r}% (₹${f.toFixed(2)})`;
                        }
                      }
                      return "—";
                    })();

                    return (
                      <tr key={t.id} className="hover:bg-muted/30 transition-colors">
                        <td className="py-3">
                          <Badge
                            variant="outline"
                            className={`text-[11px] font-semibold ${
                              isCredit
                                ? "text-emerald-600 bg-emerald-500/10 border-emerald-500/30 dark:text-emerald-400"
                                : "text-rose-600 bg-rose-500/10 border-rose-500/30 dark:text-rose-400"
                            }`}
                          >
                            {isCredit ? "Credit" : "Debit"}
                          </Badge>
                        </td>

                        {/* Card Classification / Service */}
                        <td className="py-3">
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-semibold ${
                              isCardBrandBadge(cardCls)
                                ? "bg-primary/5 text-primary border-primary/20"
                                : "bg-muted/70 text-foreground/80 border-border"
                            }`}
                          >
                            {cardCls}
                          </Badge>
                        </td>

                        {/* Card Number (Last 4 digits) */}
                        <td className="py-3 font-mono text-xs">
                          {t.cardNumber && t.cardNumber !== "—" ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-foreground bg-muted/40 px-2 py-0.5 rounded border border-border/50">
                              <CreditCard className="w-3 h-3 text-primary/70" />
                              {t.cardNumber}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>

                        {/* MDR Rate & Fee */}
                        <td className="py-3 text-right font-mono text-xs">
                          {mdrInfo && mdrInfo !== "—" ? (
                            <span className="text-amber-600 dark:text-amber-400 font-semibold">{mdrInfo}</span>
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </td>

                        {/* 1. Opening Balance */}
                        <td className="py-3 text-right font-mono text-xs text-muted-foreground">
                          {formatINR(openingBal)}
                        </td>

                        {/* 2. Credit / Debit Amount: Green for Credit (+), Red for Debit (-) */}
                        <td className={`py-3 text-right font-mono font-bold text-xs sm:text-sm ${isCredit ? "text-emerald-500" : "text-rose-500"}`}>
                          {isCredit ? "+" : "-"}{formatINR(absAmt)}
                        </td>

                        {/* 3. Closing Balance */}
                        <td className="py-3 text-right font-mono font-semibold text-xs text-foreground">
                          {formatINR(closingBal)}
                        </td>

                        <td className="py-3 text-muted-foreground text-xs hidden sm:table-cell max-w-[200px] truncate">{t.description || "—"}</td>

                        <td className="py-3 text-xs text-muted-foreground whitespace-nowrap">
                          {new Date(t.created_at || t.createdAt || Date.now()).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}{" "}
                          <span className="text-[11px] opacity-75">{new Date(t.created_at || t.createdAt || Date.now()).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
                        </td>

                        {/* Status: Green for Success, Red for Failed */}
                        <td className="py-3 text-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-emerald-500/10 text-emerald-500 border-emerald-500/20 uppercase">
                            Success
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TableScrollContainer>
          )}
        </CardContent>
      </Card>

      {/* Admin Top-Up Dialog */}
      <Dialog open={topUpOpen} onOpenChange={setTopUpOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Top Up Wallet</DialogTitle>
            <DialogDescription>Add funds to any user's wallet (admin only).</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label>Select User</Label>
              <SearchableCombobox
                options={topUpUserOptions}
                value={topUpTarget}
                onChange={setTopUpTarget}
                placeholder="Choose user to top up..."
                searchPlaceholder="Search by name, role, ID..."
                emptyText="No user found"
                suggestions={topUpUserSuggestions}
                suggestionsTitle="Quick Suggestions"
              />
            </div>
            <div className="space-y-2">
              <Label>Amount (₹)</Label>
              <Input type="number" min={1} placeholder="Enter amount" value={topUpAmount} onChange={(e) => setTopUpAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input placeholder="e.g. Bank deposit received" value={topUpDesc} onChange={(e) => setTopUpDesc(e.target.value)} maxLength={200} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setTopUpOpen(false)}>Cancel</Button>
              <Button onClick={handleTopUp} disabled={processing}>
                <Plus className="w-4 h-4 mr-1.5" /> {processing ? "Processing..." : "Add Funds"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Transfer Dialog */}
      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Transfer Funds</DialogTitle>
            <DialogDescription>Send funds to a user below you in the hierarchy.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="p-3 rounded-lg bg-muted/50 border text-sm">
              Your balance: <span className="font-bold text-foreground">{formatINR(wallet?.balance ?? 0)}</span>
            </div>
            <div className="space-y-2">
              <Label>Send To</Label>
              <Popover open={searchOpen} onOpenChange={setSearchOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={searchOpen}
                    className="w-full justify-between font-normal"
                  >
                    {transferTarget
                      ? (() => {
                          const u = downlineUsers.find((u) => u.user_id === transferTarget);
                          return u ? `${u.full_name} (${ROLE_LABELS[u.role as AppRole]})` : "Select user...";
                        })()
                      : "Search downline user..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[400px] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Search by name, ID or phone..." />
                    <CommandList>
                      <CommandEmpty>No user found.</CommandEmpty>
                      <CommandGroup>
                        {downlineUsers.map((u) => (
                          <CommandItem
                            key={u.user_id}
                            value={`${u.full_name} ${u.user_id} ${u.phone || ""}`}
                            onSelect={() => {
                              setTransferTarget(u.user_id);
                              setSearchOpen(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                transferTarget === u.user_id ? "opacity-100" : "opacity-0"
                              )}
                            />
                            {u.full_name} <span className="text-muted-foreground ml-2 text-xs">({ROLE_LABELS[u.role as AppRole]})</span>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label>Amount (₹)</Label>
              <Input type="number" min={1} placeholder="Transfer amount" value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input placeholder="e.g. Monthly fund allocation" value={transferDesc} onChange={(e) => setTransferDesc(e.target.value)} maxLength={200} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setTransferOpen(false)}>Cancel</Button>
              <Button onClick={handleTransferClick} disabled={processing}>
                <Send className="w-4 h-4 mr-1.5" /> Continue
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* TPIN Dialog for Transfer */}
      <TPinDialog
        open={tpinOpen}
        onOpenChange={setTpinOpen}
        amount={parseFloat(transferAmount || "0")}
        description={`Transferring ₹${parseFloat(transferAmount || "0").toLocaleString("en-IN")} to selected user.`}
        onSuccess={processTransfer}
      />

      {/* PG Add Fund Dialog */}
      <Dialog open={pgOpen} onOpenChange={setPgOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Fund via Payment Gateway</DialogTitle>
            <DialogDescription>Pay online to instantly add funds to your Main Wallet.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="p-3 rounded-lg bg-muted/50 border text-sm">
              Current balance: <span className="font-bold text-foreground">{formatINR(wallet?.balance ?? 0)}</span>
            </div>
            <div className="space-y-2">
              <Label>Amount (₹)</Label>
              <Input type="number" min={1} placeholder="Enter amount" value={pgAmount} onChange={(e) => setPgAmount(e.target.value)} />
            </div>
            <div className="p-3 rounded-lg border border-dashed border-primary/30 bg-primary/5 text-xs text-muted-foreground">
              <CreditCard className="w-4 h-4 text-primary inline mr-1" />
              Simulated PG: Amount will be added to your Main Wallet instantly. In production, this will redirect to a payment gateway.
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPgOpen(false)}>Cancel</Button>
              <Button onClick={handlePGPayment} disabled={processing}>
                <CreditCard className="w-4 h-4 mr-1.5" /> {processing ? "Processing..." : "Pay & Add Fund"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Admin Bank Deposit Dialog */}
      <Dialog open={bankDepositOpen} onOpenChange={setBankDepositOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Fund via Bank Account</DialogTitle>
            <DialogDescription>Record a bank deposit to add funds to your wallet.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="p-3 rounded-lg bg-muted/50 border text-sm">
              Current balance: <span className="font-bold text-foreground">{formatINR(wallet?.balance ?? 0)}</span>
            </div>
            <div className="space-y-2">
              <Label>Amount (₹)</Label>
              <Input type="number" min={1} placeholder="Enter deposit amount" value={bankAmount} onChange={(e) => setBankAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Bank Name</Label>
              <Input placeholder="e.g. SBI, HDFC, ICICI" value={bankName} onChange={(e) => setBankName(e.target.value)} maxLength={100} />
            </div>
            <div className="space-y-2">
              <Label>Transaction Reference / UTR <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. UTR number or NEFT reference" value={bankRef} onChange={(e) => setBankRef(e.target.value)} maxLength={100} />
            </div>
            <div className="space-y-2">
              <Label>Remarks (optional)</Label>
              <Input placeholder="Any additional notes" value={bankDesc} onChange={(e) => setBankDesc(e.target.value)} maxLength={200} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setBankDepositOpen(false)}>Cancel</Button>
              <Button onClick={handleBankDeposit} disabled={processing}>
                <Building2 className="w-4 h-4 mr-1.5" /> {processing ? "Processing..." : "Record Deposit"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* QR Collections Report Modal */}
      <Dialog open={qrReportModalOpen} onOpenChange={setQrReportModalOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-6">
          <DialogHeader className="pb-3 border-b">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <DialogTitle className="text-lg font-heading font-bold flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-primary" /> QR Wallet Collections Report
                </DialogTitle>
                <DialogDescription className="text-xs mt-1">
                  Complete list of all UPI QR payments received and credited to your wallet.
                </DialogDescription>
              </div>
              <div className="flex items-center gap-2 text-right">
                <div className="bg-primary/5 border border-primary/20 px-3 py-1.5 rounded-lg">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">Total Collections</div>
                  <div className="text-sm font-bold font-mono text-primary">{formatINR(qrSummary.totalCollections)}</div>
                </div>
                <div className="bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-lg">
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 uppercase font-semibold">Today's Collections</div>
                  <div className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400">{formatINR(qrSummary.todayCollections)}</div>
                </div>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-auto py-2">
            {qrSummary.requests.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground text-sm">
                <QrCode className="w-10 h-10 mx-auto mb-2 opacity-30" />
                No QR collection requests found yet.
              </div>
            ) : (
              <TableScrollContainer>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-muted-foreground font-semibold">
                      <th className="text-left py-2.5">Date & Time</th>
                      <th className="text-left py-2.5">UTR / Reference</th>
                      <th className="text-left py-2.5">QR Terminal</th>
                      <th className="text-right py-2.5">Gross Amount</th>
                      <th className="text-right py-2.5">MDR Fee</th>
                      <th className="text-right py-2.5">Net Credit</th>
                      <th className="text-center py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {qrSummary.requests.map((r: any) => {
                      const gross = Number(r.amount || 0);
                      const net = Number(r.netCredit ?? r.net_credit ?? gross);
                      const fee = Number(r.charge || 0);
                      const st = String(r.status || "approved").toLowerCase();
                      const rateDisp = r.chargeType === "percent" ? `${r.chargeValue}%` : fee > 0 ? `₹${fee}` : "—";

                      return (
                        <tr key={r.id || r.referenceId} className="hover:bg-muted/30 transition-colors">
                          <td className="py-2.5 text-muted-foreground whitespace-nowrap">
                            {new Date(r.createdAt || r.created_at || Date.now()).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}{" "}
                            <span className="text-[11px] opacity-75">
                              {new Date(r.createdAt || r.created_at || Date.now()).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </td>
                          <td className="py-2.5 font-mono">
                            <span className="font-semibold text-foreground">{r.utrNumber || r.utr_number || "—"}</span>
                            <div className="text-[10px] text-muted-foreground">{r.referenceId || r.reference_id || "-"}</div>
                          </td>
                          <td className="py-2.5">
                            <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/20">
                              {r.qrId || "DBDK"}
                            </Badge>
                          </td>
                          <td className="py-2.5 text-right font-mono text-muted-foreground">
                            {formatINR(gross)}
                          </td>
                          <td className="py-2.5 text-right font-mono text-amber-600 dark:text-amber-400">
                            {fee > 0 ? `${rateDisp} (₹${fee.toFixed(2)})` : "₹0.00"}
                          </td>
                          <td className="py-2.5 text-right font-mono font-bold text-emerald-500 text-sm">
                            +{formatINR(net)}
                          </td>
                          <td className="py-2.5 text-center">
                            <Badge
                              variant="outline"
                              className={`text-[10px] capitalize ${
                                st === "approved" || st === "completed" || st === "success"
                                  ? "text-emerald-600 bg-emerald-500/10 border-emerald-500/30"
                                  : st === "rejected" || st === "failed"
                                  ? "text-rose-600 bg-rose-500/10 border-rose-500/30"
                                  : "text-amber-600 bg-amber-500/10 border-amber-500/30"
                              }`}
                            >
                              {st}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableScrollContainer>
            )}
          </div>

          <div className="pt-3 border-t flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              Showing {qrSummary.requests.length} collections
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={() => {
                  setQrReportModalOpen(false);
                  setLedgerServiceFilter("qr");
                }}
              >
                Filter Main Ledger to QR
              </Button>
              <Button
                size="sm"
                className="text-xs"
                onClick={() => setQrReportModalOpen(false)}
              >
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
