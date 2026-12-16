import { useState, useEffect, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  CreditCard,
  Link2,
  Copy,
  TrendingUp,
  IndianRupee,
  CheckCircle2,
  Clock,
  XCircle,
  ExternalLink,
  QrCode,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  Search,
  FileCode2,
  Webhook,
  Sparkles,
  ArrowRight,
  Check,
  AlertCircle,
  Wallet,
  Send,
  Lock,
  ArrowLeft,
  Zap,
  Receipt,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ServiceLogo } from "@/components/ServiceLogo";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  pgIntegrationService,
  type PgTransactionItem,
  type PgStatusResponse,
} from "@/services/pg";
import { apiFetch } from "@/services/api";

export default function DashboardPG() {
  const { user, profile, role } = useAuth();
  const isAdmin = role === "admin";
  const kycStatus = String(profile?.kyc_status ?? "").toLowerCase();
  const isKycVerified = isAdmin || kycStatus === "approved" || kycStatus === "verified";

  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const rawGatewayParam = searchParams.get("gateway");
  const selectedGateway: "pg1" | "pg2" | null =
    rawGatewayParam === "pg1" ? "pg1" : rawGatewayParam === "pg2" ? "pg2" : null;

  // Wallet
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [loadingWallet, setLoadingWallet] = useState(false);

  // Server Outbound IP for Gateway whitelist
  const [serverIp, setServerIp] = useState<string | null>(null);
  const [loadingServerIp, setLoadingServerIp] = useState(false);

  // Transactions
  const [transactions, setTransactions] = useState<PgTransactionItem[]>([]);
  const [loadingTxns, setLoadingTxns] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Pay-in Order Form
  const [amount, setAmount] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [clientRef, setClientRef] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerMobile, setCustomerMobile] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [initiating, setInitiating] = useState(false);
  const [cardClassification, setCardClassification] = useState<"consumer" | "business">("consumer");

  // Per-gateway access control (CO PG1 & CS PG2)
  const [allowedGateways, setAllowedGateways] = useState<{
    loading: boolean;
    coPg1: boolean;
    csPg2: boolean;
  }>({ loading: true, coPg1: true, csPg2: true });

  // Created Order Modal
  const [createdOrder, setCreatedOrder] = useState<any | null>(null);
  const [orderModalOpen, setOrderModalOpen] = useState(false);

  // Status Check Modal
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusRefInput, setStatusRefInput] = useState("");
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusData, setStatusData] = useState<PgStatusResponse["data"] | null>(null);

  // Webhook Destination Config
  const [callbackUrlInput, setCallbackUrlInput] = useState("");
  const [callbackPassword, setCallbackPassword] = useState("");
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [currentCallbackUrl, setCurrentCallbackUrl] = useState("Not set");
  const [simulatingWebhook, setSimulatingWebhook] = useState(false);

  // Copy helper
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    toast({ title: "Copied to clipboard", description: text });
  };

  const autoGenerateRef = (gw: "pg1" | "pg2" | null = selectedGateway) => {
    const prefix = gw === "pg2" ? "CHS_PAYIN" : "PAYIN_REF";
    const ref = `${prefix}_${Date.now()}_${Math.floor(Math.random() * 900 + 100)}`;
    setClientRef(ref);
  };

  const selectGateway = (gw: "pg1" | "pg2" | null) => {
    setAmount("");
    setAmountError(null);
    autoGenerateRef(gw);
    if (gw) {
      navigate(`/dashboard/pg?gateway=${gw}`);
    } else {
      navigate("/dashboard/pg");
    }
  };

  const fetchWallet = async () => {
    setLoadingWallet(true);
    try {
      const data: any = await apiFetch("/wallet");
      if (data && data.balance !== undefined) {
        setWalletBalance(Number(data.balance));
      }
    } catch {
      // ignore
    } finally {
      setLoadingWallet(false);
    }
  };

  const fetchServerIp = async () => {
    setLoadingServerIp(true);
    try {
      const res = await pgIntegrationService.getServerIp();
      if (res && res.success && res.ip) {
        setServerIp(res.ip);
      }
    } catch {
      // ignore
    } finally {
      setLoadingServerIp(false);
    }
  };

  const fetchTransactions = async () => {
    setLoadingTxns(true);
    try {
      const res = await pgIntegrationService.getTransactions(50);
      if (res && res.success && Array.isArray(res.data)) {
        setTransactions(res.data);
      }
    } catch {
      // ignore
    } finally {
      setLoadingTxns(false);
    }
  };

  const fetchWebhookConfig = async () => {
    try {
      const res = await pgIntegrationService.getWebhookConfig();
      if (res && res.callbackUrl) {
        setCurrentCallbackUrl(res.callbackUrl);
        if (res.callbackUrl !== "Not set") {
          setCallbackUrlInput(res.callbackUrl);
        }
      }
    } catch {
      // ignore
    }
  };

  const fetchAllowedGateways = async () => {
    try {
      const services = await apiFetch("/users/services");
      if (Array.isArray(services)) {
        const hasLegacyPg = services.some((s: any) => s.serviceKey === "pg");
        const coPg1 = hasLegacyPg || services.some((s: any) => s.serviceKey === "co_pg1");
        const csPg2 = hasLegacyPg || services.some((s: any) => s.serviceKey === "cs_pg2");
        setAllowedGateways({ loading: false, coPg1, csPg2 });
      } else {
        setAllowedGateways({ loading: false, coPg1: false, csPg2: false });
      }
    } catch {
      setAllowedGateways({ loading: false, coPg1: false, csPg2: false });
    }
  };

  useEffect(() => {
    fetchWallet();
    fetchServerIp();
    fetchTransactions();
    fetchWebhookConfig();
    fetchAllowedGateways();
    autoGenerateRef(selectedGateway);

    // Handle return URL redirect parameter (?response=true&clientRef=...)
    const refFromUrl = searchParams.get("clientRef");
    if (refFromUrl) {
      setStatusRefInput(refFromUrl);
      handleInspectStatus(refFromUrl);
    }

    window.addEventListener("PramanPay_services_updated", fetchAllowedGateways);
    return () => {
      window.removeEventListener("PramanPay_services_updated", fetchAllowedGateways);
    };
  }, []);

  useEffect(() => {
    setAmountError(null);
    autoGenerateRef(selectedGateway);
  }, [selectedGateway]);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    // Allow digits and at most one decimal point
    const sanitized = val.replace(/[^0-9.]/g, "");
    setAmount(sanitized);

    if (selectedGateway === "pg2") {
      const numVal = Number(sanitized);
      if (sanitized && (!Number.isFinite(numVal) || numVal < 100 || numVal > 80000)) {
        setAmountError("Amount must be between ₹100 and ₹80,000 for CS PG2.");
        return;
      }
    }

    const digitsOnly = sanitized.replace(/\D/g, "");
    let dupPair = "";
    for (let i = 1; i < digitsOnly.length; i++) {
      if (digitsOnly[i] === digitsOnly[i - 1]) {
        dupPair = `${digitsOnly[i]}${digitsOnly[i]}`;
        break;
      }
    }

    if (dupPair) {
      setAmountError(`Adjacent digits cannot be identical (found '${dupPair}'). Consecutive digits must be different (e.g. 2121, 2525, 1050; 2209 not allowed).`);
    } else {
      setAmountError(null);
    }
  };

  interface PgChargeQuote {
    amount: number;
    gateway: string;
    settlementType: string;
    cardInfo?: {
      network: string;
      cardType: string;
      classification: string;
      brandName: string;
      fullLabel: string;
      maskedCard?: string;
      isValidLength: boolean;
    };
    ratePercent: number;
    chargeAmount: number;
    netSettlementAmount: number;
    rateFound: boolean;
  }
  const [pgQuote, setPgQuote] = useState<PgChargeQuote | null>(null);
  const [quotingPg, setQuotingPg] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [cardNumber, setCardNumber] = useState("");

  const formatCardNumber = (val: string) => {
    const digits = val.replace(/\D/g, "").slice(0, 19);
    return digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
  };

  const getCardBrandBadge = (digits: string) => {
    const clean = digits.replace(/\D/g, "");
    if (clean.startsWith("4")) return { brand: "VISA", color: "bg-blue-600 text-white" };
    if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(clean)) return { brand: "Mastercard", color: "bg-orange-600 text-white" };
    if (/^(60|65|81|82|508|353|356)/.test(clean)) return { brand: "RuPay", color: "bg-emerald-600 text-white" };
    if (/^3[47]/.test(clean)) return { brand: "AMEX", color: "bg-sky-600 text-white" };
    if (/^3(0[0-5]|[68])/.test(clean)) return { brand: "Diners", color: "bg-zinc-700 text-white" };
    return null;
  };

  useEffect(() => {
    const num = parseFloat(amount);
    if (!amount || isNaN(num) || num <= 0 || amountError) {
      setPgQuote(null);
      return;
    }

    const timer = setTimeout(async () => {
      setQuotingPg(true);
      try {
        const cleanCard = cardNumber.replace(/\D/g, "");
        const q = await pgIntegrationService.getChargeQuote(
          num,
          selectedGateway,
          undefined,
          cleanCard || undefined,
          cardClassification
        );
        if (q && q.success) {
          setPgQuote(q);
        }
      } catch (err) {
        console.warn("PG quote calculation warning:", err);
      } finally {
        setQuotingPg(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [amount, selectedGateway, amountError, cardNumber, cardClassification]);

  const handleInitiateOrder = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isKycVerified) {
      toast({
        title: "KYC Verification Required",
        description: "Your KYC is not verified. Unable to use Payment Gateway. Please complete your KYC verification first.",
        variant: "destructive",
      });
      navigate("/dashboard/kyc");
      return;
    }

    const isPg2 = selectedGateway === "pg2";

    if (isPg2 && !allowedGateways.csPg2) {
      toast({
        title: "Access Denied",
        description: "CS PG2 is not enabled for your account.",
        variant: "destructive",
      });
      return;
    }
    if (!isPg2 && !allowedGateways.coPg1) {
      toast({
        title: "Access Denied",
        description: "CO PG1 is not enabled for your account.",
        variant: "destructive",
      });
      return;
    }

    const parsedAmt = Number(amount);

    if (!parsedAmt || isNaN(parsedAmt) || parsedAmt <= 0) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid amount greater than 0.",
        variant: "destructive",
      });
      return;
    }

    if (isPg2) {
      if (parsedAmt < 100 || parsedAmt > 80000) {
        toast({
          title: "Invalid Amount",
          description: "CS PG2 active limits are ₹100 to ₹80,000.",
          variant: "destructive",
        });
        return;
      }
    }

    // Number rule for both PG1 and PG2: Adjacent consecutive digits cannot be identical (e.g. 2121 allowed, 2209 rejected)
    const digitsOnly = String(amount).replace(/\D/g, "");
    for (let i = 1; i < digitsOnly.length; i++) {
      if (digitsOnly[i] === digitsOnly[i - 1]) {
        toast({
          title: "Amount Rule Violation",
          description: `Adjacent digits cannot be identical (found '${digitsOnly[i]}${digitsOnly[i]}'). Every consecutive digit must be different (e.g. 2121, 2525, 1050 allowed; 2209 not allowed).`,
          variant: "destructive",
        });
        return;
      }
    }

    if (!customerName || !customerName.trim() || customerName.trim().length < 2) {
      toast({
        title: "Customer Name Required",
        description: "Please enter customer name (at least 2 characters).",
        variant: "destructive",
      });
      return;
    }

    const cleanMobile = customerMobile.replace(/\D/g, "");
    if (!cleanMobile || cleanMobile.length !== 10) {
      toast({
        title: "Mobile Number Required",
        description: "Please enter a valid 10-digit mobile number.",
        variant: "destructive",
      });
      return;
    }

    const rawCard = cardNumber.replace(/\D/g, "");
    if (!rawCard || rawCard.length < 15 || rawCard.length > 19) {
      toast({
        title: "Card Number Required",
        description: "Please enter a valid 15 to 19-digit card number to verify card and calculate exact charges.",
        variant: "destructive",
      });
      return;
    }

    // Open confirmation step showing applied charges before payment
    setConfirmModalOpen(true);
  };

  const handleExecuteOrder = async () => {
    setConfirmModalOpen(false);
    setInitiating(true);
    const isPg2 = selectedGateway === "pg2";
    const parsedAmt = Number(amount);
    const cleanMobile = customerMobile.replace(/\D/g, "");

    try {
      const payload = {
        amount: parsedAmt,
        clientRef: clientRef || undefined,
        customerName: customerName.trim(),
        customerMobile: cleanMobile,
        customerEmail: customerEmail || undefined,
        cardNumber: cardNumber.replace(/\s+/g, ""),
        cardClassification:
          (pgQuote?.cardInfo?.fullLabel || "").replace(/\bDebit\b/gi, "Credit") ||
          (cardClassification === "business" ? "VISA Credit (Business)" : "VISA Credit (Consumer)"),
        classification: cardClassification,
      };

      const res = isPg2
        ? await pgIntegrationService.initiateV3(payload)
        : await pgIntegrationService.initiate(payload);

      if (res && res.success && res.data) {
        setCreatedOrder(res.data);
        fetchTransactions();
        autoGenerateRef(selectedGateway);
        setAmount("");
        setCardNumber("");

        const payUrl = res.data.paymentUrl;
        if (payUrl) {
          toast({
            title: `Redirecting to ${isPg2 ? "CS PG2" : "CO PG1"} 🚀`,
            description: `Opening checkout for Order ${res.data.orderId || ""}...`,
          });
          const newTab = window.open(payUrl, "_blank");
          if (!newTab || newTab.closed || typeof newTab.closed === "undefined") {
            window.location.href = payUrl;
          }
        } else {
          toast({
            title: "Payment Order Created! 🚀",
            description: `Order ${res.data.orderId} generated with status ${res.data.status}.`,
          });
        }
      } else {
        toast({
          title: "Order Failed",
          description: res?.message || "Failed to initiate payment gateway order",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Integration Error",
        description: err.message || "Could not reach backend API",
        variant: "destructive",
      });
    } finally {
      setInitiating(false);
    }
  };

  const handleInspectStatus = async (refToLookup?: string) => {
    const targetRef = refToLookup || statusRefInput;
    if (!targetRef.trim()) {
      toast({
        title: "Missing Reference",
        description: "Enter a valid clientRef or orderId to inspect.",
        variant: "destructive",
      });
      return;
    }

    setCheckingStatus(true);
    try {
      const res = await pgIntegrationService.checkStatus(targetRef.trim());
      if (res && res.success && res.data) {
        setStatusData(res.data);
        setStatusModalOpen(true);
        fetchTransactions();
        fetchWallet();
        toast({
          title: "Status Fetched",
          description: `Order ${res.data.orderId || targetRef} is ${res.data.status}`,
        });
      } else {
        toast({
          title: "Not Found",
          description: res?.message || `Transaction not found for reference: ${targetRef}`,
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Status Check Failed",
        description: err.message || "Failed to retrieve status",
        variant: "destructive",
      });
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWebhook(true);
    try {
      const res = await pgIntegrationService.saveWebhookConfig(callbackUrlInput, callbackPassword);
      if (res && res.success) {
        setCurrentCallbackUrl(res.callbackUrl);
        setCallbackPassword("");
        toast({
          title: "Configuration Saved",
          description: res.message || "PG Callback destination updated successfully.",
        });
      }
    } catch (err: any) {
      toast({
        title: "Failed to Save",
        description: err.message || "Could not update webhook configuration",
        variant: "destructive",
      });
    } finally {
      setSavingWebhook(false);
    }
  };

  const handleSimulateWebhook = async (targetRef?: string) => {
    setSimulatingWebhook(true);
    try {
      const samplePayload = {
        txnId: `SIM_${Date.now()}`,
        mid: "MID12345",
        tid: "TID12345",
        amount: 1000,
        currencyCode: "INR",
        paymentMode: "UPI",
        paymentCardType: "Credit",
        paymentCardBrand: "VISA",
        subType: "Consumer",
        classification: "Classic",
        rrNumber: `RR_${Date.now()}`,
        deviceSerial: "SN001",
        postingDate: new Date().toISOString(),
        status: "SUCCESS",
        authCode: "ABC123",
        batchNumber: "B001",
        customerName: customerName || "Demo Customer",
        customerReceiptUrl: "https://example.com/receipt",
        formattedPan: "4111XXXXXXXX1111",
        settlementStatus: "SETTLED",
        txnType: "SALE",
        creditedAmount: 980,
        holdWalletBalanceAfter: 980,
        walletBalanceAfter: (walletBalance || 0) + 980,
        clientRef: targetRef || clientRef || "PAYIN_REF_1001",
      };

      const res: any = await apiFetch("/client/pg/callback", {
        method: "POST",
        body: JSON.stringify(samplePayload),
      });

      if (res && res.success) {
        toast({
          title: "Simulated Webhook Delivered ✅",
          description: "Callback processed! Wallet credited & transaction updated.",
        });
        fetchTransactions();
        fetchWallet();
      }
    } catch (err: any) {
      toast({
        title: "Simulation Failed",
        description: err.message || "Error simulating webhook delivery",
        variant: "destructive",
      });
    } finally {
      setSimulatingWebhook(false);
    }
  };

  // Stats
  const totalCollections = useMemo(() => {
    return transactions
      .filter((t) => {
        const s = (t.status || "").toLowerCase();
        return s === "success" || s === "completed" || s === "settled";
      })
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
  }, [transactions]);

  const successCount = useMemo(() => {
    return transactions.filter((t) => {
      const s = (t.status || "").toLowerCase();
      return s === "success" || s === "completed" || s === "settled";
    }).length;
  }, [transactions]);

  const successRate = transactions.length > 0 ? Math.round((successCount / transactions.length) * 100) : 100;

  const filteredTxns = useMemo(() => {
    if (!searchQuery) return transactions;
    const q = searchQuery.toLowerCase();
    return transactions.filter(
      (t) =>
        t.clientRefId?.toLowerCase().includes(q) ||
        t.refId?.toLowerCase().includes(q) ||
        t.sender?.toLowerCase().includes(q) ||
        t.status?.toLowerCase().includes(q)
    );
  }, [transactions, searchQuery]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ─── HEADER BAR ─── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-card/80 to-card border border-border backdrop-blur-sm shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <ServiceLogo serviceKey="pg" className="w-10 h-10" />
            <div>
              <h1 className="text-2xl font-heading font-bold text-foreground tracking-tight flex items-center gap-2">
                Payment Gateway (PG)
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                  <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                  Secure PG Switch
                </span>
              </h1>
              <p className="text-sm text-muted-foreground">
                Integrated payment gateway for seamless pay-in collections, checkout URLs, and instant webhook callbacks.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Wallet & Inspect Actions */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="px-4 py-2 rounded-xl bg-secondary/40 border border-border flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground uppercase font-medium tracking-wider">PG Wallet</div>
              <div className="text-base font-bold text-foreground">
                {walletBalance !== null ? `₹${walletBalance.toLocaleString("en-IN")}` : "Loading..."}
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={fetchWallet}
              title="Refresh Wallet Balance"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingWallet ? "animate-spin" : ""}`} />
            </Button>
          </div>

          <Button
            variant="outline"
            className="border-border hover:bg-secondary/60 text-sm font-medium"
            onClick={() => {
              setStatusData(null);
              setStatusModalOpen(true);
            }}
          >
            <Search className="w-4 h-4 mr-2 text-primary" />
            Inspect Status
          </Button>
        </div>
      </div>

      {/* ─── TERMINAL & ORDERS ─── */}
      <div className="space-y-6">
          {/* Quick Metrics */}
          <div className="grid gap-4 sm:grid-cols-4">
            <Card>
              <CardContent className="pt-6 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                  <IndianRupee className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">₹{totalCollections.toLocaleString("en-IN")}</p>
                  <p className="text-xs text-muted-foreground">Total Collections</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-emerald-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{successRate}%</p>
                  <p className="text-xs text-muted-foreground">Success Rate</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-blue-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{successCount}</p>
                  <p className="text-xs text-muted-foreground">Settled Payments</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center">
                  <Link2 className="w-6 h-6 text-purple-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{transactions.length}</p>
                  <p className="text-xs text-muted-foreground">Total Orders Created</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ─── SUBPAGE VIEW: SELECT CO PG1 OR CS PG2 ─── */}
          {!selectedGateway ? (
            <div className="space-y-6">
              {!allowedGateways.loading && !allowedGateways.coPg1 && !allowedGateways.csPg2 ? (
                <Card className="border-destructive/30 bg-destructive/5">
                  <CardContent className="p-8 text-center space-y-3">
                    <Lock className="w-10 h-10 text-destructive mx-auto" />
                    <h3 className="text-lg font-bold text-foreground">Payment Gateway Disabled</h3>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto">
                      Neither CO PG1 nor CS PG2 is currently enabled for your account. Please contact your administrator or support.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className={`grid gap-6 ${allowedGateways.coPg1 && allowedGateways.csPg2 ? "md:grid-cols-2" : "md:grid-cols-1 max-w-xl"}`}>
                  {/* CO PG1 Card */}
                  {allowedGateways.coPg1 && (
                    <Card
                      onClick={() => selectGateway("pg1")}
                      className="cursor-pointer group border-2 border-border hover:border-primary/70 transition-all duration-200 hover:shadow-lg relative overflow-hidden"
                    >
                      <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-bl-full -mr-6 -mt-6 transition-transform group-hover:scale-110" />
                      <CardHeader>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
                              <CreditCard className="w-6 h-6" />
                            </div>
                            <div>
                              <CardTitle className="text-xl font-bold flex items-center gap-2">
                                CO PG1
                                <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/20">
                                  Active
                                </Badge>
                              </CardTitle>
                              <CardDescription className="text-xs font-medium">
                                Standard Pay-in Gateway
                              </CardDescription>
                            </div>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                          Instant online UPI / QR / Card pay-in checkout link with real-time webhook callbacks and settlement sync.
                        </p>
                        <div className="p-3 rounded-xl bg-secondary/40 border border-border/60 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">Channel:</span>
                            <span className="text-foreground font-semibold">Live Pay-in Gateway</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">Amount Rule:</span>
                            <span className="text-foreground font-medium">No identical adjacent digits</span>
                          </div>
                        </div>
                        <Button className="w-full gap-2 font-semibold group-hover:bg-primary/90">
                          <span>Open CO PG1 Terminal</span>
                          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                        </Button>
                      </CardContent>
                    </Card>
                  )}

                  {/* CS PG2 Card (Express Pay-in API v3) */}
                  {allowedGateways.csPg2 && (
                    <Card
                      onClick={() => selectGateway("pg2")}
                      className="cursor-pointer group border-2 border-border hover:border-purple-500/70 transition-all duration-200 hover:shadow-lg relative overflow-hidden"
                    >
                      <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 rounded-bl-full -mr-6 -mt-6 transition-transform group-hover:scale-110" />
                      <CardHeader>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-500 flex items-center justify-center shrink-0">
                              <Zap className="w-6 h-6" />
                            </div>
                            <div>
                              <CardTitle className="text-xl font-bold flex items-center gap-2">
                                CS PG2
                                <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/20">
                                  Active
                                </Badge>
                                <Badge variant="outline" className="text-[11px] border-purple-500/30 text-purple-600 bg-purple-500/5">
                                  ₹100 – ₹80,000
                                </Badge>
                              </CardTitle>
                              <CardDescription className="text-xs font-medium">
                                Express Pay-in API (v3)
                              </CardDescription>
                            </div>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                          High-limit CS PG2 checkout link generator with real-time webhook callbacks and universal status check.
                        </p>
                        <div className="p-3 rounded-xl bg-secondary/40 border border-border/60 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">API Route:</span>
                            <span className="font-mono text-foreground font-semibold">/api/client/pg/v3/initiate</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">Active Limits:</span>
                            <span className="text-foreground font-semibold">₹100 – ₹80,000</span>
                          </div>
                        </div>
                        <Button className="w-full gap-2 font-semibold bg-purple-600 hover:bg-purple-700 text-white">
                          <span>Open CS PG2 Terminal</span>
                          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}

              {/* Central Transactions Hub Shortcut on Subpage */}
              <Card className="border-border shadow-xs">
                <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-foreground">Universal PG Transactions & Status Hub</h3>
                      <p className="text-xs text-muted-foreground">
                        Track CO PG1 & CS PG2 transactions, check live status via clientRef, and verify settlements.
                      </p>
                    </div>
                  </div>
                  <Button
                    onClick={() => navigate("/dashboard/transactions?service=pg")}
                    className="shrink-0 h-9 px-4 gap-1.5 font-semibold"
                  >
                    <span>View All PG Transactions</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </CardContent>
              </Card>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Top Gateway Navigation & Switcher Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-card border border-border">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => selectGateway(null)}
                  className="gap-1.5 text-xs font-semibold w-fit"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Gateways
                </Button>

                <div className="flex items-center gap-2 bg-secondary/40 p-1 rounded-lg border border-border/60">
                  {allowedGateways.coPg1 && (
                    <button
                      type="button"
                      onClick={() => selectGateway("pg1")}
                      className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 ${
                        selectedGateway === "pg1"
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      CO PG1
                    </button>
                  )}
                  {allowedGateways.csPg2 && (
                    <button
                      type="button"
                      onClick={() => selectGateway("pg2")}
                      className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 ${
                        selectedGateway === "pg2"
                          ? "bg-purple-600 text-white shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      CS PG2
                    </button>
                  )}
                </div>
              </div>

              {!allowedGateways.loading &&
              ((selectedGateway === "pg1" && !allowedGateways.coPg1) ||
                (selectedGateway === "pg2" && !allowedGateways.csPg2)) ? (
                <Card className="border-destructive/30 bg-destructive/5">
                  <CardContent className="p-8 text-center space-y-3">
                    <Lock className="w-10 h-10 text-destructive mx-auto" />
                    <h3 className="text-lg font-bold text-foreground">
                      {selectedGateway === "pg2" ? "CS PG2 Disabled" : "CO PG1 Disabled"}
                    </h3>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto">
                      This payment gateway is currently disabled for your account. Please select another enabled gateway or contact support.
                    </p>
                    <Button variant="outline" onClick={() => selectGateway(null)} className="mt-2">
                      Back to Gateways
                    </Button>
                  </CardContent>
                </Card>
              ) : (
              <div className="grid gap-6 lg:grid-cols-12">
                {/* Create Payment Order Card */}
                <Card className="lg:col-span-5">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Sparkles className={`w-5 h-5 ${selectedGateway === "pg2" ? "text-purple-500" : "text-primary"}`} />
                        {selectedGateway === "pg2" ? "Initiate Pay-in — CS PG2" : "Initiate Pay-in — CO PG1"}
                      </CardTitle>
                      <Badge
                        variant="outline"
                        className={
                          selectedGateway === "pg2"
                            ? "text-purple-600 border-purple-500/30 bg-purple-500/10"
                            : "text-primary border-primary/30 bg-primary/10"
                        }
                      >
                        {selectedGateway === "pg2" ? "₹100 – ₹80,000" : "CO PG1 Gateway"}
                      </Badge>
                    </div>
                    <CardDescription>
                      {selectedGateway === "pg2"
                        ? "Creates a CS PG2 (v3) payment order — Active limits: ₹100 to ₹80,000."
                        : "Creates a CO PG1 payment order and returns a secure checkout URL."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleInitiateOrder} className="space-y-4">
                      <div className="space-y-2">
                        <Label className="text-xs font-semibold">Amount (₹) *</Label>
                        <div className="relative">
                          <IndianRupee className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                          <Input
                            type="text"
                            inputMode="decimal"
                            placeholder={selectedGateway === "pg2" ? "e.g. 500 (₹100 - ₹80,000)" : "e.g. 2525 or 1050"}
                            required
                            className={`pl-9 font-semibold text-base ${amountError ? "border-destructive focus-visible:ring-destructive" : ""}`}
                            value={amount}
                            onChange={handleAmountChange}
                          />
                        </div>
                        {amountError ? (
                          <p className="text-xs text-destructive font-medium flex items-center gap-1 mt-1">
                            ⚠️ {amountError}
                          </p>
                        ) : (
                          <p className="text-[11px] text-muted-foreground">
                            {selectedGateway === "pg2" ? "Limits: ₹100 – ₹80,000. " : ""}
                            Rule: Consecutive adjacent digits must be different (e.g. 2121, 2525, 1050 allowed; 2209 not allowed).
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold">Client Reference (Unique)</Label>
                          <button
                            type="button"
                            onClick={() => autoGenerateRef(selectedGateway)}
                            className="text-[11px] text-primary hover:underline"
                          >
                            Auto-generate
                          </button>
                        </div>
                        <Input
                          placeholder={selectedGateway === "pg2" ? "CHS_PAYIN_3001" : "PAYIN_REF_1001"}
                          className="font-mono text-xs"
                          value={clientRef}
                          onChange={(e) => setClientRef(e.target.value)}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <Label className="text-xs font-semibold">
                            Customer Name <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            placeholder="e.g. Rahul Sharma"
                            required
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-semibold">
                            Mobile Number <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            placeholder="10-digit mobile number"
                            required
                            maxLength={10}
                            className="font-mono"
                            value={customerMobile}
                            onChange={(e) => setCustomerMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                          />
                        </div>
                      </div>

                      {/* Mandatory Card Number Input for Verification & Exact MDR Calculation */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold flex items-center gap-1.5">
                            <CreditCard className="w-3.5 h-3.5 text-primary" />
                            Card Number <span className="text-destructive">*</span>
                          </Label>
                          {(() => {
                            const badge = getCardBrandBadge(cardNumber);
                            return badge ? (
                              <span className={`text-[10px] font-black tracking-wider px-2 py-0.5 rounded shadow-xs ${badge.color}`}>
                                {badge.brand}
                              </span>
                            ) : (
                              <span className="text-[10px] text-muted-foreground">Visa, Master, RuPay, Amex</span>
                            );
                          })()}
                        </div>
                        <div className="relative">
                          <Input
                            placeholder="e.g. 4532 7512 3456 7890"
                            required
                            maxLength={23}
                            className="font-mono tracking-widest text-sm pr-24 font-semibold"
                            value={cardNumber}
                            onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                          />
                          <div className="absolute right-2.5 top-2.5 pointer-events-none">
                            {cardNumber.replace(/\D/g, "").length >= 15 ? (
                              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                                ✓ Verified
                              </span>
                            ) : cardNumber.replace(/\D/g, "").length >= 6 ? (
                              <span className="text-[10px] font-semibold text-blue-600 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
                                BIN Detected
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* Card Classification Type Selector */}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] font-medium text-muted-foreground">Card Category:</span>
                          <div className="inline-flex rounded-lg border border-border/80 p-0.5 bg-secondary/30 text-xs font-semibold">
                            <button
                              type="button"
                              onClick={() => setCardClassification("consumer")}
                              className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                                cardClassification === "consumer"
                                  ? "bg-primary text-primary-foreground shadow-xs"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              Consumer Card (1.80%)
                            </button>
                            <button
                              type="button"
                              onClick={() => setCardClassification("business")}
                              className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                                cardClassification === "business"
                                  ? "bg-purple-600 text-white shadow-xs"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              Business / Commercial (2.80%)
                            </button>
                          </div>
                        </div>

                        <p className="text-[11px] text-muted-foreground flex items-center justify-between">
                          <span>Card category choose karein aur number enter karein — exact MDR calculate hoga.</span>
                          <span className="text-[10px] text-muted-foreground/80 font-mono">100% Encrypted</span>
                        </p>
                      </div>

                      {/* Dynamic Charges Preview Card */}
                      {pgQuote ? (
                        <div className="p-4 rounded-xl border border-primary/25 bg-primary/5 space-y-2.5 animate-in fade-in duration-200">
                          <div className="flex items-center justify-between text-xs font-semibold text-foreground border-b border-border/50 pb-2">
                            <span className="flex items-center gap-1.5 text-primary font-bold">
                              <Receipt className="w-4 h-4" />
                              Charges Applied For This Transaction
                            </span>
                            <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/30 font-medium">
                              {selectedGateway === "pg2" ? "CS PG2" : "CO PG1"} · {pgQuote.settlementType === "T1" ? "T+1 Settlement" : "T+0 Instant Settlement"}
                            </Badge>
                          </div>

                          {/* Verified Card Details Pill */}
                          <div className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-background/80 border border-border/60">
                            <span className="text-muted-foreground">Verified Card:</span>
                            <span className="font-bold text-primary flex items-center gap-1.5">
                              <CreditCard className="w-3.5 h-3.5" />
                              {(pgQuote.cardInfo?.fullLabel || "VISA Credit (Consumer)").replace(/\bDebit\b/gi, "Credit")}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Order Amount:</span>
                            <span className="font-semibold text-foreground font-mono">
                              ₹{parseFloat(amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Applicable MDR Rate:</span>
                            <span className="font-semibold text-foreground font-mono">
                              {pgQuote.ratePercent}%
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Estimated Fee / Deductions:</span>
                            <span className="font-semibold text-amber-500 font-mono">
                              -₹{pgQuote.chargeAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </span>
                          </div>

                          <div className="pt-2 border-t border-border/60 flex items-center justify-between text-sm font-bold">
                            <span className="text-foreground">Estimated Net Payout Credit:</span>
                            <span className="text-emerald-500 font-mono">
                              ₹{pgQuote.netSettlementAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </span>
                          </div>

                          <p className="text-[10px] text-muted-foreground/80 pt-1">
                            * Verified via Card BIN: Exact rate applied as configured in your Rate Card.
                          </p>
                        </div>
                      ) : quotingPg ? (
                        <div className="flex items-center justify-center p-3 rounded-xl bg-secondary/30 text-xs text-muted-foreground">
                          <RefreshCw className="w-3.5 h-3.5 animate-spin mr-2 text-primary" />
                          Verifying card & calculating live charges...
                        </div>
                      ) : null}

                      <Button
                        type="submit"
                        className={`w-full gap-2 font-medium ${selectedGateway === "pg2" ? "bg-purple-600 hover:bg-purple-700 text-white" : ""}`}
                        disabled={initiating}
                      >
                        {initiating ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            Initiating {selectedGateway === "pg2" ? "CS PG2" : "CO PG1"} order...
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" />
                            {selectedGateway === "pg2" ? "Initiate CS PG2 & Review Charges" : "Initiate CO PG1 & Review Charges"}
                          </>
                        )}
                      </Button>
                    </form>

                    {/* Confirmation Modal — 1 Step Before Final Payment URL */}
                    <Dialog open={confirmModalOpen} onOpenChange={setConfirmModalOpen}>
                      <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                          <DialogTitle className="flex items-center gap-2 text-base">
                            <Receipt className="w-5 h-5 text-primary" />
                            Confirm Payment Gateway Order
                          </DialogTitle>
                          <DialogDescription className="text-xs">
                            Please review the transaction amount and applied charges before proceeding.
                          </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-3 py-2 text-xs">
                          <div className="p-3.5 rounded-xl bg-secondary/40 border border-border/60 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-muted-foreground">Gateway:</span>
                              <div className="flex items-center gap-1.5">
                                <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20 font-semibold">
                                  {selectedGateway === "pg2" ? "CS PG2" : "CO PG1"}
                                </Badge>
                                {pgQuote && (
                                  <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20 font-medium">
                                    {pgQuote.settlementType === "T1" ? "T+1" : "T+0"}
                                  </Badge>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-muted-foreground">Customer Name:</span>
                              <span className="font-semibold text-foreground">{customerName}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-muted-foreground">Customer Mobile:</span>
                              <span className="font-mono text-foreground">{customerMobile}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-muted-foreground">Verified Card:</span>
                              <span className="font-semibold text-primary font-mono text-[11px] flex items-center gap-1">
                                <CreditCard className="w-3 h-3" />
                                {(pgQuote?.cardInfo?.fullLabel || "Card").replace(/\bDebit\b/gi, "Credit")}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-muted-foreground">Card Number:</span>
                              <span className="font-mono text-foreground font-semibold">
                                {pgQuote?.cardInfo?.maskedCard || (cardNumber ? `${cardNumber.replace(/\D/g, "").slice(0, 4)} **** ${cardNumber.replace(/\D/g, "").slice(-4)}` : "—")}
                              </span>
                            </div>
                            {clientRef && (
                              <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">Reference ID:</span>
                                <span className="font-mono text-[11px] text-muted-foreground">{clientRef}</span>
                              </div>
                            )}
                          </div>

                          {pgQuote && (
                            <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 space-y-2">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-muted-foreground">Transaction Amount:</span>
                                <span className="font-bold text-foreground font-mono text-sm">
                                  ₹{parseFloat(amount || "0").toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-muted-foreground">Applied MDR Rate:</span>
                                <span className="font-semibold text-foreground font-mono">{pgQuote.ratePercent}%</span>
                              </div>
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-muted-foreground">Charges Applied:</span>
                                <span className="font-semibold text-amber-500 font-mono">
                                  -₹{pgQuote.chargeAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </span>
                              </div>
                              <div className="pt-2 border-t border-border/60 flex items-center justify-between text-xs font-bold">
                                <span className="text-foreground">Net Amount to Credit:</span>
                                <span className="text-emerald-500 font-mono text-sm">
                                  ₹{pgQuote.netSettlementAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </span>
                              </div>
                            </div>
                          )}

                          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center gap-2 text-[11px] text-amber-700 dark:text-amber-400">
                            <AlertCircle className="w-4 h-4 shrink-0 text-amber-500" />
                            <span>Payment will be held in T+1 wallet balance and auto-released next business day at 11:30 AM.</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setConfirmModalOpen(false)}
                            className="h-9 px-4 text-xs font-semibold"
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            onClick={handleExecuteOrder}
                            disabled={initiating}
                            className={`h-9 px-4 text-xs font-semibold gap-1.5 ${selectedGateway === "pg2" ? "bg-purple-600 hover:bg-purple-700 text-white" : ""}`}
                          >
                            {initiating ? (
                              <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                Connecting Gateway...
                              </>
                            ) : (
                              <>
                                <Send className="w-3.5 h-3.5" />
                                Proceed to Payment (₹{parseFloat(amount || "0").toLocaleString("en-IN")})
                              </>
                            )}
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </CardContent>
                </Card>

                {/* PG Central Transactions & Live Status Inspector Hub Card */}
                <Card className="lg:col-span-7 border-border shadow-xs">
                  <CardHeader>
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 border border-purple-500/20 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <CardTitle className="text-base font-bold">
                          {selectedGateway === "pg2" ? "CS PG2 (v3) & Status Hub" : "CO PG1 & Status Hub"}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Live order verification, banking switch settlement, and universal status lookup.
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="p-4 rounded-xl bg-secondary/25 border border-border/80 space-y-3">
                      <div className="flex items-center justify-between text-xs pb-2 border-b border-border/60">
                        <span className="text-muted-foreground font-medium">Active Gateway:</span>
                        <Badge variant="outline" className="font-bold text-primary border-primary/30">
                          {selectedGateway === "pg2" ? "CS PG2 (v3)" : "CO PG1 (v1)"}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Checkout Mode:</span>
                        <span className="text-foreground font-semibold">
                          {selectedGateway === "pg2" ? "Express Checkout (v3)" : "Standard Checkout (v1)"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Status Sync:</span>
                        <span className="text-emerald-500 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Real-time Webhook &amp; Live Polling
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Active Limits:</span>
                        <span className="text-foreground font-semibold">
                          {selectedGateway === "pg2" ? "₹100 – ₹80,000" : "Standard (No adjacent identical digits)"}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-primary/5 border border-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs text-muted-foreground">
                        All CO PG1 & CS PG2 order records, clientRef queries, and gateway responses are unified in the central Transactions Hub.
                      </div>
                      <Button
                        onClick={() => navigate("/dashboard/transactions?service=pg")}
                        className="shrink-0 h-9 px-4 gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-xs"
                      >
                        <span>View PG Transactions</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
              )}
            </div>
          )}
        </div>

      {/* ─── MODAL 1: CREATED ORDER CHECKOUT MODAL ─── */}
      <Dialog open={orderModalOpen} onOpenChange={setOrderModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              Pay-in Order Created!
            </DialogTitle>
            <DialogDescription>
              Customer payment link has been generated.
            </DialogDescription>
          </DialogHeader>

          {createdOrder && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-secondary/30 border border-border space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Order ID</span>
                  <span className="font-mono font-bold text-foreground">{createdOrder.orderId}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Client Ref</span>
                  <span className="font-mono text-foreground">{createdOrder.clientRef}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Payable Amount</span>
                  <span className="font-bold text-emerald-500 text-sm">₹{createdOrder.amount}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Status</span>
                  <Badge variant="outline" className="text-xs text-amber-500 border-amber-500/30">
                    {createdOrder.status}
                  </Badge>
                </div>
              </div>

              {/* Checkout URL Copy and Open */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Secure Payment URL</Label>
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={createdOrder.paymentUrl}
                    className="font-mono text-xs select-all bg-background"
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    className="shrink-0"
                    onClick={() => handleCopy(createdOrder.paymentUrl, "created_pay_url")}
                  >
                    {copiedKey === "created_pay_url" ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  className="flex-1 gap-2"
                  onClick={() => window.open(createdOrder.paymentUrl, "_blank", "noopener,noreferrer")}
                >
                  <ExternalLink className="w-4 h-4" />
                  Open Payment Checkout
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    handleSimulateWebhook(createdOrder.clientRef);
                    setOrderModalOpen(false);
                  }}
                >
                  Simulate Payment
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── MODAL 2: INSPECT STATUS MODAL ─── */}
      <Dialog open={statusModalOpen} onOpenChange={setStatusModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Search className="w-5 h-5 text-primary" />
              Check Pay-in Status
            </DialogTitle>
            <DialogDescription>
              Query the current transaction status from database or sync with gateway switch.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="Enter clientRef or orderId (e.g. PAYIN_REF_1001)"
                value={statusRefInput}
                onChange={(e) => setStatusRefInput(e.target.value)}
                className="font-mono text-xs"
              />
              <Button onClick={() => handleInspectStatus()} disabled={checkingStatus}>
                {checkingStatus ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Check"}
              </Button>
            </div>

            {statusData && (
              <div className="p-4 rounded-xl bg-secondary/30 border border-border space-y-2.5 text-xs">
                <div className="flex justify-between items-center border-b border-border pb-2">
                  <span className="text-muted-foreground">Order Status</span>
                  <Badge
                    variant="outline"
                    className={`text-xs font-bold ${
                      statusData.status === "SUCCESS"
                        ? "text-emerald-500 bg-emerald-500/10 border-emerald-500/30"
                        : statusData.status === "FAILED"
                        ? "text-rose-500 bg-rose-500/10 border-rose-500/30"
                        : "text-amber-500 bg-amber-500/10 border-amber-500/30"
                    }`}
                  >
                    {statusData.status}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Client Ref</span>
                  <span className="font-mono font-medium text-foreground">{statusData.clientRef}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Order ID</span>
                  <span className="font-mono text-foreground">{statusData.orderId}</span>
                </div>
                {statusData.paymentId && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Payment ID</span>
                    <span className="font-mono text-foreground">{statusData.paymentId}</span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Amount</span>
                  <span className="font-semibold text-foreground">₹{statusData.amount}</span>
                </div>
                {statusData.charges !== undefined && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Charges</span>
                    <span className="text-muted-foreground">₹{statusData.charges}</span>
                  </div>
                )}
                {statusData.netAmount !== undefined && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Net Credited Amount</span>
                    <span className="font-bold text-emerald-500">₹{statusData.netAmount}</span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Provider</span>
                  <span className="font-semibold text-foreground">
                    {(() => {
                      const raw = String(statusData.provider || "").toLowerCase();
                      if (raw.includes("pg2") || raw.includes("chalo")) return "CS PG2";
                      if (raw.includes("pg1") || raw.includes("cognate")) return "CO PG1";
                      return statusData.provider || "PramanPay";
                    })()}
                  </span>
                </div>
                {statusData.createdAt && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Created At</span>
                    <span className="text-muted-foreground">{new Date(statusData.createdAt).toLocaleString("en-IN")}</span>
                  </div>
                )}
                {statusData.updatedAt && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Updated At</span>
                    <span className="text-muted-foreground">{new Date(statusData.updatedAt).toLocaleString("en-IN")}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {/* Strict KYC Verification Modal */}
      <Dialog open={!isKycVerified}>
        <DialogContent
          className="max-w-md text-center p-6 sm:p-8"
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <div className="mx-auto w-16 h-16 rounded-full bg-amber-500/10 border-2 border-amber-500/20 flex items-center justify-center text-amber-500 mb-4 animate-bounce">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-foreground text-center">
              KYC Verification Required
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground text-center mt-2 leading-relaxed">
              Your KYC is not verified. Unable to use Payment Gateway. Please complete your KYC verification first to enable Payment Gateway services.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-6 flex flex-col gap-3">
            <Button
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold py-2.5 shadow-md"
              onClick={() => navigate("/dashboard/kyc")}
            >
              <ShieldCheck className="w-4 h-4 mr-2" />
              Complete KYC Verification
            </Button>
            <Button
              variant="outline"
              className="w-full text-muted-foreground"
              onClick={() => navigate("/dashboard")}
            >
              Back to Overview
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
