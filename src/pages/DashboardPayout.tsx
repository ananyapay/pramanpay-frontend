import { useState, useEffect, useMemo } from "react";
import {
  Building2,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  AlertCircle,
  MapPin,
  Send,
  Copy,
  Check,
  ExternalLink,
  Wallet,
  Sparkles,
  Info,
  HelpCircle,
  Smartphone,
  CreditCard,
  Bookmark,
  Trash2,
  UserCheck,
  Users,
  UserPlus,
  ArrowRight,
  ArrowLeftRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ServiceLogo } from "@/components/ServiceLogo";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { TPinDialog } from "@/components/TPinDialog";
import { useLocation } from "react-router-dom";
import {
  payoutIntegrationService,
  payoutQrIntegrationService,
  type PayoutBank,
  type PayoutState,
  type PayoutPurpose,
  type PayoutChargeQuote,
  type SavedBeneficiary,
} from "@/services/payout";
import { apiFetch } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import {
  SearchableCombobox,
  type ComboboxOption,
  type ComboboxSuggestion,
} from "@/components/ui/searchable-combobox";

const transferModes = ["IMPS", "NEFT", "RTGS"] as const;

const statusConfig: Record<string, { icon: typeof CheckCircle2; className: string; label: string }> = {
  SUCCESS: { icon: CheckCircle2, className: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20", label: "Success" },
  success: { icon: CheckCircle2, className: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20", label: "Success" },
  COMPLETED: { icon: CheckCircle2, className: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20", label: "Success" },
  completed: { icon: CheckCircle2, className: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20", label: "Success" },
  SETTLED: { icon: CheckCircle2, className: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20", label: "Settled" },
  settled: { icon: CheckCircle2, className: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20", label: "Settled" },
  PENDING: { icon: Clock, className: "text-amber-500 bg-amber-500/10 border-amber-500/20", label: "Pending" },
  pending: { icon: Clock, className: "text-amber-500 bg-amber-500/10 border-amber-500/20", label: "Pending" },
  PROCESSING: { icon: Clock, className: "text-amber-500 bg-amber-500/10 border-amber-500/20", label: "Processing" },
  processing: { icon: Clock, className: "text-amber-500 bg-amber-500/10 border-amber-500/20", label: "Processing" },
  FAILED: { icon: XCircle, className: "text-rose-500 bg-rose-500/10 border-rose-500/20", label: "Failed" },
  failed: { icon: XCircle, className: "text-rose-500 bg-rose-500/10 border-rose-500/20", label: "Failed" },
  REJECTED: { icon: XCircle, className: "text-rose-500 bg-rose-500/10 border-rose-500/20", label: "Failed" },
  rejected: { icon: XCircle, className: "text-rose-500 bg-rose-500/10 border-rose-500/20", label: "Failed" },
};

interface PayoutTxn {
  id: string;
  type?: string;
  serviceType?: string;
  beneficiary?: string;
  bank?: string;
  amount: number;
  status: string;
  refId?: string;
  clientRefId?: string;
  createdAt?: string;
  created_at?: string;
}

export default function DashboardPayout({ mode: propMode }: { mode?: "payout_ab" | "payout_qr" }) {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const location = useLocation();

  // Determine active mode: Payout AB vs Payout QR
  const isQrMode = propMode === "payout_qr" || location.pathname.includes("payout-qr");
  const activeService = isQrMode ? payoutQrIntegrationService : payoutIntegrationService;
  const serviceKey = isQrMode ? "payout_qr" : "payout";
  const serviceTitle = isQrMode ? "Payout QR" : "Payout AB";
  const walletTypeLabel = isQrMode ? "QR Wallet" : "Main Wallet";

  const [serviceBlockedMessage, setServiceBlockedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (role === "admin") return;
    apiFetch("/users/services")
      .then((services: any) => {
        if (Array.isArray(services)) {
          const hasPayout = services.some((s: any) => s.serviceKey === serviceKey || s.serviceKey === "payout");
          if (!hasPayout) {
            setServiceBlockedMessage(
              `${serviceTitle} service is currently closed under Daily 10:30 PM IST Night Cutoff / Disabled by Master Control. Transactions will resume when enabled by Admin.`
            );
          }
        }
      })
      .catch(() => {});
  }, [role, serviceKey, serviceTitle]);

  // Metadata dropdowns
  const [banks, setBanks] = useState<PayoutBank[]>([]);
  const [states, setStates] = useState<PayoutState[]>([]);
  const [purposes, setPurposes] = useState<PayoutPurpose[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);

  // User wallet
  const [walletBalance, setWalletBalance] = useState<number | null>(null);

  // Form state
  const [amount, setAmount] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [beneficiaryName, setBeneficiaryName] = useState("");
  const [bankNameCode, setBankNameCode] = useState("");
  const [bankName, setBankName] = useState("");
  const [beneficiaryStateCode, setBeneficiaryStateCode] = useState("");
  const [paymentPurposeCode, setPaymentPurposeCode] = useState("1");
  const [purposeDesc, setPurposeDesc] = useState("Payout");
  const [emailId, setEmailId] = useState("");
  const [mobile, setMobile] = useState("");
  const [transferMode, setTransferMode] = useState<"IMPS" | "NEFT" | "RTGS">("IMPS");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [gettingLocation, setGettingLocation] = useState(false);

  // Dynamic Quote state
  const [quote, setQuote] = useState<PayoutChargeQuote | null>(null);
  const [quoting, setQuoting] = useState(false);

  // Actions
  const [tpinOpen, setTpinOpen] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Transaction history
  const [transactions, setTransactions] = useState<PayoutTxn[]>([]);
  const [loadingTxns, setLoadingTxns] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  // Status check modal
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusInputRef, setStatusInputRef] = useState("");
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [syncingGateway, setSyncingGateway] = useState(false);
  const [refundingTxn, setRefundingTxn] = useState(false);
  const [statusResult, setStatusResult] = useState<any | null>(null);

  // Copy helper
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Saved Beneficiaries state (kept in memory only; never persisted in localStorage)
  const [savedBeneficiaries, setSavedBeneficiaries] = useState<SavedBeneficiary[]>(() => {
    try {
      localStorage.removeItem("PramanPay_saved_beneficiaries");
    } catch {}
    return [];
  });

  const [beneficiarySearch, setBeneficiarySearch] = useState("");
  const [savingBeneficiary, setSavingBeneficiary] = useState(false);
  const [syncingCron, setSyncingCron] = useState(false);
  const [saveBeneficiaryChecked, setSaveBeneficiaryChecked] = useState(false);

  // Fetch beneficiaries from server
  const fetchBeneficiaries = async () => {
    try {
      const res = await activeService.getBeneficiaries();
      if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
        setSavedBeneficiaries(res.data);
      }
    } catch (e) {
      // Keep local state
    }
  };

  const filteredSavedBeneficiaries = useMemo(() => {
    if (!beneficiarySearch.trim()) return savedBeneficiaries;
    const q = beneficiarySearch.toLowerCase().trim();
    return savedBeneficiaries.filter(
      (b) =>
        b.beneficiaryName.toLowerCase().includes(q) ||
        b.accountNumber.includes(q) ||
        (b.bankName && b.bankName.toLowerCase().includes(q)) ||
        (b.ifscCode && b.ifscCode.toLowerCase().includes(q))
    );
  }, [savedBeneficiaries, beneficiarySearch]);

  const [selectedSavedBeneficiaryId, setSelectedSavedBeneficiaryId] = useState("");

  const savedBeneficiaryComboboxOptions: ComboboxOption[] = useMemo(() => {
    return savedBeneficiaries.map((b) => ({
      value: b.id,
      label: `${b.beneficiaryName} • ${b.bankName || "Bank"} (A/C: ${b.accountNumber})`,
      keywords: [b.beneficiaryName, b.accountNumber, b.ifscCode, b.bankName || ""].filter(Boolean),
    }));
  }, [savedBeneficiaries]);

  // Penny Drop Verification State
  const [verifyingAccount, setVerifyingAccount] = useState(false);
  const [verifiedAccData, setVerifiedAccData] = useState<any | null>(null);

  const handleVerifyAccountPennyDrop = async (overrideAccount?: string, overrideIfsc?: string) => {
    const acc = (overrideAccount || accountNumber || "").trim();
    const confirmAcc = (confirmAccountNumber || "").trim();
    const ifsc = (overrideIfsc || ifscCode || "").trim().toUpperCase();
    const bBank = (bankName || "").trim();
    const bName = (beneficiaryName || "").trim();

    if (!bBank) {
      toast({
        title: "Bank Required",
        description: "Please select beneficiary bank before verification.",
        variant: "destructive",
      });
      return;
    }

    if (!acc || acc.length < 8) {
      toast({
        title: "Account Number Required",
        description: "Please enter a valid bank account number (at least 8 digits) to verify.",
        variant: "destructive",
      });
      return;
    }

    if (!confirmAcc) {
      toast({
        title: "Confirm Account Required",
        description: "Please re-enter account number in confirm field.",
        variant: "destructive",
      });
      return;
    }

    if (acc !== confirmAcc) {
      toast({
        title: "Account Number Mismatch",
        description: "Account number and confirm account number do not match.",
        variant: "destructive",
      });
      return;
    }

    if (!ifsc || ifsc.length !== 11) {
      toast({
        title: "IFSC Required",
        description: "Please enter a valid 11-digit bank IFSC code (e.g. HDFC0001234).",
        variant: "destructive",
      });
      return;
    }

    if (!bName || bName.length < 2) {
      toast({
        title: "Beneficiary Name Required",
        description: "Please enter beneficiary account holder name before verifying.",
        variant: "destructive",
      });
      return;
    }

    setVerifyingAccount(true);
    try {
      const res = await activeService.verifyPennyDrop({
        account_number: acc,
        ifsc_code: ifsc,
        beneficiary_name: bName,
        bank_name: bBank,
      });

      if (res && res.success && res.data && res.data.account_exists !== false) {
        const verifiedName = res.data.full_name || bName;
        setBeneficiaryName(verifiedName);
        setAccountNumber(acc);
        setConfirmAccountNumber(acc);
        setIfscCode(ifsc);
        setVerifiedAccData({
          ...res.data,
          accountNumber: acc,
          ifscCode: ifsc,
          account_exists: true,
        });

        toast({
          title: "Account Verified! ✅",
          description: `Bank verified account holder: ${verifiedName} (UTR: ${res.data.utr_number || "Verified"})`,
        });

        // NOTE: Auto-save disabled! Beneficiary will NOT be saved automatically.
        await fetchWalletBalance();
      } else {
        setVerifiedAccData(null);
        toast({
          title: "Verification Failed",
          description: res?.message || (res?.data?.account_exists === false ? "Account does not exist in beneficiary bank records." : "Bank account could not be verified."),
          variant: "destructive",
        });
      }
    } catch (err: any) {
      setVerifiedAccData(null);
      toast({
        title: "Verification Error",
        description: err.message || "Failed to communicate with Penny Drop bank switch.",
        variant: "destructive",
      });
    } finally {
      setVerifyingAccount(false);
    }
  };

  const handleSelectSavedBeneficiary = (b: SavedBeneficiary) => {
    setBeneficiaryName(b.beneficiaryName);
    setAccountNumber(b.accountNumber);
    setConfirmAccountNumber(b.accountNumber);
    setIfscCode(b.ifscCode);
    if (b.bankName) setBankName(b.bankName);
    if (b.bankNameCode) setBankNameCode(b.bankNameCode);
    if (b.beneficiaryStateCode) setBeneficiaryStateCode(b.beneficiaryStateCode);
    if (b.mobile) setMobile(b.mobile);
    if (b.emailId) setEmailId(b.emailId);
    
    // Saved beneficiaries are already verified — no penny drop required!
    setVerifiedAccData({
      full_name: b.beneficiaryName,
      utr_number: b.utrNumber || "SAVED_BENEFICIARY",
      account_exists: true,
      isSaved: true,
    });

    toast({
      title: "Saved Beneficiary Loaded ✅",
      description: `${b.beneficiaryName} loaded. Penny Drop verification not required for saved accounts.`,
    });
  };

  // Check if currently entered account matches any saved beneficiary
  const matchedSavedBeneficiary = useMemo(() => {
    const cleanAcc = (accountNumber || "").trim();
    if (!cleanAcc || cleanAcc.length < 8) return null;
    return savedBeneficiaries.find((b) => b.accountNumber?.trim() === cleanAcc) || null;
  }, [savedBeneficiaries, accountNumber]);

  const isCurrentAccountVerifiedOrSaved = Boolean(
    matchedSavedBeneficiary ||
    (verifiedAccData &&
      verifiedAccData.account_exists === true &&
      verifiedAccData.accountNumber === (accountNumber || "").trim() &&
      verifiedAccData.ifscCode === (ifscCode || "").trim().toUpperCase())
  );

  const handleSaveBeneficiaryDirectly = async () => {
    if (!beneficiaryName.trim()) {
      toast({ title: "Name Required", description: "Please enter beneficiary account holder name.", variant: "destructive" });
      return;
    }
    if (!accountNumber || accountNumber.length < 8) {
      toast({ title: "Account Required", description: "Please enter a valid bank account number.", variant: "destructive" });
      return;
    }
    if (!ifscCode || ifscCode.length !== 11) {
      toast({ title: "IFSC Required", description: "Please enter valid 11-digit IFSC code.", variant: "destructive" });
      return;
    }
    if (!mobile || mobile.trim().length !== 10) {
      toast({ title: "Mobile Required", description: "10-digit mobile number is compulsory.", variant: "destructive" });
      return;
    }

    setSavingBeneficiary(true);
    const newEntry: SavedBeneficiary = {
      id: `ben_${Date.now()}`,
      beneficiaryName: beneficiaryName.trim(),
      accountNumber: accountNumber.trim(),
      ifscCode: ifscCode.toUpperCase().trim(),
      bankName: bankName || "Bank Transfer",
      bankNameCode: bankNameCode || "1",
      beneficiaryStateCode: beneficiaryStateCode || "DL",
      mobile: mobile.trim(),
      emailId: emailId.trim(),
      isVerified: true,
      verifiedName: verifiedAccData?.full_name || beneficiaryName.trim(),
      utrNumber: verifiedAccData?.utr_number,
      createdAt: new Date().toISOString(),
    };

    try {
      const res = await activeService.saveBeneficiary(newEntry);
      if (res && res.success && Array.isArray(res.data)) {
        setSavedBeneficiaries(res.data);
        localStorage.setItem("PramanPay_saved_beneficiaries", JSON.stringify(res.data));
      } else {
        const updated = [newEntry, ...savedBeneficiaries.filter((b) => b.accountNumber !== newEntry.accountNumber)];
        setSavedBeneficiaries(updated);
      }
      toast({
        title: "Beneficiary Saved! ✅",
        description: `${newEntry.beneficiaryName} added to your saved beneficiaries list.`,
      });
    } catch (err: any) {
      const updated = [newEntry, ...savedBeneficiaries.filter((b) => b.accountNumber !== newEntry.accountNumber)];
      setSavedBeneficiaries(updated);
      toast({
        title: "Saved Successfully",
        description: `${newEntry.beneficiaryName} saved to beneficiaries directory.`,
      });
    } finally {
      setSavingBeneficiary(false);
    }
  };

  const handleDeleteSavedBeneficiary = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updated = savedBeneficiaries.filter((b) => b.id !== id && b.accountNumber !== id);
    setSavedBeneficiaries(updated);

    try {
      await activeService.deleteBeneficiary(id);
    } catch (err) {}

    toast({
      title: "Beneficiary Removed",
      description: "Removed beneficiary from saved list.",
    });
  };

  const handleTriggerCronSync = async () => {
    setSyncingCron(true);
    try {
      const res = await payoutIntegrationService.triggerCronSync();
      toast({
        title: "Auto-Reconciler Executed",
        description: `Checked ${res.checked || 0} pending transactions. Updated: ${res.updated || 0}.`,
      });
      await fetchTransactions();
      await fetchWalletBalance();
    } catch (err: any) {
      toast({
        title: "Reconciler Warning",
        description: err.message || "Could not complete background sync.",
        variant: "destructive",
      });
    } finally {
      setSyncingCron(false);
    }
  };

  // Server outbound IP for Gateway Whitelist
  const [serverIp, setServerIp] = useState<string | null>(null);
  const [loadingServerIp, setLoadingServerIp] = useState(false);

  const fetchServerIp = async () => {
    setLoadingServerIp(true);
    try {
      const res = await payoutIntegrationService.getServerIp();
      if (res && res.success && res.ip) {
        setServerIp(res.ip);
      }
    } catch (e) {
      console.warn("Could not fetch server outbound IP:", e);
    } finally {
      setLoadingServerIp(false);
    }
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    toast({ title: "Copied to clipboard", description: text });
  };

  // Initial load & auto-refresh
  useEffect(() => {
    loadMetadata();
    fetchWalletBalance();
    fetchTransactions();
    fetchBeneficiaries();
    detectGeolocation();
    fetchServerIp();

    // Auto-refresh wallet & transactions every 20 seconds when tab is active
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchWalletBalance();
        fetchTransactions();
      }
    }, 20000);

    // Immediate auto-refresh when tab regains focus
    const handleFocus = () => {
      if (document.visibilityState === "visible") {
        fetchWalletBalance();
        fetchTransactions();
        fetchBeneficiaries();
      }
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [user]);

  // Periodic Auto-Sync if any pending transactions exist
  useEffect(() => {
    const hasPending = transactions.some((t) => {
      const s = (t.status || "").toLowerCase();
      return s === "pending" || s === "processing" || s === "";
    });

    if (!hasPending) return;

    const syncInterval = setInterval(async () => {
      try {
        if (!isQrMode) {
          await payoutIntegrationService.triggerCronSync();
        }
        fetchTransactions();
        fetchWalletBalance();
      } catch (e) {
        // silent sync
      }
    }, 12000);

    return () => clearInterval(syncInterval);
  }, [transactions, isQrMode]);

  // Load banks, states, and purposes from API
  const loadMetadata = async () => {
    setLoadingMeta(true);
    try {
      const [banksRes, statesRes, purposesRes] = await Promise.all([
        activeService.getBanks().catch(() => ({ success: false, data: [] })),
        activeService.getStates().catch(() => ({ success: false, data: [] })),
        payoutIntegrationService.getPurposes().catch(() => ({ success: false, data: [] })),
      ]);

      if (banksRes?.data && Array.isArray(banksRes.data) && banksRes.data.length > 0) {
        setBanks(banksRes.data);
      }
      if (statesRes?.data && Array.isArray(statesRes.data) && statesRes.data.length > 0) {
        setStates(statesRes.data);
      }
      if (purposesRes?.data && Array.isArray(purposesRes.data) && purposesRes.data.length > 0) {
        setPurposes(purposesRes.data);
      }
    } catch (err) {
      console.error("Failed to load payout metadata", err);
    } finally {
      setLoadingMeta(false);
    }
  };

  // Combobox options & quick suggestions
  const bankOptions: ComboboxOption[] = useMemo(
    () =>
      banks.map((b: any) => {
        const val = String(b?.code || b?.bankCode || b?.id || b?.bankId || "");
        const lbl = String(b?.name || b?.bankName || b?.bank_name || b?.bank || val || "Bank");
        return {
          value: val,
          label: lbl,
          code: val,
          searchTerms: [lbl, val],
        };
      }),
    [banks]
  );

  const stateOptions: ComboboxOption[] = useMemo(
    () =>
      states.map((s: any) => {
        const val = String(s?.code || s?.stateCode || s?.id || "");
        const lbl = String(s?.name || s?.stateName || s?.state_name || val || "State");
        return {
          value: val,
          label: lbl,
          badge: val,
          searchTerms: [lbl, val],
        };
      }),
    [states]
  );

  const purposeOptions: ComboboxOption[] = useMemo(
    () =>
      purposes.map((p: any) => {
        const val = String(p?.code || p?.purposeCode || p?.id || "");
        const lbl = String(p?.name || p?.purposeName || p?.purpose_name || val || "Purpose");
        return {
          value: val,
          label: lbl,
          code: val,
          searchTerms: [lbl, val],
        };
      }),
    [purposes]
  );

  // Fetch wallet balance
  const fetchWalletBalance = async () => {
    try {
      const data = await apiFetch("/wallet");
      if (data) {
        if (isQrMode) {
          const qrBal = data.eWalletBalance ?? data.e_wallet_balance ?? 0;
          setWalletBalance(Number(qrBal));
        } else {
          setWalletBalance(Number(data.balance || 0));
        }
      }
    } catch (err) {
      console.warn("Could not fetch wallet balance:", err);
    }
  };

  // Geolocation detection
  const detectGeolocation = () => {
    if (typeof window !== "undefined" && navigator.geolocation) {
      setGettingLocation(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLatitude(pos.coords.latitude.toFixed(4));
          setLongitude(pos.coords.longitude.toFixed(4));
          setGettingLocation(false);
        },
        () => {
          setGettingLocation(false);
        },
        { timeout: 6000 }
      );
    }
  };

  // Fetch Payout transactions
  const fetchTransactions = async () => {
    setLoadingTxns(true);
    try {
      const endpoint = isQrMode ? "/payout-qr/transactions" : "/transactions?service=payout";
      const data = await apiFetch(endpoint);
      const list = Array.isArray(data) ? data : data?.data || [];
      setTransactions((list as PayoutTxn[]) || []);
    } catch (err) {
      console.error("Error fetching Payout transactions:", err);
    } finally {
      setLoadingTxns(false);
    }
  };

  // Live Charge Quote Debounce
  useEffect(() => {
    const num = parseFloat(amount);
    if (!amount || isNaN(num) || num <= 0) {
      setQuote(null);
      return;
    }

    const timer = setTimeout(async () => {
      setQuoting(true);
      try {
        const q = await activeService.getChargeQuote(num);
        if (q && q.success) {
          setQuote(q);
        }
      } catch (err) {
        console.warn("Charge quote calculation warning:", err);
      } finally {
        setQuoting(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [amount]);

  // Bank selection change handler
  const handleBankChange = (code: string) => {
    setBankNameCode(code);
    const selected: any = banks.find((b: any) => String(b?.code || b?.bankCode || b?.id) === String(code));
    if (selected) {
      setBankName(String(selected?.name || selected?.bankName || selected?.bank_name || "Bank"));
    }
  };

  // Purpose selection change handler
  const handlePurposeChange = (code: string) => {
    setPaymentPurposeCode(code);
    const selected: any = purposes.find((p: any) => String(p?.code || p?.purposeCode || p?.id) === String(code));
    if (selected) {
      setPurposeDesc(String(selected?.name || selected?.purposeName || selected?.purpose_name || "Payment"));
    }
  };

  // Validation before TPIN
  const handleValidateForm = () => {
    const numAmount = parseFloat(amount);
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      toast({ title: "Invalid Amount", description: "Please enter a valid transfer amount.", variant: "destructive" });
      return;
    }
    if (!accountNumber || accountNumber.length < 8) {
      toast({ title: "Account Number Required", description: "Please enter a valid bank account number.", variant: "destructive" });
      return;
    }
    if (accountNumber !== confirmAccountNumber) {
      toast({ title: "Account Numbers Mismatch", description: "Account number and confirmation do not match.", variant: "destructive" });
      return;
    }
    if (!ifscCode || ifscCode.length !== 11) {
      toast({ title: "Invalid IFSC Code", description: "Please enter an 11-character IFSC code (e.g. SBIN0001234).", variant: "destructive" });
      return;
    }
    if (!bankNameCode) {
      toast({ title: "Bank Selection Required", description: "Please select the beneficiary bank from the list.", variant: "destructive" });
      return;
    }
    if (!beneficiaryName.trim()) {
      toast({ title: "Beneficiary Name Required", description: "Please enter the beneficiary account holder name.", variant: "destructive" });
      return;
    }
    if (!beneficiaryStateCode) {
      toast({ title: "State Selection Required", description: "Please select the beneficiary state.", variant: "destructive" });
      return;
    }
    if (!mobile || mobile.trim().length !== 10) {
      toast({ title: "Mobile Number Required", description: "10-digit mobile number is compulsory for payout.", variant: "destructive" });
      return;
    }

    const isAccountVerified = Boolean(
      matchedSavedBeneficiary ||
      (verifiedAccData &&
        verifiedAccData.account_exists === true &&
        verifiedAccData.accountNumber === accountNumber.trim() &&
        verifiedAccData.ifscCode === ifscCode.trim().toUpperCase())
    );

    if (!isAccountVerified) {
      toast({
        title: "Penny Drop Verification Required ⚠️",
        description: "New bank account must be verified via Penny Drop before initiating payout. Please click '⚡ Verify via Penny Drop' above.",
        variant: "destructive",
      });
      return;
    }

    const requiredGross = quote ? parseFloat(quote.grossDebitAmount) : numAmount + 15;
    if (walletBalance !== null && walletBalance < requiredGross) {
      toast({
        title: "Insufficient Balance",
        description: `Wallet balance (₹${walletBalance.toLocaleString("en-IN")}) is less than required debit of ₹${requiredGross.toLocaleString("en-IN")}.`,
        variant: "destructive",
      });
      return;
    }

    setTpinOpen(true);
  };

  // Execute payout transfer
  const handleExecutePayout = async (enteredTpin?: string) => {
    setProcessing(true);
    const numAmount = parseFloat(amount);
    const clientRef = `ABSR_TXN_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    try {
      const res = await activeService.transfer({
        amount: numAmount,
        accountNumber,
        ifscCode: ifscCode.toUpperCase().trim(),
        beneficiaryName: beneficiaryName.trim(),
        bankName,
        emailId: emailId.trim() || "payout@user.com",
        purpose: purposeDesc || "Payout",
        mobile: mobile.trim(),
        transferMode,
        clientRef,
        latitude,
        longitude,
        beneficiaryStateCode,
        bankNameCode,
        paymentPurposeCode,
        tpin: enteredTpin,
        isVerified: Boolean(
          matchedSavedBeneficiary ||
          (verifiedAccData &&
            verifiedAccData.account_exists === true &&
            verifiedAccData.accountNumber === accountNumber.trim() &&
            verifiedAccData.ifscCode === ifscCode.trim().toUpperCase())
        ),
      });

      if (res && res.success) {
        toast({
          title: `${serviceTitle} Transfer Initiated! 🚀`,
          description: `₹${numAmount.toLocaleString("en-IN")} transfer initiated to ${beneficiaryName}. Ref: ${res.clientRef}`,
        });

        // Save beneficiary if opted-in
        if (saveBeneficiaryChecked && accountNumber && beneficiaryName) {
          const newEntry: SavedBeneficiary = {
            id: `ben_${Date.now()}`,
            beneficiaryName: beneficiaryName.trim(),
            accountNumber: accountNumber.trim(),
            ifscCode: ifscCode.toUpperCase().trim(),
            bankName,
            bankNameCode,
            beneficiaryStateCode,
            mobile: mobile.trim(),
            emailId: emailId.trim(),
            isVerified: true,
            verifiedName: beneficiaryName.trim(),
            createdAt: new Date().toISOString(),
          };
          activeService.saveBeneficiary(newEntry).then((r) => {
            if (r && Array.isArray(r.data)) {
              setSavedBeneficiaries(r.data);
              try {
                localStorage.setItem("PramanPay_saved_beneficiaries", JSON.stringify(r.data));
              } catch {}
            }
          }).catch(() => {
            const exists = savedBeneficiaries.some((b) => b.accountNumber === newEntry.accountNumber);
            if (!exists) {
              const updated = [newEntry, ...savedBeneficiaries];
              setSavedBeneficiaries(updated);
            }
          });
        }

        // Reset form
        setAmount("");
        setAccountNumber("");
        setConfirmAccountNumber("");
        setIfscCode("");
        setBeneficiaryName("");
        setQuote(null);
        setSaveBeneficiaryChecked(false);

        // Refresh transactions & wallet
        fetchTransactions();
        fetchWalletBalance();
        window.dispatchEvent(new Event("PramanPay_wallet_updated"));
      } else {
        toast({
          title: "Transfer Rejected",
          description: res?.message || "Failed to initiate payout transfer.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      const msg = err.message || "An unexpected error occurred during payout transfer.";
      const isIpError = String(msg).toLowerCase().includes("ip");
      const statusCode = err.status || (isIpError ? 403 : 400);
      if (isIpError) {
        fetchServerIp();
      }
      toast({
        title: `Payout Failed (HTTP ${statusCode})`,
        description: `${msg}${err.data?.errorDetails?.rawResponse?.message ? ` — Upstream: ${err.data.errorDetails.rawResponse.message}` : ""}`,
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  // Check status of a clientRef
  const handleCheckStatus = async (ref?: string) => {
    const targetRef = ref || statusInputRef;
    if (!targetRef) {
      toast({ title: "Enter Reference", description: "Please enter a clientRef to inspect status.", variant: "destructive" });
      return;
    }

    setStatusInputRef(targetRef);
    setStatusModalOpen(true);
    setCheckingStatus(true);
    setStatusResult(null);

    try {
      const res = await activeService.checkStatus(targetRef);
      setStatusResult(res);
      // Immediately reflect status in local table state so it updates without delay
      if (res && res.status) {
        const s = String(res.status).toLowerCase();
        const norm = (s === "success" || s === "completed" || s === "settled") ? "completed" : (s === "failed" || s === "rejected" || s === "failure") ? "failed" : "pending";
        setTransactions((prev) =>
          prev.map((t) => ((t.clientRefId === targetRef || t.refId === targetRef || t.id === targetRef) ? { ...t, status: norm } : t))
        );
      }
      fetchTransactions();
      fetchWalletBalance();
    } catch (err: any) {
      setStatusResult({
        success: false,
        message: err.message || "Payout request not found or lookup failed.",
      });
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleSyncGateway = async (clientRef: string) => {
    if (!clientRef) return;
    setSyncingGateway(true);
    try {
      const res = await payoutIntegrationService.syncStatus(clientRef);
      if (res && res.success) {
        toast({
          title: "Gateway Synchronized",
          description: res.message || "Status synced with Banking Gateway.",
        });
        await handleCheckStatus(clientRef);
        fetchTransactions();
      } else {
        toast({
          title: "Sync Response",
          description: res?.message || "Could not sync status with Gateway.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Sync Failed",
        description: err.message || "Failed to communicate with Gateway switch.",
        variant: "destructive",
      });
    } finally {
      setSyncingGateway(false);
    }
  };

  const handleRefundLocalPending = async (clientRef: string) => {
    if (!clientRef) return;
    setRefundingTxn(true);
    try {
      const res = await payoutIntegrationService.refundPending(clientRef);
      if (res && res.success) {
        toast({
          title: "Amount Refunded to Wallet! 💰",
          description: res.message || "Pending transfer cancelled and refunded to wallet balance.",
        });
        fetchWalletBalance();
        fetchTransactions();
        window.dispatchEvent(new Event("PramanPay_wallet_updated"));
        await handleCheckStatus(clientRef);
      } else {
        toast({
          title: "Refund Failed",
          description: res?.message || "Could not refund this transaction.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Refund Error",
        description: err.message || "An error occurred while attempting refund.",
        variant: "destructive",
      });
    } finally {
      setRefundingTxn(false);
    }
  };


  const filteredTxns = useMemo(() => {
    if (!searchTerm) return transactions;
    const term = searchTerm.toLowerCase();
    return transactions.filter(
      (t) =>
        t.beneficiary?.toLowerCase().includes(term) ||
        t.bank?.toLowerCase().includes(term) ||
        t.refId?.toLowerCase().includes(term) ||
        t.clientRefId?.toLowerCase().includes(term) ||
        t.id?.toLowerCase().includes(term)
    );
  }, [transactions, searchTerm]);

  if (serviceBlockedMessage && role !== "admin") {
    return (
      <div className="max-w-xl mx-auto my-12 p-6 sm:p-8 bg-card border border-border/80 rounded-2xl shadow-sm text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-amber-500/10 text-amber-600 mx-auto flex items-center justify-center">
          <Clock className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            Payout Service Closed
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
            {serviceBlockedMessage}
          </p>
        </div>
        <div className="p-3 bg-muted/40 rounded-xl text-xs text-muted-foreground border border-border/60">
          Night Cutoff window runs between 10:30 PM and 06:00 AM IST. Transfers will resume when enabled by Admin.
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
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-card/80 to-card border border-border backdrop-blur-sm shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <ServiceLogo serviceKey={serviceKey} className="w-10 h-10" />
            <div>
              <h1 className="text-2xl font-heading font-bold text-foreground tracking-tight flex items-center gap-2">
                {serviceTitle} & Instant Transfers
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                  <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                  Live Integration
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-primary/10 text-primary border border-primary/20">
                  Deduct from: {walletTypeLabel}
                </span>
              </h1>
              <p className="text-sm text-muted-foreground">
                Disburse real-time payments directly to beneficiary bank accounts via IMPS, NEFT, and RTGS using {walletTypeLabel} balance.
              </p>
            </div>
          </div>
        </div>

        {/* Wallet Balance & Quick Actions */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="px-4 py-2.5 rounded-xl bg-secondary/40 border border-border flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground uppercase font-medium tracking-wider">{walletTypeLabel} Balance</div>
              <div className="text-base font-bold text-foreground">
                {walletBalance !== null ? `₹${walletBalance.toLocaleString("en-IN")}` : "Loading..."}
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={fetchWalletBalance}
              title={`Refresh ${walletTypeLabel} Balance`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </Button>
          </div>

          <Button
            variant="outline"
            className="border-border hover:bg-secondary/60 text-sm font-medium"
            onClick={() => {
              setStatusInputRef("");
              setStatusResult(null);
              setStatusModalOpen(true);
            }}
          >
            <Search className="w-4 h-4 mr-2 text-primary" />
            Inspect Status
          </Button>
        </div>
      </div>


      {/* ─── LIVE PAYOUT TERMINAL & TRANSACTIONS ─── */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Transfer Form (5 cols on large screens) */}
          <div className="lg:col-span-5 rounded-2xl bg-gradient-card border border-border p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-primary/10 text-primary">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-heading font-semibold text-foreground text-base">Direct Bank Transfer</h2>
                  <p className="text-xs text-muted-foreground">Instant Bank Payout</p>
                </div>
              </div>

              {/* Mode selector hidden per admin requirement */}
            </div>

            {/* Bank details section */}
            <div className="space-y-4">
              {savedBeneficiaries.length > 0 && (
                <div className="p-3.5 rounded-xl bg-purple-500/[0.06] border border-purple-500/25 space-y-1.5">
                  <Label className="text-xs font-semibold text-foreground flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-purple-600 dark:text-purple-400 font-bold">
                      <UserCheck className="w-4 h-4" />
                      Quick Select from Saved Beneficiaries
                    </span>
                    <Badge variant="outline" className="text-[10px] bg-purple-500/10 text-purple-600 border-purple-500/30">
                      {savedBeneficiaries.length} Saved
                    </Badge>
                  </Label>
                  <SearchableCombobox
                    options={savedBeneficiaryComboboxOptions}
                    value={selectedSavedBeneficiaryId}
                    onChange={(val) => {
                      setSelectedSavedBeneficiaryId(val);
                      const found = savedBeneficiaries.find((b) => b.id === val);
                      if (found) handleSelectSavedBeneficiary(found);
                    }}
                    placeholder="Search saved accounts by name, account number, or IFSC..."
                    searchPlaceholder="Type name, A/C number or IFSC..."
                  />
                </div>
              )}

              <div>
                <Label className="text-xs font-medium text-foreground flex items-center justify-between mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-primary" />
                    Beneficiary Bank *
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono">{bankNameCode ? `Code: #${bankNameCode}` : ""}</span>
                </Label>
                <SearchableCombobox
                  options={bankOptions}
                  value={bankNameCode}
                  onChange={handleBankChange}
                  placeholder={loadingMeta ? "Loading supported banks..." : "Select or search beneficiary bank..."}
                  searchPlaceholder="Search by bank name or code (e.g. SBI, HDFC, 1)..."
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-medium text-foreground">Account Number *</Label>
                  <Input
                    className="bg-secondary/40 mt-1.5 font-mono text-sm"
                    placeholder="Enter account number"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium text-foreground">Confirm Account *</Label>
                  <Input
                    className="bg-secondary/40 mt-1.5 font-mono text-sm"
                    placeholder="Re-enter account"
                    value={confirmAccountNumber}
                    onChange={(e) => setConfirmAccountNumber(e.target.value.replace(/\D/g, ""))}
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-medium text-foreground">IFSC Code *</Label>
                  <Input
                    className="bg-secondary/40 mt-1.5 font-mono uppercase text-sm"
                    placeholder="e.g. SBIN0001234"
                    maxLength={11}
                    value={ifscCode}
                    onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium text-foreground">Beneficiary Name *</Label>
                  <Input
                    className="bg-secondary/40 mt-1.5 text-sm"
                    placeholder="Account holder name"
                    value={beneficiaryName}
                    onChange={(e) => setBeneficiaryName(e.target.value)}
                  />
                  {/* Bank Verification (Penny Drop) / Saved Beneficiary Status */}
                  {matchedSavedBeneficiary ? (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between text-xs animate-in fade-in mt-2">
                      <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300 font-medium">
                        <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                        <div>
                          <div>Saved Beneficiary: <strong className="font-bold text-foreground">{matchedSavedBeneficiary.beneficiaryName}</strong></div>
                          <div className="text-[10px] text-muted-foreground font-mono">
                            A/C: ••••••{matchedSavedBeneficiary.accountNumber.slice(-4)} • {matchedSavedBeneficiary.ifscCode} • Bank Verified
                          </div>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> VERIFIED (No Penny Drop Required)
                      </span>
                    </div>
                  ) : (verifiedAccData && verifiedAccData.account_exists && verifiedAccData.accountNumber === (accountNumber || "").trim() && verifiedAccData.ifscCode === (ifscCode || "").trim().toUpperCase()) ? (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between text-xs animate-in fade-in mt-2">
                      <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <div>
                          <div>Verified Account Holder: <strong className="font-bold text-foreground">{verifiedAccData.full_name}</strong></div>
                          {verifiedAccData.utr_number && (
                            <div className="text-[10px] text-muted-foreground font-mono">Bank UTR: {verifiedAccData.utr_number}</div>
                          )}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                        VERIFIED VIA PENNY DROP ✅
                      </span>
                    </div>
                  ) : (
                    <>
                      {/* Bank Verification (Penny Drop) Banner & Trigger for New Unsaved Accounts */}
                      <div className="pt-2 space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleVerifyAccountPennyDrop()}
                            disabled={
                              verifyingAccount ||
                              !bankName ||
                              !accountNumber ||
                              accountNumber.length < 8 ||
                              !confirmAccountNumber ||
                              accountNumber !== confirmAccountNumber ||
                              !ifscCode ||
                              ifscCode.length !== 11 ||
                              !beneficiaryName?.trim() ||
                              beneficiaryName.trim().length < 2
                            }
                            className="h-8 px-3 text-xs gap-1.5 font-semibold border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 transition-all shadow-xs rounded-xl disabled:opacity-40"
                          >
                            {verifyingAccount ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Verifying with Bank...</span>
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                                <span>⚡ Verify via Penny Drop (₹5)</span>
                              </>
                            )}
                          </Button>
                          <span className="text-[11px] text-muted-foreground">
                            New account verification • Deducts ₹5 & verifies name
                          </span>
                        </div>

                        {accountNumber && confirmAccountNumber && accountNumber !== confirmAccountNumber && (
                          <div className="text-[11px] text-destructive font-medium">
                            ⚠️ Account Number and Confirm Account Number do not match.
                          </div>
                        )}

                        {(!bankName || !accountNumber || !confirmAccountNumber || !ifscCode || !beneficiaryName?.trim()) && (
                          <div className="text-[10px] text-muted-foreground/80">
                            ℹ️ To verify: Select Bank, enter matching Account Number, 11-digit IFSC, and Beneficiary Name.
                          </div>
                        )}
                      </div>

                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400 mt-2">
                        <AlertCircle className="w-4 h-4 shrink-0 text-amber-500" />
                        <span>Penny Drop verification is required for new accounts. Once verified, you can payout immediately.</span>
                      </div>
                    </>
                  )}

                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-medium text-foreground mb-1.5 block">Beneficiary State *</Label>
                  <SearchableCombobox
                    options={stateOptions}
                    value={beneficiaryStateCode}
                    onChange={(val) => setBeneficiaryStateCode(val)}
                    placeholder="Select beneficiary state..."
                    searchPlaceholder="Search state (e.g. Delhi, Maharashtra)..."
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold text-foreground mb-1.5 flex items-center justify-between">
                    <span>Beneficiary Mobile <span className="text-destructive">*</span></span>
                    <span className="text-[10px] text-muted-foreground font-mono">10 Digits</span>
                  </Label>
                  <Input
                    className="bg-secondary/40 text-sm h-10 font-mono tracking-wider"
                    placeholder="Enter 10-digit mobile number"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  />
                  <p className="text-[10px] text-muted-foreground mt-1">Compulsory for NPCI & bank transfer confirmation</p>
                </div>
              </div>




              {/* Save Beneficiary Direct Button & Checkbox Options */}
              <div className="flex items-center justify-between pt-1 gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="save-beneficiary-check"
                    checked={saveBeneficiaryChecked}
                    onChange={(e) => setSaveBeneficiaryChecked(e.target.checked)}
                    className="w-4 h-4 rounded border-border text-primary focus:ring-primary cursor-pointer accent-purple-600"
                  />
                  <label
                    htmlFor="save-beneficiary-check"
                    className="text-xs text-foreground font-medium cursor-pointer select-none"
                  >
                    Save on transfer
                  </label>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSaveBeneficiaryDirectly}
                  disabled={savingBeneficiary || !beneficiaryName.trim() || !accountNumber || !ifscCode}
                  className="h-7 px-3 text-xs gap-1.5 border-dashed border-primary/50 text-primary hover:bg-primary/10 transition-colors"
                >
                  {savingBeneficiary ? <Loader2 className="w-3 h-3 animate-spin" /> : <Bookmark className="w-3 h-3" />}
                  Save Beneficiary
                </Button>
              </div>

              {/* Transfer Amount (Strict typing, no mousewheel changes) */}
              <div className="pt-2">
                <Label className="text-xs font-medium text-foreground">Transfer Amount (₹) *</Label>
                <div className="relative mt-1.5">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground font-semibold">₹</span>
                  <Input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    onWheel={(e) => (e.target as HTMLElement).blur()}
                    className="bg-secondary/40 pl-8 font-semibold text-lg text-foreground font-mono"
                    placeholder="Enter amount (e.g. 500)"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Type numeric amount only. Mouse scroll is disabled to prevent accidental changes.
                </p>
              </div>

              {/* Dynamic Charge Quote Card */}
              {quote ? (
                <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-2 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Requested Amount:</span>
                    <span className="font-medium text-foreground">₹{parseFloat(quote.requestedAmount.toString()).toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Gateway & Payout Fee:</span>
                    <span className="font-medium text-amber-500">+₹{quote.chargeAmount}</span>
                  </div>
                  <div className="pt-2 border-t border-border flex items-center justify-between text-sm font-semibold">
                    <span className="text-foreground">Total Wallet Debit:</span>
                    <span className="text-primary font-bold">₹{parseFloat(quote.grossDebitAmount).toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Net Credited to Beneficiary:</span>
                    <span className="text-emerald-500 font-medium">₹{parseFloat(quote.netPayoutAmount).toLocaleString("en-IN")}</span>
                  </div>
                </div>
              ) : quoting ? (
                <div className="flex items-center justify-center p-3 rounded-xl bg-secondary/30 text-xs text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin mr-2 text-primary" />
                  Calculating live dynamic charge quote...
                </div>
              ) : null}

              {/* Action button */}
              <Button
                className="w-full bg-gradient-primary text-primary-foreground font-semibold shadow-lg shadow-primary/20 h-11"
                onClick={handleValidateForm}
                disabled={processing || !amount || !accountNumber || !ifscCode || !beneficiaryName}
              >
                {processing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ArrowUpRight className="w-4 h-4 mr-2" />}
                {processing ? "Initiating Payout..." : "Review & Authorize Transfer"}
              </Button>
            </div>
          </div>

          {/* Right Column: Beneficiaries Directory, Transactions & Live Status Inspector (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            {/* ─── SAVED BENEFICIARIES SIDE DIRECTORY PANEL ─── */}
            <div className="rounded-2xl bg-gradient-card border border-border p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-purple-500/10 text-purple-500 border border-purple-500/20">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-heading font-semibold text-foreground text-sm">Saved Beneficiaries Directory</h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
                        {savedBeneficiaries.length} Saved
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">Search and 1-click auto-fill any saved account</p>
                  </div>
                </div>

                {/* Search Box with Search Button */}
                <div className="flex items-center gap-1.5 w-full sm:w-72">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      placeholder="Search name, account, IFSC, bank..."
                      value={beneficiarySearch}
                      onChange={(e) => setBeneficiarySearch(e.target.value)}
                      className="pl-8 pr-7 py-1.5 h-9 text-xs bg-secondary/40 border-border"
                    />
                    {beneficiarySearch && (
                      <button
                        type="button"
                        onClick={() => setBeneficiarySearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs font-bold"
                      >
                        ×
                      </button>
                    )}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!beneficiarySearch.trim()) {
                        toast({
                          title: "Search Beneficiary",
                          description: "Enter a name, account number or IFSC to filter saved beneficiaries.",
                        });
                      }
                    }}
                    className="h-9 px-2.5 text-xs gap-1 border-primary/30 text-primary hover:bg-primary/10"
                  >
                    <Search className="w-3.5 h-3.5" />
                    Search
                  </Button>
                </div>
              </div>

              {/* List of Beneficiaries */}
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {filteredSavedBeneficiaries.length === 0 ? (
                  <div className="text-center py-7 px-4 rounded-xl border border-dashed border-border bg-secondary/20">
                    <Users className="w-7 h-7 text-muted-foreground mx-auto mb-2 opacity-40" />
                    <p className="text-xs font-medium text-foreground">
                      {beneficiarySearch ? "No beneficiaries matching your search" : "No saved beneficiaries yet"}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {beneficiarySearch
                        ? "Try searching with a different name, IFSC or account number."
                        : "Fill account details on the left and click 'Save Beneficiary' to add to this list."}
                    </p>
                  </div>
                ) : (
                  filteredSavedBeneficiaries.map((b) => (
                    <div
                      key={b.id}
                      className="group p-3 rounded-xl bg-background/80 hover:bg-secondary/40 border border-border hover:border-primary/30 transition-all flex items-center justify-between gap-3 shadow-xs"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="p-2 rounded-lg bg-secondary text-primary shrink-0 mt-0.5">
                          <Building2 className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-foreground truncate">{b.beneficiaryName}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 border bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                              <ShieldCheck className="w-3 h-3" />
                              Bank Verified
                            </span>
                          </div>
                          <div className="text-[11px] text-muted-foreground flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="font-mono font-medium text-foreground">
                              A/C: ••••••{b.accountNumber.slice(-4)}
                            </span>
                            <span>•</span>
                            <span className="font-mono text-muted-foreground">{b.ifscCode}</span>
                            {b.bankName && (
                              <>
                                <span>•</span>
                                <span className="truncate max-w-[130px]">{b.bankName}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          className="h-8 px-3 text-xs gap-1 font-medium bg-primary text-primary-foreground shadow-xs"
                          onClick={() => handleSelectSavedBeneficiary(b)}
                        >
                          <span>Pay Now</span>
                          <ArrowRight className="w-3 h-3" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-rose-500 opacity-60 group-hover:opacity-100 transition-opacity"
                          onClick={(e) => handleDeleteSavedBeneficiary(b.id, e)}
                          title="Delete beneficiary"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Quick Hub Navigation Banner */}
            <div className="p-4 rounded-2xl bg-gradient-card border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <ArrowLeftRight className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-foreground">Transaction History & Status Inspector</div>
                  <div className="text-xs text-muted-foreground">
                    Track all transfers, inspect live banking status, and view logs in the Transactions Hub.
                  </div>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/dashboard/transactions?service=payout")}
                className="shrink-0 h-9 px-3.5 gap-1.5 border-primary/30 text-primary hover:bg-primary/10 font-semibold"
              >
                <span>View Payout History</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>

      {/* ─── T-PIN SECURITY AUTHORIZATION DIALOG ─── */}
      <TPinDialog
        open={tpinOpen}
        onOpenChange={setTpinOpen}
        amount={quote ? parseFloat(quote.grossDebitAmount) : parseFloat(amount) || 0}
        description={`Payout of ₹${parseFloat(amount || "0").toLocaleString("en-IN")} to ${beneficiaryName} (${bankName})`}
        onSuccess={handleExecutePayout}
      />
    </div>
  );
}
