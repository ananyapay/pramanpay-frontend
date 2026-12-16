import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/services/api";
import { ServiceLogo } from "@/components/ServiceLogo";
import {
  SearchableCombobox,
  type ComboboxOption,
  type ComboboxSuggestion,
} from "@/components/ui/searchable-combobox";
import {
  CreditCard,
  CheckCircle2,
  Clock,
  XCircle,
  IndianRupee,
  RefreshCw,
  Search,
  ShieldCheck,
  Send,
  Building,
  Smartphone,
  User,
  ExternalLink,
  Copy,
  Receipt,
  AlertTriangle,
} from "lucide-react";

interface Operator {
  operator_id: string | number;
  operator_name: string;
  service_name?: string;
  operator_ifsc?: string;
}

interface CcTransaction {
  id: string;
  reference_id: string;
  utr_number?: string;
  card_holder: string;
  bank_name?: string;
  operator?: string;
  mobile: string;
  amount: number;
  mode: string;
  status: "success" | "pending" | "failed" | "reversed";
  created_at: string;
}

// Detect card brand
function detectCardBrand(num: string): string {
  const clean = num.replace(/\D/g, "");
  if (/^4/.test(clean)) return "Visa";
  if (/^5[1-5]/.test(clean) || /^2(?:22[1-9]|2[3-9]\d|[3-6]\d{2}|7[0-1]\d|720)/.test(clean)) return "Mastercard";
  if (/^6(?:011|5)/.test(clean) || /^508[5-9]/.test(clean) || /^6521/.test(clean)) return "RuPay";
  if (/^3[47]/.test(clean)) return "Amex";
  if (/^3(?:0[0-5]|[68])/.test(clean)) return "Diners";
  return "Credit Card";
}

// Format card number with spaces (4 4 4 4)
function formatCardNumber(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 19);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

export default function DashboardCCBillPay() {
  const { role } = useAuth();
  const { toast } = useToast();
  const [serviceBlockedMessage, setServiceBlockedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (role === "admin") return;
    apiFetch("/users/services")
      .then((services: any) => {
        if (Array.isArray(services)) {
          const hasCc = services.some((s: any) => s.serviceKey === "cc_bill_pay" || s.serviceKey === "ccbill");
          if (!hasCc) {
            setServiceBlockedMessage(
              "Credit Card Bill Payment service is currently closed under Daily 10:30 PM IST Night Cutoff / Disabled by Master Control. Transactions will resume when enabled by Admin."
            );
          }
        }
      })
      .catch(() => {});
  }, [role]);

  // Operators & Data State
  const [operators, setOperators] = useState<Operator[]>([]);
  const [loadingOps, setLoadingOps] = useState(false);
  const [transactions, setTransactions] = useState<CcTransaction[]>([]);
  const [loadingTxns, setLoadingTxns] = useState(false);
  const [refreshingStatusId, setRefreshingStatusId] = useState<string | null>(null);

  // Form State
  const [selectedOpId, setSelectedOpId] = useState<string>("");
  const [selectedOpName, setSelectedOpName] = useState<string>("");
  const [bankName, setBankName] = useState<string>("");
  const [ifscCode, setIfscCode] = useState<string>("");
  const [cardNumber, setCardNumber] = useState<string>("");
  const [beneficiaryName, setBeneficiaryName] = useState<string>("");
  const [mobile, setMobile] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [mode, setMode] = useState<"IMPS" | "NEFT">("IMPS");

  // TPIN & Confirmation Modal
  const [tpinOpen, setTpinOpen] = useState(false);
  const [tpin, setTpin] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Success Receipt Modal
  const [receiptData, setReceiptData] = useState<any | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  // Fetch Operators
  const fetchOperators = useCallback(async () => {
    setLoadingOps(true);
    try {
      const res = await apiFetch("/client/ccbill/operators");
      if (res && res.success && res.data?.operators) {
        setOperators(res.data.operators);
      } else if (Array.isArray(res?.operators)) {
        setOperators(res.operators);
      }
    } catch (err: any) {
      console.warn("Failed to fetch CC operators:", err);
    } finally {
      setLoadingOps(false);
    }
  }, []);

  // Fetch Recent Transactions
  const fetchTransactions = useCallback(async () => {
    setLoadingTxns(true);
    try {
      const res = await apiFetch("/client/ccbill?per_page=15");
      if (res && res.success && res.data?.transactions) {
        setTransactions(res.data.transactions);
      }
    } catch (err: any) {
      console.warn("Failed to fetch CC transactions:", err);
    } finally {
      setLoadingTxns(false);
    }
  }, []);

  useEffect(() => {
    fetchOperators();
    fetchTransactions();
  }, [fetchOperators, fetchTransactions]);

  // Handle operator change
  const handleOperatorChange = (opId: string) => {
    setSelectedOpId(opId);
    const op = operators.find((o) => String(o.operator_id) === String(opId));
    if (op) {
      setSelectedOpName(op.operator_name);
      setBankName(op.operator_name.replace(" Credit Card", " Bank"));
      if (op.operator_ifsc && op.operator_ifsc !== "NA") {
        setIfscCode(op.operator_ifsc);
      }
    }
  };

  const operatorOptions: ComboboxOption[] = useMemo(
    () =>
      operators.map((op) => ({
        value: String(op.operator_id),
        label: op.operator_name,
        code: op.operator_ifsc && op.operator_ifsc !== "NA" ? op.operator_ifsc : undefined,
        sublabel: op.operator_ifsc && op.operator_ifsc !== "NA" ? `IFSC: ${op.operator_ifsc}` : undefined,
        searchTerms: [
          op.operator_name,
          op.operator_ifsc || "",
          String(op.operator_id),
          op.service_name || "",
        ],
      })),
    [operators]
  );

  const popularOperatorSuggestions: ComboboxSuggestion[] = useMemo(() => {
    const popularKeys = ["SBI", "HDFC", "ICICI", "AXIS", "KOTAK", "INDUSIND", "RBL"];
    const found: ComboboxSuggestion[] = [];
    popularKeys.forEach((key) => {
      const match = operators.find((o) => o.operator_name.toUpperCase().includes(key));
      if (match) {
        found.push({
          value: String(match.operator_id),
          label: match.operator_name,
          shortName: key,
        });
      }
    });
    return found;
  }, [operators]);

  // Validate form and open TPIN dialog
  const handleInitiatePayment = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedOpId) {
      toast({ title: "Please select a Credit Card Operator", variant: "destructive" });
      return;
    }
    const cleanCard = cardNumber.replace(/\D/g, "");
    if (cleanCard.length < 12 || cleanCard.length > 19) {
      toast({ title: "Card number must be 12-19 digits", variant: "destructive" });
      return;
    }
    if (!beneficiaryName.trim()) {
      toast({ title: "Please enter Card Holder Name", variant: "destructive" });
      return;
    }
    if (!ifscCode.trim() || ifscCode.length < 11) {
      toast({ title: "Please enter valid 11-character bank IFSC", variant: "destructive" });
      return;
    }
    if (!/^\d{10}$/.test(mobile.trim())) {
      toast({ title: "Please enter valid 10-digit mobile number", variant: "destructive" });
      return;
    }
    const numAmt = parseFloat(amount);
    if (isNaN(numAmt) || numAmt < 1 || numAmt > 200000) {
      toast({ title: "Amount must be between ₹1 and ₹2,00,000", variant: "destructive" });
      return;
    }

    setTpin("");
    setTpinOpen(true);
  };

  // Submit payment to backend
  const handleConfirmPayment = async () => {
    if (!tpin || tpin.length < 4) {
      toast({ title: "Please enter your 4-digit TPIN", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        operator_code: Number(selectedOpId),
        operator_name: selectedOpName || undefined,
        beneficiary_name: beneficiaryName.trim(),
        account_number: cardNumber.replace(/\D/g, ""),
        ifsc_code: ifscCode.trim().toUpperCase(),
        bank_name: bankName || selectedOpName || "Bank",
        mobile: mobile.trim(),
        amount: parseFloat(amount),
        mode: mode,
        tpin: tpin,
      };

      const res = await apiFetch("/client/ccbill", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (res && res.success) {
        setTpinOpen(false);
        setReceiptData(res.data);
        setReceiptOpen(true);
        toast({ title: "Credit Card Bill Payment Initiated", description: res.message });

        // Reset form
        setCardNumber("");
        setBeneficiaryName("");
        setAmount("");
        setSelectedOpId("");
        setIfscCode("");

        // Refresh transaction list
        fetchTransactions();
      } else {
        toast({
          title: "Payment Failed",
          description: res?.message || "Transaction could not be processed",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      const statusCode = err.status || 400;
      toast({
        title: `Transaction Error (HTTP ${statusCode})`,
        description: err.message || "Something went wrong while processing the payment.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Live status check
  const handleCheckStatus = async (referenceId: string) => {
    setRefreshingStatusId(referenceId);
    try {
      const res = await apiFetch(`/client/ccbill/${encodeURIComponent(referenceId)}/check-status`, {
        method: "POST",
      });
      if (res && res.success) {
        toast({
          title: `Status: ${res.data?.status?.toUpperCase() || "Updated"}`,
          description: `Gateway Txn: ${res.data?.gateway_txn_id || "N/A"} | UTR: ${res.data?.utr_number || "N/A"}`,
        });
        fetchTransactions();
      } else {
        toast({ title: "Status Check Failed", description: res?.message, variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Error checking status", description: err.message, variant: "destructive" });
    } finally {
      setRefreshingStatusId(null);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied to clipboard" });
  };

  // Card brand
  const cardBrand = detectCardBrand(cardNumber);

  if (serviceBlockedMessage && role !== "admin") {
    return (
      <div className="max-w-xl mx-auto my-12 p-6 sm:p-8 bg-card border border-border/80 rounded-2xl shadow-sm text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-amber-500/10 text-amber-600 mx-auto flex items-center justify-center">
          <Clock className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            Credit Card Bill Pay Closed
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
            {serviceBlockedMessage}
          </p>
        </div>
        <div className="p-3 bg-muted/40 rounded-xl text-xs text-muted-foreground border border-border/60">
          Night Cutoff window is active (10:30 PM to 06:00 AM IST). Credit card payments will resume when enabled by Admin.
        </div>
        <div className="pt-2">
          <Button
            onClick={() => (window.location.href = "/dashboard")}
            className="h-9 px-5 text-xs font-semibold bg-primary text-primary-foreground rounded-xl"
          >
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <ServiceLogo serviceKey="cc_bill_pay" className="w-8 h-8" />
            Credit Card Bill Payment
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Instant bill payments for all major banks via BBPS / RechargeKit gateway.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchTransactions} disabled={loadingTxns} className="gap-1.5 self-start sm:self-auto">
          <RefreshCw className={`w-3.5 h-3.5 ${loadingTxns ? "animate-spin" : ""}`} />
          Refresh History
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Payment Form & Visual Card */}
        <div className="lg:col-span-7 space-y-6">
          {/* Card Visual Graphic */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-tr from-slate-900 via-indigo-950 to-purple-900 text-white p-6 shadow-xl border border-white/10">
            <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-primary/20 blur-2xl" />
            <div className="flex justify-between items-start">
              <div>
                <p className="text-[10px] uppercase font-bold tracking-widest text-indigo-300">PramanPay Credit Card Pay</p>
                <p className="text-sm font-semibold tracking-wide text-white/90 mt-0.5">
                  {selectedOpName || "Select Bank Issuer"}
                </p>
              </div>
              <Badge variant="secondary" className="bg-white/10 text-white text-xs border-0 backdrop-blur-md">
                {cardBrand}
              </Badge>
            </div>

            <div className="my-8">
              <p className="font-mono text-xl sm:text-2xl tracking-widest text-white/90 font-bold drop-shadow">
                {cardNumber ? formatCardNumber(cardNumber) : "•••• •••• •••• ••••"}
              </p>
            </div>

            <div className="flex justify-between items-end text-xs">
              <div>
                <p className="text-[10px] uppercase text-white/60">Card Holder</p>
                <p className="font-semibold tracking-wider uppercase text-white/95">
                  {beneficiaryName || "CARD HOLDER NAME"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase text-white/60">Transfer Mode</p>
                <p className="font-mono font-bold text-emerald-400">{mode}</p>
              </div>
            </div>
          </div>

          {/* Form Card */}
          <Card className="border border-border/70 shadow-sm rounded-xl">
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-bold">Bill Details</CardTitle>
              <CardDescription className="text-xs">
                Ensure the credit card number and beneficiary name are accurate to avoid transaction failure.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleInitiatePayment} className="space-y-4">
                {/* Operator Selector with Bank Search */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold">Credit Card Operator / Bank *</Label>
                    {selectedOpName && (
                      <span className="text-[11px] text-primary font-medium truncate max-w-[220px]">
                        {selectedOpName}
                      </span>
                    )}
                  </div>
                  <SearchableCombobox
                    options={operatorOptions}
                    value={selectedOpId}
                    onChange={handleOperatorChange}
                    placeholder={loadingOps ? "Loading card issuers..." : "Search & Select Card Issuer / Bank..."}
                    searchPlaceholder="Search bank by name or IFSC (e.g. SBI, HDFC, ICICI, Axis)..."
                    emptyText="No credit card operator / bank found."
                    suggestions={popularOperatorSuggestions}
                    suggestionsTitle="Popular Card Issuers"
                    disabled={loadingOps}
                    triggerClassName="h-10 rounded-xl text-xs"
                  />
                </div>

                {/* Card Number & Beneficiary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Card Number (12–19 digits) *</Label>
                    <div className="relative">
                      <Input
                        type="text"
                        maxLength={23}
                        placeholder="XXXX XXXX XXXX XXXX"
                        value={formatCardNumber(cardNumber)}
                        onChange={(e) => setCardNumber(e.target.value.replace(/\D/g, ""))}
                        className="h-10 font-mono text-xs rounded-xl pr-16"
                        required
                      />
                      <span className="absolute right-3 top-2.5 text-[10px] font-bold text-muted-foreground">
                        {cardBrand}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Card Holder Name *</Label>
                    <div className="relative">
                      <Input
                        type="text"
                        placeholder="As on credit card"
                        value={beneficiaryName}
                        onChange={(e) => setBeneficiaryName(e.target.value)}
                        className="h-10 text-xs rounded-xl"
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* IFSC & Customer Mobile */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Bank IFSC Code *</Label>
                    <Input
                      type="text"
                      placeholder="e.g. INDB0000018"
                      value={ifscCode}
                      onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                      className="h-10 font-mono text-xs uppercase rounded-xl"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Customer Mobile (10 digits) *</Label>
                    <Input
                      type="tel"
                      maxLength={10}
                      placeholder="9876543210"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                      className="h-10 text-xs rounded-xl"
                      required
                    />
                  </div>
                </div>

                {/* Amount & Mode */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Bill Amount (₹) *</Label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-muted-foreground text-xs font-bold">₹</span>
                      <Input
                        type="number"
                        min="1"
                        max="200000"
                        step="1"
                        placeholder="1000"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="h-10 pl-7 text-xs font-bold rounded-xl"
                        required
                      />
                    </div>
                    <span className="text-[10px] text-muted-foreground">Min ₹1, Max ₹2,00,000</span>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Payment Mode</Label>
                    <Select value={mode} onValueChange={(v: "IMPS" | "NEFT") => setMode(v)}>
                      <SelectTrigger className="h-10 rounded-xl text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="IMPS">IMPS (Instant 24x7 Settlement)</SelectItem>
                        <SelectItem value="NEFT">NEFT (Standard Settlement)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button type="submit" className="w-full h-11 rounded-xl text-sm font-bold gap-2 mt-2 shadow-sm">
                  <Send className="w-4 h-4" />
                  Proceed to Pay Bill {amount ? `₹${parseFloat(amount || "0").toLocaleString("en-IN")}` : ""}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* History / Transactions */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="border border-border/70 shadow-sm rounded-xl overflow-hidden">
            <CardHeader className="pb-3 border-b border-border/50 bg-muted/20">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold">Recent CC Bill Payments</CardTitle>
                  <CardDescription className="text-xs">Live status & reconciliation</CardDescription>
                </div>
                <Badge variant="outline" className="font-mono text-xs">
                  {transactions.length} Records
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loadingTxns ? (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-primary" />
                  Loading transactions...
                </div>
              ) : transactions.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  <CreditCard className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />
                  No credit card bill payments recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-border/40 max-h-[580px] overflow-y-auto">
                  {transactions.map((tx) => (
                    <div key={tx.id} className="p-3.5 hover:bg-muted/30 transition-colors space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-xs text-foreground uppercase">{tx.card_holder}</p>
                          <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                            <span>{tx.bank_name || tx.operator || "Card Issuer"}</span>
                            <span>•</span>
                            <span>{tx.mode}</span>
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-xs text-foreground">₹{tx.amount.toLocaleString("en-IN")}</p>
                          <Badge
                            variant={
                              tx.status === "success"
                                ? "default"
                                : tx.status === "failed"
                                ? "destructive"
                                : "secondary"
                            }
                            className="text-[10px] uppercase font-bold py-0 h-4 mt-0.5"
                          >
                            {tx.status}
                          </Badge>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t border-border/30">
                        <span className="font-mono truncate max-w-[150px]" title={tx.reference_id}>
                          Ref: {tx.reference_id}
                        </span>

                        <div className="flex items-center gap-2">
                          {tx.status === "pending" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={refreshingStatusId === tx.reference_id}
                              onClick={() => handleCheckStatus(tx.reference_id)}
                              className="h-6 px-1.5 text-[10px] text-amber-500 hover:text-amber-600 gap-1"
                            >
                              <RefreshCw
                                className={`w-3 h-3 ${refreshingStatusId === tx.reference_id ? "animate-spin" : ""}`}
                              />
                              Check Live
                            </Button>
                          )}
                          <span>{new Date(tx.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* TPIN Verification Dialog */}
      <Dialog open={tpinOpen} onOpenChange={setTpinOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <ShieldCheck className="w-5 h-5 text-primary" />
              Authorize Credit Card Bill Payment
            </DialogTitle>
            <DialogDescription className="text-xs">
              Enter your 4-digit Transaction PIN (TPIN) to confirm wallet debit of{" "}
              <strong className="text-foreground">₹{parseFloat(amount || "0").toLocaleString("en-IN")}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="p-3 bg-muted/40 rounded-xl space-y-1.5 text-xs border border-border/50">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Issuer / Bank:</span>
                <span className="font-semibold text-foreground">{selectedOpName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Card Number:</span>
                <span className="font-mono font-semibold text-foreground">
                  •••• {cardNumber.replace(/\D/g, "").slice(-4)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Card Holder:</span>
                <span className="font-semibold text-foreground uppercase">{beneficiaryName}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Enter 4-Digit TPIN *</Label>
              <Input
                type="password"
                maxLength={4}
                placeholder="••••"
                value={tpin}
                onChange={(e) => setTpin(e.target.value.replace(/\D/g, ""))}
                className="h-11 text-center font-mono text-lg tracking-widest rounded-xl"
                autoFocus
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setTpinOpen(false)} className="rounded-xl h-9">
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmPayment}
                disabled={submitting || tpin.length < 4}
                className="rounded-xl h-9 gap-1 font-semibold"
              >
                {submitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                Confirm & Pay
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Payment Receipt Dialog */}
      <Dialog open={receiptOpen} onOpenChange={setReceiptOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-emerald-600">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              Transaction Receipt
            </DialogTitle>
            <DialogDescription className="text-xs">
              Your credit card bill payment has been successfully processed.
            </DialogDescription>
          </DialogHeader>

          {receiptData && (
            <div className="space-y-4 py-2">
              <div className="text-center p-4 bg-emerald-50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200 dark:border-emerald-800">
                <p className="text-xs text-muted-foreground">Total Deducted</p>
                <p className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                  ₹{Number(receiptData.total_deducted || receiptData.amount).toLocaleString("en-IN")}
                </p>
                <Badge variant="outline" className="mt-2 text-emerald-600 border-emerald-300">
                  Status: {receiptData.status?.toUpperCase()}
                </Badge>
              </div>

              <div className="space-y-2 text-xs border border-border/50 rounded-xl p-3 bg-card">
                <div className="flex justify-between items-center py-1 border-b border-border/30">
                  <span className="text-muted-foreground">Reference ID:</span>
                  <span className="font-mono font-semibold flex items-center gap-1">
                    {receiptData.reference_id}
                    <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => copyToClipboard(receiptData.reference_id)}>
                      <Copy className="w-3 h-3" />
                    </Button>
                  </span>
                </div>
                {receiptData.utr_number && (
                  <div className="flex justify-between items-center py-1 border-b border-border/30">
                    <span className="text-muted-foreground">Bank UTR / Ref:</span>
                    <span className="font-mono font-bold text-foreground">{receiptData.utr_number}</span>
                  </div>
                )}
                <div className="flex justify-between items-center py-1 border-b border-border/30">
                  <span className="text-muted-foreground">Card Holder:</span>
                  <span className="font-semibold text-foreground uppercase">{receiptData.card_holder}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-border/30">
                  <span className="text-muted-foreground">Card Number:</span>
                  <span className="font-mono text-foreground">{receiptData.card_number}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-border/30">
                  <span className="text-muted-foreground">Mode:</span>
                  <span className="font-bold text-foreground">{receiptData.mode}</span>
                </div>
                {receiptData.wallet_balance !== undefined && (
                  <div className="flex justify-between items-center py-1">
                    <span className="text-muted-foreground">New Wallet Balance:</span>
                    <span className="font-bold text-foreground">₹{Number(receiptData.wallet_balance).toFixed(2)}</span>
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <Button size="sm" onClick={() => setReceiptOpen(false)} className="rounded-xl h-9 w-full">
                  Close Receipt
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
