import { useState, useEffect, useMemo, useRef } from "react";
import {
  Receipt,
  CreditCard,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Building2,
  ArrowRight,
  Printer,
  Calendar,
  Wallet,
  FileText,
  AlertCircle,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
// import { TPinDialog } removed in favor of inline dialog
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { ServiceLogo } from "@/components/ServiceLogo";
import {
  SearchableCombobox,
  type ComboboxOption,
  type ComboboxSuggestion,
} from "@/components/ui/searchable-combobox";

export interface BbpsInputParam {
  paramName: string;
  dataType?: string;
  minLength?: string | number;
  maxLength?: string | number;
  optional?: boolean;
}

export interface BbpsOperator {
  biller_id: string;
  biller_name: string;
  biller_category: string;
  biller_adhoc?: boolean;
  fetch_requirement?: string;
  input_params: BbpsInputParam[];
}

export interface BbpsTransaction {
  id: string;
  reference_id: string;
  biller_name: string;
  consumer: string;
  amount: number;
  status: string;
  created_at: string;
}

const statusConfig: Record<string, { icon: typeof CheckCircle2; className: string; badge: string }> = {
  success: { icon: CheckCircle2, className: "text-emerald-500", badge: "bg-emerald-500/10 text-emerald-600 border-emerald-200" },
  Success: { icon: CheckCircle2, className: "text-emerald-500", badge: "bg-emerald-500/10 text-emerald-600 border-emerald-200" },
  pending: { icon: Clock, className: "text-amber-500", badge: "bg-amber-500/10 text-amber-600 border-amber-200" },
  Pending: { icon: Clock, className: "text-amber-500", badge: "bg-amber-500/10 text-amber-600 border-amber-200" },
  failed: { icon: XCircle, className: "text-rose-500", badge: "bg-rose-500/10 text-rose-600 border-rose-200" },
  Failed: { icon: XCircle, className: "text-rose-500", badge: "bg-rose-500/10 text-rose-600 border-rose-200" },
};

export default function DashboardBBPS() {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const [serviceBlockedMessage, setServiceBlockedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (role === "admin") return;
    apiFetch("/users/services")
      .then((services: any) => {
        if (Array.isArray(services)) {
          const hasBbps = services.some((s: any) => s.serviceKey === "bbps");
          if (!hasBbps) {
            setServiceBlockedMessage(
              "BBPS QR Bill Payment service is currently closed under Daily 10:30 PM IST Night Cutoff / Disabled by Master Control. Transactions will resume when enabled by Admin."
            );
          }
        }
      })
      .catch(() => {});
  }, [role]);

  // Operators & Selection
  const [operators, setOperators] = useState<BbpsOperator[]>([]);
  const [loadingOperators, setLoadingOperators] = useState(true);
  const [selectedBillerId, setSelectedBillerId] = useState<string>("");

  // Dynamic Form State
  const [inputValues, setInputValues] = useState<Record<string, string>>({});
  const [customerMobile, setCustomerMobile] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [payAmount, setPayAmount] = useState("");

  // Bill Fetch Result
  const [fetchingBill, setFetchingBill] = useState(false);
  const [fetchResult, setFetchResult] = useState<{
    request_id: string;
    amount: number;
    amount_paise?: string | number;
    customer_name?: string;
    biller_name?: string;
    bill_date?: string;
    due_date?: string;
    min_bill_amount?: number;
    max_bill_amount?: number;
    biller_response?: {
      customerName?: string;
      billNumber?: string;
      billDate?: string;
      dueDate?: string;
      billerName?: string;
      minBillAmount?: number;
      maxBillAmount?: number;
      billAmount?: string | number;
    };
    additional_info?: any;
    isPaid?: boolean;
  } | null>(null);
  const [noBillDueModalOpen, setNoBillDueModalOpen] = useState(false);
  const [customerPan, setCustomerPan] = useState("");

  // Transactions State
  const [transactions, setTransactions] = useState<BbpsTransaction[]>([]);
  const [loadingTxns, setLoadingTxns] = useState(false);
  const [checkingStatusId, setCheckingStatusId] = useState<string | null>(null);

  // TPIN & Modals
  const [tpinOpen, setTpinOpen] = useState(false);
  const [tpin, setTpin] = useState("");
  const [paying, setPaying] = useState(false);
  const [paymentMode, setPaymentMode] = useState<string>("Internet Banking");
  const [receiptData, setReceiptData] = useState<any | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  // Active operator object
  const activeOperator = useMemo(() => {
    return operators.find((op) => op.biller_id === selectedBillerId) || null;
  }, [operators, selectedBillerId]);

  // Load operators on mount
  const fetchOperators = async () => {
    setLoadingOperators(true);
    try {
      const res = await apiFetch("/bbps/operators?category=Credit Card");
      const list = res?.data?.operators || res?.operators || [];
      setOperators(list);
    } catch (err: any) {
      console.warn("Failed to fetch BBPS operators:", err);
      toast({
        title: "Network Warning",
        description: "Could not load live operators from switch. Using cached billers.",
        variant: "destructive",
      });
    } finally {
      setLoadingOperators(false);
    }
  };

  // Load recent transactions
  const fetchTransactions = async () => {
    setLoadingTxns(true);
    try {
      const res = await apiFetch("/bbps/transactions");
      const list = res?.data?.transactions || [];
      setTransactions(list);
    } catch (err) {
      console.warn("Failed to fetch BBPS transactions:", err);
    } finally {
      setLoadingTxns(false);
    }
  };

  useEffect(() => {
    fetchOperators();
    fetchTransactions();
  }, []);

  const EXCLUDED_BANKS = ["yes bank", "hdfc", "kotak", "rbl", "hsbc"];
  const isAllowedBank = (name?: string) => {
    const lower = String(name || "").toLowerCase();
    return !EXCLUDED_BANKS.some((b) => lower.includes(b));
  };

  // Format combobox options for operator dropdown
  const comboboxOptions: ComboboxOption[] = useMemo(() => {
    return operators
      .filter((op) => isAllowedBank(op.biller_name))
      .map((op) => ({
        value: op.biller_id,
        label: op.biller_name,
        badge: "BBPS",
        sublabel: `Biller ID: ${op.biller_id} • ${op.fetch_requirement === "MANDATORY" ? "Fetch Required" : "Adhoc Enabled"}`,
        searchTerms: [op.biller_name, op.biller_id, "credit card", "cc"],
      }));
  }, [operators]);

  // Quick suggestions for major Indian banks
  const comboboxSuggestions: ComboboxSuggestion[] = useMemo(() => {
    const popularKeys = ["SBI", "ICICI", "Axis", "IndusInd", "Baroda"];
    const matched: ComboboxSuggestion[] = [];

    popularKeys.forEach((key) => {
      const found = operators.find(
        (op) => isAllowedBank(op.biller_name) && op.biller_name.toLowerCase().includes(key.toLowerCase())
      );
      if (found) {
        matched.push({
          value: found.biller_id,
          label: found.biller_name,
          shortName: key,
        });
      }
    });

    return matched.slice(0, 5);
  }, [operators]);

  // When operator changes, reset dynamic inputs & fetch result
  const handleOperatorChange = (billerId: string) => {
    setSelectedBillerId(billerId);
    setInputValues({});
    setFetchResult(null);
    setPayAmount("");
  };

  // Handle dynamic input param change
  const handleInputChange = (paramName: string, val: string) => {
    setInputValues((prev) => ({ ...prev, [paramName]: val }));
  };

  // 1. Fetch Outstanding Bill from BillAvenue
  const handleFetchBill = async () => {
    if (!selectedBillerId) {
      toast({ title: "Please select your credit card issuer / bank", variant: "destructive" });
      return;
    }
    if (!customerMobile || customerMobile.trim().length < 10) {
      toast({ title: "Enter a valid 10-digit registered mobile number", variant: "destructive" });
      return;
    }

    // Verify all required dynamic input params are filled
    const missingParams = (activeOperator?.input_params || []).filter((p) => {
      if (p.optional) return false;
      if (p.paramName.toLowerCase().includes("mobile") || p.paramName.toLowerCase().includes("phone")) {
        return !customerMobile || customerMobile.trim().length < 10;
      }
      const v = inputValues[p.paramName];
      return !v || !v.trim();
    });

    if (missingParams.length > 0) {
      toast({
        title: `Missing Required Information`,
        description: `Please enter ${missingParams.map((p) => p.paramName).join(", ")}`,
        variant: "destructive",
      });
      return;
    }

    setFetchingBill(true);
    setFetchResult(null);

    const payloadInputParams = (activeOperator?.input_params || []).map((p) => ({
      paramName: p.paramName,
      paramValue: (p.paramName.toLowerCase().includes("mobile") || p.paramName.toLowerCase().includes("phone"))
        ? customerMobile.trim()
        : (inputValues[p.paramName] || "").trim(),
    }));

    try {
      const res = await apiFetch("/bbps/fetch", {
        method: "POST",
        body: JSON.stringify({
          biller_id: selectedBillerId,
          customer_mobile: customerMobile.trim(),
          biller_adhoc: Boolean(activeOperator?.biller_adhoc),
          input_params: payloadInputParams,
          customer_email: customerEmail.trim() || undefined,
        }),
      });

      if (res && res.success && res.data) {
        setFetchResult(res.data);
        const resolvedAmt = Number(res.data.amount || res.data.billAmount || 0);
        const custName = res.data.customer_name || res.data.biller_response?.customerName || "Card Verified";

        if (resolvedAmt > 0) {
          setPayAmount(String(resolvedAmt));
          toast({
            title: "Card Verified & Bill Fetched! 🎉",
            description: `${custName} • Outstanding bill: ₹${resolvedAmt.toLocaleString("en-IN")}`,
          });
        } else {
          setPayAmount("");
          setNoBillDueModalOpen(true);
          toast({
            title: "Bill Already Paid / No Dues! 🎉",
            description: `${custName} • Zero outstanding balance on this card.`,
          });
        }
      } else {
        toast({
          title: "Fetch Failed",
          description: res.message || "Biller did not return an outstanding bill. You may enter amount manually.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Bill Fetch Error",
        description: err.message || "Failed to fetch bill from BBPS switch.",
        variant: "destructive",
      });
    } finally {
      setFetchingBill(false);
    }
  };

  // 2. Open TPIN Confirmation
  const handleProceedToPay = () => {
    if (!selectedBillerId) {
      toast({ title: "Select Credit Card Issuer", variant: "destructive" });
      return;
    }
    const amt = parseFloat(payAmount);
    if (isNaN(amt) || amt <= 0) {
      toast({ title: "Please enter a valid payment amount", variant: "destructive" });
      return;
    }
    if (amt > 50000) {
      toast({
        title: "Limit Exceeded (Max ₹50,000)",
        description: "Maximum single payment limit is ₹50,000. For higher bills, please pay in multiple slots up to ₹50,000 each.",
        variant: "destructive",
      });
      return;
    }
    if (!customerMobile || customerMobile.trim().length < 10) {
      toast({ title: "Valid mobile number is required", variant: "destructive" });
      return;
    }

    if (amt > 50000) {
      const cleanPan = customerPan.toUpperCase().trim();
      if (!cleanPan || !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(cleanPan)) {
        toast({
          title: "Customer PAN Required",
          description: "Valid 10-character PAN card number is strictly mandatory for transactions exceeding ₹50,000 as per RBI / PMLA guidelines.",
          variant: "destructive",
        });
        return;
      }
    }

    // If fetch is mandatory and not fetched yet
    if (activeOperator?.fetch_requirement === "MANDATORY" && !fetchResult?.request_id) {
      toast({
        title: "Fetch Mandatory",
        description: "This biller requires bill verification first. Click 'Fetch Outstanding Bill'.",
        variant: "destructive",
      });
      return;
    }

    setTpin("");
    setTpinOpen(true);
  };

  // 3. Complete Bill Payment via /bbps/pay
  const handleTpinSubmit = async (tpin: string) => {
    setTpinOpen(false);
    setPaying(true);

    const payloadInputParams = (activeOperator?.input_params || []).map((p) => ({
      paramName: p.paramName,
      paramValue: (inputValues[p.paramName] || "").trim(),
    }));

    try {
      const res = await apiFetch("/bbps/pay", {
        method: "POST",
        body: JSON.stringify({
          biller_id: selectedBillerId,
          biller_name: activeOperator?.biller_name || "Credit Card",
          customer_mobile: customerMobile.trim(),
          amount: parseFloat(payAmount),
          input_params: payloadInputParams,
          fetch_request_id: fetchResult?.request_id || undefined,
          biller_response: fetchResult?.biller_response || undefined,
          additional_info: fetchResult?.additional_info || undefined,
          customer_pan: customerPan ? customerPan.toUpperCase().trim() : undefined,
          biller_adhoc: Boolean(activeOperator?.biller_adhoc),
          payment_mode: paymentMode || "Internet Banking",
          tpin,
        }),
      });

      if (res && res.success) {
        setReceiptData(res.data);
        setReceiptOpen(true);
        toast({
          title: "Payment Successful! 💳",
          description: `₹${payAmount} paid for ${activeOperator?.biller_name || "Credit Card"}`,
        });
        // Reset form
        setPayAmount("");
        setFetchResult(null);
        fetchTransactions();
      } else {
        toast({
          title: "Payment Failed",
          description: res.message || "Failed to process bill payment",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Transaction Error",
        description: err.message || "An unexpected error occurred while processing payment.",
        variant: "destructive",
      });
    } finally {
      setPaying(false);
    }
  };

  // 4. Live Status Check
  const handleCheckStatus = async (refId: string) => {
    setCheckingStatusId(refId);
    try {
      const res = await apiFetch(`/bbps/${encodeURIComponent(refId)}/check-status`, {
        method: "POST",
      });
      if (res && res.success) {
        toast({
          title: `Status: ${res.data?.status?.toUpperCase() || "Updated"}`,
          description: `Ref: ${refId} • Txn ID: ${res.data?.txn_ref_id || "N/A"}`,
        });
        fetchTransactions();
      } else {
        toast({ title: "Status Check Failed", description: res.message, variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Check Error", description: err.message, variant: "destructive" });
    } finally {
      setCheckingStatusId(null);
    }
  };

  if (serviceBlockedMessage && role !== "admin") {
    return (
      <div className="max-w-xl mx-auto my-12 p-6 sm:p-8 bg-card border border-border/80 rounded-2xl shadow-sm text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-amber-500/10 text-amber-600 mx-auto flex items-center justify-center">
          <Clock className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            BBPS QR Service Closed
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
            {serviceBlockedMessage}
          </p>
        </div>
        <div className="p-3 bg-muted/40 rounded-xl text-xs text-muted-foreground border border-border/60">
          Night Cutoff window is active (10:30 PM to 06:00 AM IST). Utility bill payments will resume when enabled by Admin.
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
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-700 p-6 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-white/95 border border-white/30 flex items-center justify-center shrink-0 p-1 shadow-sm">
            <ServiceLogo serviceKey="bbps" className="w-10 h-10" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">BBPS QR Credit Card Bill Payment</h1>
              <Badge variant="outline" className="bg-white/15 text-white border-white/30 text-[10px] tracking-wide uppercase font-semibold">
                BBPS QR
              </Badge>
            </div>
            <p className="text-sm text-white/80 mt-1">
              Official Bharat Connect (BBPS) Integration • Instant Fetch & Real-Time Settlement
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchTransactions}
            className="bg-white/10 border-white/20 text-white hover:bg-white/20 h-9"
          >
            <RefreshCw className="w-4 h-4 mr-1.5" /> Refresh
          </Button>
        </div>
      </div>

      {/* Main Payment Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Form: Biller & Dynamic Parameters */}
        <div className="lg:col-span-7 space-y-5">
          <Card className="border border-border shadow-sm">
            <CardHeader className="pb-3 border-b border-border/60">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-primary" />
                    Select Credit Card Issuer / Bank
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Choose from all nationalized & private credit card issuers supported on BBPS
                  </CardDescription>
                </div>
                {activeOperator && (
                  <Badge variant="outline" className="text-xs bg-primary/5 text-primary border-primary/20">
                    {activeOperator.fetch_requirement === "MANDATORY" ? "Fetch Required" : "Adhoc Allowed"}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              {/* Operator Combobox */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-foreground">Credit Card Issuer *</Label>
                <SearchableCombobox
                  options={comboboxOptions}
                  value={selectedBillerId}
                  onChange={handleOperatorChange}
                  placeholder="Search bank e.g. SBI, HDFC, ICICI, Axis..."
                  searchPlaceholder="Type bank or issuer name to filter..."
                  emptyText="No credit card biller found matching your search."
                  suggestions={comboboxSuggestions}
                  suggestionsTitle="Popular Card Issuers"
                  disabled={loadingOperators}
                />
              </div>

              {/* Dynamic Parameter Inputs according to biller's input_params (excluding mobile to prevent duplicate) */}
              {activeOperator && activeOperator.input_params && (
                <div className="space-y-3 pt-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-primary" />
                    Required Card Information
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeOperator.input_params
                      .filter((p) => !p.paramName.toLowerCase().includes("mobile") && !p.paramName.toLowerCase().includes("phone"))
                      .map((param) => {
                      const isCardParam =
                        param.paramName.toLowerCase().includes("card") ||
                        param.paramName.toLowerCase().includes("digit") ||
                        param.maxLength === "4";

                      if (isCardParam) {
                        const val = inputValues[param.paramName] || "";
                        return (
                          <div key={param.paramName} className="space-y-1.5 sm:col-span-2">
                            <Label className="text-xs font-semibold text-foreground flex items-center justify-between">
                              <span className="flex items-center gap-1.5">
                                <CreditCard className="w-3.5 h-3.5 text-primary" />
                                Last 4 Digits of Credit Card {!param.optional && <span className="text-destructive">*</span>}
                              </span>
                              <span className="text-[10px] text-muted-foreground font-mono">4 Digits Only</span>
                            </Label>
                            
                            <div className="flex items-center gap-3">
                              <div className="relative flex-1">
                                <Input
                                  placeholder="e.g. 8004"
                                  value={val}
                                  onChange={(e) => handleInputChange(param.paramName, e.target.value.replace(/\D/g, "").slice(0, 4))}
                                  maxLength={4}
                                  className="h-11 text-base font-mono font-bold tracking-widest bg-secondary/40 pl-3 text-center"
                                  autoFocus
                                />
                              </div>
                              <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-secondary/50 border border-border text-xs font-mono shrink-0">
                                <span className="text-muted-foreground tracking-widest">•••• •••• ••••</span>
                                <span className="font-bold text-primary tracking-wider">{val ? val.padEnd(4, "•") : "••••"}</span>
                              </div>
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              As per RBI & BBPS guidelines, do not enter full 16 digits. Enter only the last 4 digits of your card.
                            </p>
                          </div>
                        );
                      }

                      return (
                        <div key={param.paramName} className="space-y-1.5">
                          <Label className="text-xs text-foreground">
                            {param.paramName} {!param.optional && <span className="text-destructive">*</span>}
                          </Label>
                          <Input
                            placeholder={`Enter ${param.paramName}`}
                            value={inputValues[param.paramName] || ""}
                            onChange={(e) => handleInputChange(param.paramName, e.target.value)}
                            maxLength={Number(param.maxLength) || 30}
                            className="h-10 text-sm font-mono tracking-wide"
                          />
                          {param.minLength && (
                            <p className="text-[10px] text-muted-foreground">
                              Min: {param.minLength} • Max: {param.maxLength} characters ({param.dataType || "Text"})
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Customer Registered Mobile Number (Single Mandatory Field) */}
              <div className="pt-1">
                <div className="space-y-1.5">
                  <Label className="text-xs text-foreground">Registered Mobile Number *</Label>
                  <Input
                    placeholder="10-digit mobile number"
                    value={customerMobile}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "").slice(0, 10);
                      setCustomerMobile(val);
                      (activeOperator?.input_params || []).forEach((p) => {
                        if (p.paramName.toLowerCase().includes("mobile") || p.paramName.toLowerCase().includes("phone")) {
                          handleInputChange(p.paramName, val);
                        }
                      });
                    }}
                    maxLength={10}
                    className="h-10 text-sm font-mono"
                  />
                  <p className="text-[10px] text-muted-foreground">For BBPS instant SMS confirmation</p>
                </div>
              </div>

              {/* Fetch Bill Action Button */}
              {activeOperator && (
                <div className="pt-2">
                  <Button
                    type="button"
                    onClick={handleFetchBill}
                    disabled={fetchingBill || !selectedBillerId || customerMobile.length < 10}
                    className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold gap-2 shadow-sm"
                  >
                    {fetchingBill ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Verifying & Fetching Bill...
                      </>
                    ) : (
                      <>
                        <Search className="w-4 h-4" /> Fetch Outstanding Bill
                      </>
                    )}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Form: Bill Details & Payment Action */}
        <div className="lg:col-span-5 space-y-5">
          <Card className="border border-border shadow-sm">
            <CardHeader className="pb-3 border-b border-border/60">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-500" />
                Bill Details & Payment
              </CardTitle>
              <CardDescription className="text-xs">
                Review verified biller info and authorize transaction
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              {/* Fetched Bill Info Card */}
              {fetchResult ? (
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.04] space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-emerald-500/20">
                    <div>
                      <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-primary" />
                        {fetchResult.biller_name || fetchResult.biller_response?.billerName || activeOperator?.biller_name || "Credit Card"}
                      </span>
                      {fetchResult.biller_response?.billNumber && (
                        <div className="text-[10px] text-muted-foreground font-mono">
                          Ref: {fetchResult.biller_response.billNumber}
                        </div>
                      )}
                    </div>
                    <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-200 text-[10px] gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                      Bill Verified ✓
                    </Badge>
                  </div>

                  {/* Customer, Card & Dates Grid */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="col-span-2 sm:col-span-1 bg-background/60 p-2 rounded-lg border border-border/40">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="text-[10px] text-muted-foreground block uppercase font-medium">Customer Name</span>
                        {(() => {
                          const name = fetchResult.customer_name || fetchResult.biller_response?.customerName || "";
                          const isMasked = /X{2,}|[A-Z]X[A-Z]X/i.test(name);
                          return isMasked ? (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-semibold" title="RBI & NPCI Privacy Norm: Bank intentionally masks cardholder name with X">
                              Bank Masked (RBI Privacy)
                            </span>
                          ) : null;
                        })()}
                      </div>
                      <span className="font-bold text-foreground block truncate" title={fetchResult.customer_name || fetchResult.biller_response?.customerName}>
                        {fetchResult.customer_name || fetchResult.biller_response?.customerName || "Bank Verified Cardholder"}
                      </span>
                    </div>
                    <div className="col-span-2 sm:col-span-1 bg-background/60 p-2 rounded-lg border border-border/40">
                      <span className="text-[10px] text-muted-foreground block uppercase font-medium">Card Number</span>
                      <span className="font-mono font-semibold text-foreground">
                        •••• •••• •••• {Object.entries(inputValues).find(([k]) => k.toLowerCase().includes("card") || k.toLowerCase().includes("digit"))?.[1]?.slice(-4) || "••••"}
                      </span>
                    </div>

                    {(fetchResult.bill_date || fetchResult.biller_response?.billDate) && (
                      <div className="bg-background/60 p-2 rounded-lg border border-border/40">
                        <span className="text-[10px] text-muted-foreground block uppercase font-medium">Bill Date</span>
                        <span className="font-medium text-foreground flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-muted-foreground" />
                          {fetchResult.bill_date || fetchResult.biller_response?.billDate}
                        </span>
                      </div>
                    )}

                    {(fetchResult.due_date || fetchResult.biller_response?.dueDate) && (
                      <div className="bg-background/60 p-2 rounded-lg border border-border/40">
                        <span className="text-[10px] text-muted-foreground block uppercase font-medium">Due Date</span>
                        <span className="font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {fetchResult.due_date || fetchResult.biller_response?.dueDate}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Amount Breakdown Section */}
                  <div className="pt-2 border-t border-emerald-500/20 space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Amount Breakdown
                    </span>
                    <div className="p-3 rounded-lg bg-background/90 border border-emerald-500/25 space-y-1.5 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground font-medium">
                          {Number(fetchResult.amount || 0) > 0 ? "Total Bill Due:" : "Bill Status:"}
                        </span>
                        <span className="font-bold text-base text-emerald-600">
                          {Number(fetchResult.amount || 0) > 0
                            ? `₹${Number(fetchResult.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
                            : "Paid / No Bill Due (₹0.00)"}
                        </span>
                      </div>

                      {Number(fetchResult.min_bill_amount || fetchResult.biller_response?.minBillAmount || 0) > 0 && (
                        <div className="flex justify-between items-center text-[11px] pt-1 border-t border-border/40">
                          <span className="text-muted-foreground">Minimum Amount Due:</span>
                          <span className="font-semibold text-amber-600">
                            ₹{Number(fetchResult.min_bill_amount || fetchResult.biller_response?.minBillAmount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      )}

                      {Number(fetchResult.max_bill_amount || fetchResult.biller_response?.maxBillAmount || 0) > 0 && (
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-muted-foreground">Maximum Permissible Amount:</span>
                          <span className="font-medium text-muted-foreground font-mono">
                            ₹{Number(fetchResult.max_bill_amount || fetchResult.biller_response?.maxBillAmount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Quick 1-Click Pay Buttons */}
                    <div className="flex items-center gap-2 pt-1 flex-wrap">
                      {Number(fetchResult.min_bill_amount || fetchResult.biller_response?.minBillAmount || 0) > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setPayAmount(String(fetchResult.min_bill_amount || fetchResult.biller_response?.minBillAmount))}
                          className="h-8 text-[11px] font-semibold border-amber-500/40 text-amber-600 hover:bg-amber-500/10 flex-1"
                        >
                          ⚡ Pay Min Due: ₹{Number(fetchResult.min_bill_amount || fetchResult.biller_response?.minBillAmount).toLocaleString("en-IN")}
                        </Button>
                      )}
                      {Number(fetchResult.amount || 0) > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setPayAmount(String(fetchResult.amount))}
                          className="h-8 text-[11px] font-semibold border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10 flex-1"
                        >
                          💳 Pay Full Due: ₹{Number(fetchResult.amount).toLocaleString("en-IN")}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-6 rounded-xl border border-dashed border-border text-center space-y-2 bg-muted/20">
                  <AlertCircle className="w-6 h-6 text-muted-foreground mx-auto" />
                  <div className="text-xs font-semibold text-foreground">No Bill Fetched Yet</div>
                  <p className="text-[11px] text-muted-foreground max-w-xs mx-auto">
                    Select your bank, enter card details, and click &quot;Proceed to Pay Bill&quot; to complete your credit card payment.
                  </p>
                </div>
              )}

              {/* Amount to Pay */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-foreground">Payment Amount (₹) *</Label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-muted-foreground font-semibold">₹</span>
                  <Input
                    type="number"
                    placeholder="Enter amount to pay"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="pl-8 h-11 text-base font-bold font-mono"
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                  <span>Min ₹1 • Max ₹1,00,000 (Per Txn)</span>
                  <span>Any Custom Amount Allowed</span>
                </div>

                {/* Quick Amount Chips */}
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[10px] font-medium text-muted-foreground">Quick:</span>
                  {[500, 1000, 2000, 5000, 10000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPayAmount(String(preset))}
                      className="px-2 py-0.5 rounded-lg text-[11px] font-medium border border-border bg-secondary/50 hover:bg-primary/10 hover:text-primary transition-colors"
                    >
                      ₹{preset.toLocaleString("en-IN")}
                    </button>
                  ))}
                </div>
              </div>

              {/* Customer PAN Input (Mandatory for > ₹50,000, or if requested by Biller/Bank) */}
              <div
                className={`p-3.5 rounded-xl border space-y-1.5 transition-all duration-200 ${
                  parseFloat(payAmount || "0") > 50000
                    ? "bg-amber-500/10 border-amber-500/30"
                    : "bg-secondary/20 border-border"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Label
                    className={`text-xs font-bold flex items-center gap-1.5 ${
                      parseFloat(payAmount || "0") > 50000
                        ? "text-amber-700 dark:text-amber-400"
                        : "text-foreground"
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Customer PAN Number {parseFloat(payAmount || "0") > 50000 ? "* (Mandatory > ₹50,000)" : "(Optional / If required by Bank)"}
                  </Label>
                  {parseFloat(payAmount || "0") > 50000 ? (
                    <Badge variant="outline" className="text-[10px] bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-400/40">
                      RBI Mandatory
                    </Badge>
                  ) : (
                    <span className="text-[10px] text-muted-foreground font-mono">10 Characters</span>
                  )}
                </div>
                <Input
                  placeholder="e.g. ABCDE1234F"
                  value={customerPan}
                  onChange={(e) => setCustomerPan(e.target.value.toUpperCase().slice(0, 10))}
                  className={`font-mono uppercase font-bold text-sm bg-background ${
                    parseFloat(payAmount || "0") > 50000
                      ? "border-amber-500/40 focus-visible:ring-amber-500"
                      : "border-border"
                  }`}
                  maxLength={10}
                />
                <p className="text-[10px] text-muted-foreground">
                  {parseFloat(payAmount || "0") > 50000
                    ? "Transactions exceeding ₹50,000 strictly require a valid 10-character alphanumeric PAN as per RBI & PMLA compliance guidelines."
                    : "Enter PAN card number if your bank or biller requires it for high-value or tax verification."}
                </p>
              </div>

              {/* Payment Summary */}
              <div className="p-3.5 rounded-xl border bg-muted/30 space-y-1.5 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Bill Amount:</span>
                  <span className="font-semibold text-foreground">
                    ₹{parseFloat(payAmount || "0").toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>BBPS Convenience Fee:</span>
                  <span className="font-semibold text-foreground">₹0.00</span>
                </div>
                <div className="flex justify-between font-bold text-foreground pt-1.5 border-t border-border/80 text-sm">
                  <span>Total Payable:</span>
                  <span className="text-primary">
                    ₹{parseFloat(payAmount || "0").toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Proceed to Pay Action Button */}
              <Button
                type="button"
                onClick={handleProceedToPay}
                disabled={paying || !selectedBillerId || !payAmount || parseFloat(payAmount) <= 0}
                className="w-full h-12 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-bold text-sm tracking-wide gap-2 shadow-md"
              >
                {paying ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" /> Authorizing Payment...
                  </>
                ) : (
                  <>
                    <Wallet className="w-5 h-5" /> Proceed to Pay Bill
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recent Transactions Table */}
      <Card className="border border-border shadow-sm">
        <CardHeader className="pb-3 border-b border-border/60 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" />
              Recent BBPS QR Credit Card Bill Payments
            </CardTitle>
            <CardDescription className="text-xs">
              History of real-time Bharat BillPay credit card settlements
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchTransactions}
            disabled={loadingTxns}
            className="h-8 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingTxns ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 border-b border-border text-muted-foreground text-[11px] uppercase tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4 text-left">Date & Time</th>
                  <th className="py-3 px-4 text-left">Reference / Txn ID</th>
                  <th className="py-3 px-4 text-left">Card Issuer</th>
                  <th className="py-3 px-4 text-left">Card / Consumer</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-muted-foreground text-xs">
                      {loadingTxns ? "Loading transactions..." : "No BBPS credit card payments recorded yet."}
                    </td>
                  </tr>
                ) : (
                  transactions.map((txn) => {
                    const st = statusConfig[txn.status] || statusConfig.pending;
                    const StatusIcon = st.icon;
                    return (
                      <tr key={txn.id} className="hover:bg-muted/20 transition-colors">
                        <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                          {new Date(txn?.created_at || Date.now()).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-medium text-foreground">
                          {txn.reference_id}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-foreground">
                          {txn.biller_name}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-muted-foreground">
                          {txn.consumer}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-foreground">
                          ₹{Number(txn?.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${st.badge}`}>
                            <StatusIcon className="w-3 h-3" />
                            {(txn?.status || "PENDING").toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={checkingStatusId === txn.reference_id}
                            onClick={() => handleCheckStatus(txn.reference_id)}
                            className="h-7 px-2 text-[11px] gap-1 border-primary/20 text-primary hover:bg-primary/5"
                          >
                            <RefreshCw className={`w-3 h-3 ${checkingStatusId === txn.reference_id ? "animate-spin" : ""}`} />
                            Status
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* TPIN Verification Dialog */}
      <Dialog open={tpinOpen} onOpenChange={setTpinOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <ShieldCheck className="w-5 h-5 text-primary" />
              Authorize Bharat BillPay Payment
            </DialogTitle>
            <DialogDescription className="text-xs">
              Enter your 4-digit Transaction PIN (TPIN) to confirm wallet debit of{" "}
              <strong className="text-foreground">₹{Number(payAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="p-3 bg-muted/40 rounded-xl space-y-1.5 text-xs border border-border/50">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Biller / Bank:</span>
                <span className="font-semibold text-foreground">{activeOperator?.biller_name || selectedBillerId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Customer Mobile:</span>
                <span className="font-mono font-semibold text-foreground">{customerMobile}</span>
              </div>
              {fetchResult?.biller_response?.customerName && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Account Holder:</span>
                  <span className="font-semibold text-foreground">{fetchResult.biller_response.customerName}</span>
                </div>
              )}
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
                onClick={() => handleTpinSubmit(tpin)}
                disabled={paying || tpin.length < 4}
                className="rounded-xl h-9 gap-1 font-semibold"
              >
                {paying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                Confirm & Pay
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Official BBPS Receipt Modal */}
      <Dialog open={receiptOpen} onOpenChange={setReceiptOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto mb-2">
              <Check className="w-6 h-6" />
            </div>
            <DialogTitle className="text-center text-lg font-bold">Bharat BillPay Official Receipt</DialogTitle>
            <DialogDescription className="text-center text-xs">
              Transaction Successfully Processed & Settled via Bharat Connect (BBPS)
            </DialogDescription>
          </DialogHeader>

          {receiptData && (
            <div className="space-y-3 py-2 text-xs">
              <div className="p-3.5 rounded-xl bg-muted/40 border space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Biller Name:</span>
                  <span className="font-semibold text-foreground">{receiptData.biller_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Credit Card / Account:</span>
                  <span className="font-mono text-foreground">{receiptData.masked_account}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">BBPS Reference ID:</span>
                  <span className="font-mono font-bold text-foreground">{receiptData.reference_id}</span>
                </div>
                {receiptData.txn_ref_id && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Gateway Txn Ref:</span>
                    <span className="font-mono text-foreground">{receiptData.txn_ref_id}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Payment Date:</span>
                  <span className="text-foreground">{new Date(receiptData.date || Date.now()).toLocaleString("en-IN")}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 space-y-1.5">
                <div className="flex justify-between items-center text-sm font-bold">
                  <span>Amount Paid:</span>
                  <span className="text-primary text-base">
                    ₹{Number(receiptData.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground text-[11px]">
                  <span>Status:</span>
                  <span className="font-bold text-emerald-600 uppercase">SUCCESS</span>
                </div>
                <div className="flex justify-between text-muted-foreground text-[11px]">
                  <span>Payment Mode:</span>
                  <span className="text-foreground">Bharat BillPay ({paymentMode || "Internet Banking"})</span>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="flex-row gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => window.print()}
              className="gap-1.5 text-xs h-9 flex-1"
            >
              <Printer className="w-3.5 h-3.5" /> Print Receipt
            </Button>
            <Button
              type="button"
              onClick={() => setReceiptOpen(false)}
              className="text-xs h-9 flex-1"
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bill Already Paid / No Outstanding Due Dialog */}
      <Dialog open={noBillDueModalOpen} onOpenChange={setNoBillDueModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mx-auto p-3 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mb-2 border border-emerald-500/20">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <DialogTitle className="text-center font-bold text-lg text-foreground">
              Bill Already Paid / No Dues! 🎉
            </DialogTitle>
            <DialogDescription className="text-center text-xs text-muted-foreground">
              Your issuing bank reports that there is currently no unpaid bill due for this credit card.
            </DialogDescription>
          </DialogHeader>

          <div className="p-4 rounded-xl bg-secondary/30 border border-border space-y-2.5 text-xs">
            <div className="flex justify-between items-center pb-2 border-b border-border/60">
              <span className="text-muted-foreground font-medium">Biller / Bank:</span>
              <span className="font-semibold text-foreground">{fetchResult?.biller_name || activeOperator?.biller_name || "Credit Card Biller"}</span>
            </div>
            <div className="flex justify-between items-center pb-2 border-b border-border/60">
              <span className="text-muted-foreground font-medium">Customer Name:</span>
              <span className="font-semibold text-foreground">{fetchResult?.customer_name || fetchResult?.biller_response?.customerName || "Cardholder"}</span>
            </div>
            <div className="flex justify-between items-center pt-0.5">
              <span className="text-muted-foreground font-medium">Outstanding Bill Amount:</span>
              <span className="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400">₹0.00 (Zero Due)</span>
            </div>
          </div>

          <div className="text-[11px] text-muted-foreground bg-emerald-500/[0.06] border border-emerald-500/20 p-2.5 rounded-lg flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>All previous billing cycles are settled. If you still wish to make an advance payment towards your card, you can enter a custom amount.</span>
          </div>

          <DialogFooter className="flex sm:flex-row gap-2 mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setNoBillDueModalOpen(false)}
              className="flex-1 text-xs"
            >
              Done / Close
            </Button>
            <Button
              type="button"
              onClick={() => {
                setNoBillDueModalOpen(false);
              }}
              className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold"
            >
              Custom Advance Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
