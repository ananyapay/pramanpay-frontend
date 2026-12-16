import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  QrCode,
  Download,
  Copy,
  Check,
  Upload,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Eye,
  Search,
  ArrowRight,
  ShieldCheck,
  Smartphone,
  ExternalLink,
  Clipboard,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/services/api";
import { resolveQrImageSrc, toFileUrl } from "@/services/files";
import { ServiceLogo } from "@/components/ServiceLogo";

interface ActiveQrItem {
  qr_id: string;
  label: string;
  image_url: string;
  vpa?: string;
  companyName?: string;
  status: string;
}

interface QrFundRequestItem {
  id: string;
  userId: string;
  qrId: string;
  referenceId: string;
  upstreamRequestId: string | null;
  amount: number;
  charge: number;
  netCredit: number;
  utrNumber: string;
  screenshotPath: string | null;
  qrImagePath?: string | null;
  remarks: string | null;
  status: "pending" | "approved" | "rejected";
  rejectionReason: string | null;
  settlementMode?: "T0" | "T1";
  createdAt: string;
  reviewedAt: string | null;
  user?: {
    fullName: string;
    phone: string;
    email?: string;
    uid?: string;
    role?: string;
    businessName?: string | null;
  };
}

interface QrChargePreview {
  charge: number;
  netCredit: number;
  chargeType: "flat" | "percent";
  rateValue: number;
  source: string;
}

const QUICK_AMOUNTS = [500, 1000, 2000, 5000, 10000];

export default function DashboardUPIQR() {
  const { user, role, settlementType, isT0Enabled } = useAuth();
  const { toast } = useToast();
  const isAdmin = role === "admin";
  const userEffectiveMode: "T0" | "T1" =
    settlementType?.toUpperCase() === "T1" || isT0Enabled === false ? "T1" : "T0";

  const [activeTab, setActiveTab] = useState<string>("scan_pay");
  const [activeQrs, setActiveQrs] = useState<ActiveQrItem[]>([]);
  const [selectedQr, setSelectedQr] = useState<ActiveQrItem | null>(null);
  const [loadingQrs, setLoadingQrs] = useState(true);

  // Form states
  const [amount, setAmount] = useState<string>("");
  const [utrNumber, setUtrNumber] = useState<string>("");
  const [remarks, setRemarks] = useState<string>("");
  // 1. Payment Screenshot
  const [screenshotBase64, setScreenshotBase64] = useState<string>("");
  const [screenshotName, setScreenshotName] = useState<string>("");
  const [screenshotMime, setScreenshotMime] = useState<string>("");
  const [screenshotPreview, setScreenshotPreview] = useState<string>("");
  // 2. Paste QR / Scan QR Image
  const [qrImageBase64, setQrImageBase64] = useState<string>("");
  const [qrImageName, setQrImageName] = useState<string>("");
  const [qrImageMime, setQrImageMime] = useState<string>("");
  const [qrImagePreview, setQrImagePreview] = useState<string>("");
  const [activeUploadTarget, setActiveUploadTarget] = useState<"screenshot" | "qr">("screenshot");

  const [submitting, setSubmitting] = useState(false);

  // Live Charge & Net Credit Preview
  const [chargePreview, setChargePreview] = useState<QrChargePreview | null>(null);
  const [chargeLoading, setChargeLoading] = useState(false);
  const [rateError, setRateError] = useState<string | null>(null);

  // History states
  const [myRequests, setMyRequests] = useState<QrFundRequestItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [copiedQr, setCopiedQr] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const qrFileInputRef = useRef<HTMLInputElement>(null);

  // Admin states
  const [adminRequests, setAdminRequests] = useState<QrFundRequestItem[]>([]);
  const [loadingAdminRequests, setLoadingAdminRequests] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  // Image Modal
  const [viewScreenshotUrl, setViewScreenshotUrl] = useState<string | null>(null);
  const [viewModalTitle, setViewModalTitle] = useState<string>("Image Preview");

  // ─── 1. Fetch Active QR codes ──────────────────────────────────────────────
  const loadActiveQrs = useCallback(async () => {
    setLoadingQrs(true);
    try {
      const data = await apiFetch("/qr/active");
      if (data?.success) {
        const items = data.items || [];
        setActiveQrs(items);
        if (items.length > 0) {
          setSelectedQr(items[0]);
        }
      }
    } catch {
      // Graceful fallback
    } finally {
      setLoadingQrs(false);
    }
  }, []);

  // ─── 2. Fetch User's QR History ────────────────────────────────────────────
  const loadMyRequests = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const query = statusFilter !== "all" ? `?status=${statusFilter}` : "";
      const data = await apiFetch(`/qr/my-requests${query}`);
      if (data?.items) {
        setMyRequests(data.items || []);
      }
    } catch {
      // Graceful error handling
    } finally {
      setLoadingHistory(false);
    }
  }, [statusFilter]);

  // ─── 3. Fetch Admin All Requests ───────────────────────────────────────────
  const loadAdminRequests = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAdminRequests(true);
    try {
      const query = statusFilter !== "all" ? `?status=${statusFilter}` : "";
      const data = await apiFetch(`/qr/admin/requests${query}`);
      if (data?.items) {
        setAdminRequests(data.items || []);
      }
    } catch {
      // Graceful error handling
    } finally {
      setLoadingAdminRequests(false);
    }
  }, [isAdmin, statusFilter]);

  useEffect(() => {
    loadActiveQrs();
  }, [loadActiveQrs]);

  useEffect(() => {
    if (activeTab === "my_history") {
      loadMyRequests();
    } else if (activeTab === "admin_requests" && isAdmin) {
      loadAdminRequests();
    }
  }, [activeTab, loadMyRequests, loadAdminRequests, isAdmin]);

  // ─── 2b. Live QR Charge Preview Calculation ─────────────────────────────────
  useEffect(() => {
    const numAmount = Number(amount);
    if (!amount || !Number.isFinite(numAmount) || numAmount < 1) {
      setChargePreview(null);
      setRateError(null);
      setChargeLoading(false);
      return;
    }

    let cancelled = false;
    setChargeLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch(`/qr/calculate-charge?amount=${encodeURIComponent(numAmount)}`);
        if (cancelled) return;
        if (res?.success) {
          setChargePreview({
            charge: Number(res.charge || 0),
            netCredit: Number(res.netCredit ?? Math.max(0, numAmount - Number(res.charge || 0))),
            chargeType: res.chargeType === "percent" ? "percent" : "flat",
            rateValue: Number(res.rateValue || 0),
            source: String(res.source || "admin_default"),
          });
          setRateError(null);
        } else {
          setChargePreview(null);
          setRateError(res?.message || "Rate not set for UPI QR at this amount. Please contact Admin.");
        }
      } catch (err: any) {
        if (cancelled) return;
        setChargePreview(null);
        setRateError(err?.message || "Rate not set for UPI QR at this amount. Please contact Admin.");
      } finally {
        if (!cancelled) setChargeLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [amount]);

  // ─── File Upload & Clipboard Paste Handlers ────────────────────────────────
  const processImageFile = (file: File, target: "screenshot" | "qr" = "screenshot") => {
    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: `${target === "qr" ? "QR image" : "Payment screenshot"} must be less than 2 MB.`,
        variant: "destructive",
      });
      return;
    }

    const validTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      toast({
        title: "Invalid file type",
        description: "Please upload or paste a JPG, PNG, or WEBP image.",
        variant: "destructive",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1];

      if (target === "qr") {
        setQrImageName(file.name || "pasted-qr.png");
        setQrImageMime(file.type);
        setQrImagePreview(result);
        setQrImageBase64(base64);
        toast({
          title: "QR Code Attached",
          description: `Attached QR code image (${file.name || "pasted image"}) successfully.`,
        });
      } else {
        setScreenshotName(file.name || "pasted-qr-receipt.png");
        setScreenshotMime(file.type);
        setScreenshotPreview(result);
        setScreenshotBase64(base64);
        toast({
          title: "Payment Screenshot Attached",
          description: `Attached screenshot (${file.name || "pasted image"}) successfully.`,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleScreenshotFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file, "screenshot");
    }
  };

  const handleQrFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file, "qr");
    }
  };

  // Direct "Paste from Clipboard" button handler
  const handlePasteFromClipboard = async (target: "screenshot" | "qr" = "screenshot") => {
    setActiveUploadTarget(target);
    try {
      if (!navigator.clipboard?.read) {
        toast({
          title: "Clipboard Access",
          description: `Press Ctrl+V to paste the copied ${target === "qr" ? "QR code" : "payment receipt"} image.`,
        });
        return;
      }
      const items = await navigator.clipboard.read();
      for (const item of items) {
        for (const type of item.types) {
          if (type.startsWith("image/")) {
            const blob = await item.getType(type);
            const file = new File([blob], `pasted_${target}_${Date.now()}.${type.split("/")[1] || "png"}`, {
              type,
            });
            processImageFile(file, target);
            return;
          }
        }
      }
      toast({
        title: "No Image in Clipboard",
        description: `Please copy a ${target === "qr" ? "QR code" : "payment receipt"} image first, then click Paste.`,
        variant: "destructive",
      });
    } catch (err: any) {
      toast({
        title: "Paste Helper",
        description: "Please use Ctrl+V (or Cmd+V on Mac) anywhere on this form to paste the image.",
      });
    }
  };

  // Global window paste handler when user hits Ctrl+V anywhere on scan_pay tab
  useEffect(() => {
    if (activeTab !== "scan_pay") return;
    const handleWindowPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            // If screenshot is already uploaded but QR is empty, paste into QR; else paste into active target
            const target = !screenshotBase64 ? "screenshot" : !qrImageBase64 ? "qr" : activeUploadTarget;
            processImageFile(file, target);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", handleWindowPaste);
    return () => window.removeEventListener("paste", handleWindowPaste);
  }, [activeTab, screenshotBase64, qrImageBase64, activeUploadTarget]);

  // Copy QR Image & Info Handler
  const handleCopyQr = async () => {
    if (!selectedQr) return;
    try {
      const qrUrl = resolveQrImageSrc(selectedQr.image_url, selectedQr.qr_id);
      let copiedImage = false;

      if (navigator.clipboard?.write && window.ClipboardItem) {
        try {
          const resp = await fetch(qrUrl);
          const blob = await resp.blob();
          const pngBlob = blob.type === "image/png" ? blob : new Blob([blob], { type: "image/png" });
          await navigator.clipboard.write([
            new ClipboardItem({
              "image/png": pngBlob,
            }),
          ]);
          copiedImage = true;
        } catch {
          // If browser restricts image copy cross-origin, fallback to copying text/VPA
        }
      }

      if (!copiedImage && navigator.clipboard?.writeText) {
        const textToCopy = selectedQr.vpa
          ? `UPI VPA: ${selectedQr.vpa} | QR: ${selectedQr.qr_id}`
          : selectedQr.qr_id;
        await navigator.clipboard.writeText(textToCopy);
      }

      setCopiedQr(true);
      setTimeout(() => setCopiedQr(false), 2500);
      toast({
        title: "QR Copied!",
        description: copiedImage
          ? "QR Image copied to clipboard! You can paste it directly into the form or UPI app."
          : `QR details copied to clipboard: ${selectedQr.vpa || selectedQr.qr_id}`,
      });
    } catch (err: any) {
      toast({
        title: "Copy Failed",
        description: err?.message || "Could not copy QR code.",
        variant: "destructive",
      });
    }
  };

  // ─── Submit Fund Request ───────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const numAmount = Number(amount);
    if (!numAmount || numAmount < 1 || numAmount > 5000000) {
      toast({
        title: "Invalid Amount",
        description: "Please enter an amount between ₹1 and ₹50,00,000.",
        variant: "destructive",
      });
      return;
    }

    if (rateError) {
      toast({
        title: "Rate Not Set",
        description: rateError,
        variant: "destructive",
      });
      return;
    }

    const cleanUtr = utrNumber.trim().toUpperCase();
    if (!cleanUtr || cleanUtr.length < 6 || cleanUtr.length > 64) {
      toast({
        title: "Invalid UTR",
        description: "Please enter a valid 6 to 64 character alphanumeric Bank UTR.",
        variant: "destructive",
      });
      return;
    }

    if (!screenshotBase64) {
      toast({
        title: "Screenshot Required",
        description: "Please upload the payment screenshot / receipt image.",
        variant: "destructive",
      });
      return;
    }

    if (!qrImageBase64) {
      toast({
        title: "QR Code Image Required",
        description: "Please upload or paste the QR code image used for payment.",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiFetch("/qr/submit", {
        method: "POST",
        body: JSON.stringify({
          qr_id: selectedQr?.qr_id || "DEFAULT_PRAMANPAY_QR",
          amount: numAmount,
          utr_number: cleanUtr,
          screenshotBase64,
          screenshotFilename: screenshotName,
          screenshotMime,
          qrImageBase64,
          qrImageFilename: qrImageName,
          qrImageMime,
          remarks,
        }),
      });

      if (data?.success) {
        toast({
          title: "Request Submitted Successfully",
          description: `Reference: ${data.data?.reference_id}. Waiting for verification.`,
        });
        // Reset form
        setAmount("");
        setUtrNumber("");
        setRemarks("");
        setScreenshotBase64("");
        setScreenshotPreview("");
        setScreenshotName("");
        setQrImageBase64("");
        setQrImagePreview("");
        setQrImageName("");
        // Switch to history tab
        setActiveTab("my_history");
        loadMyRequests();
      } else {
        toast({
          title: "Submission Failed",
          description: data?.message || "Failed to submit QR fund request.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Admin Manual Approve / Reject ─────────────────────────────────────────
  const handleAdminReview = async (id: string, action: "approve" | "reject") => {
    setSyncingId(id);
    try {
      const data = await apiFetch(`/qr/admin/review/${id}`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      if (data?.success) {
        toast({
          title: action === "approve" ? "Request Approved" : "Request Rejected",
          description: data.message,
        });
        loadAdminRequests();
      } else {
        toast({
          title: "Action Failed",
          description: data?.message || "Could not update QR request.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to review request",
        variant: "destructive",
      });
    } finally {
      setSyncingId(null);
    }
  };

  // ─── Admin Sync Status ─────────────────────────────────────────────────────
  const handleSyncStatus = async (id: string) => {
    setSyncingId(id);
    try {
      const data = await apiFetch(`/qr/admin/sync/${id}`, { method: "POST" });
      if (data?.success) {
        toast({
          title: "Synced Successfully",
          description: `Status updated to: ${data.upstream?.status || "Updated"}`,
        });
        loadAdminRequests();
      } else {
        toast({
          title: "Sync Failed",
          description: data?.message || "Could not sync status with upstream switch.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Sync failed",
        variant: "destructive",
      });
    } finally {
      setSyncingId(null);
    }
  };

  // Filtered requests for search
  const filteredMyRequests = myRequests.filter((r) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.utrNumber.toLowerCase().includes(q) ||
      r.referenceId.toLowerCase().includes(q) ||
      String(r.amount).includes(q)
    );
  });

  const filteredAdminRequests = adminRequests.filter((r) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.utrNumber.toLowerCase().includes(q) ||
      r.referenceId.toLowerCase().includes(q) ||
      r.user?.fullName.toLowerCase().includes(q) ||
      r.user?.phone.includes(q) ||
      String(r.amount).includes(q)
    );
  });

  return (
    <div className="space-y-6 pb-16">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <ServiceLogo serviceKey="upi_qr" className="w-8 h-8" />
            <h1 className="text-2xl font-heading font-bold text-foreground">UPI QR Fund Portal</h1>
            <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
              Live Gateway
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Scan & Pay via any UPI app to request instant wallet balance. Automatic approval & credit pipeline.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (activeTab === "scan_pay") loadActiveQrs();
              else if (activeTab === "my_history") loadMyRequests();
              else if (activeTab === "admin_requests") loadAdminRequests();
            }}
            className="gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Main Navigation Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="bg-muted/60 p-1 rounded-xl">
          <TabsTrigger value="scan_pay" className="rounded-lg gap-2">
            <QrCode className="w-4 h-4" />
            Scan & Pay (Load Wallet)
          </TabsTrigger>
          <TabsTrigger value="my_history" className="rounded-lg gap-2">
            <Clock className="w-4 h-4" />
            My Requests
          </TabsTrigger>
          {isAdmin && (
            <TabsTrigger value="admin_requests" className="rounded-lg gap-2">
              <ShieldCheck className="w-4 h-4" />
              Platform Requests (Admin)
            </TabsTrigger>
          )}
        </TabsList>

        {/* ─── TAB 1: SCAN & PAY ────────────────────────────────────────────── */}
        <TabsContent value="scan_pay" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: QR Showcase Card */}
            <Card className="lg:col-span-5 border-border shadow-sm bg-card/60 backdrop-blur-sm">
              <CardHeader className="text-center pb-2">
                <CardTitle className="text-lg font-bold">Scan to Pay via UPI</CardTitle>
                <CardDescription>
                  {selectedQr?.label || "PramanPay Primary UPI QR"}
                </CardDescription>
              </CardHeader>

              <CardContent className="flex flex-col items-center space-y-5 pt-2">
                {activeQrs.length > 1 && (
                  <div className="w-full flex flex-wrap items-center justify-center gap-1.5">
                    {activeQrs.map((qr) => (
                      <button
                        key={qr.qr_id}
                        type="button"
                        onClick={() => setSelectedQr(qr)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                          selectedQr?.qr_id === qr.qr_id
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted/50 text-muted-foreground border-border hover:text-foreground"
                        }`}
                      >
                        {qr.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* QR Image Box */}
                <div className="relative p-4 bg-white rounded-2xl shadow-md border border-slate-200 flex items-center justify-center min-w-[260px] min-h-[260px]">
                  {loadingQrs ? (
                    <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground py-12">
                      <RefreshCw className="w-8 h-8 animate-spin text-primary" />
                      <span className="text-xs">Loading Live QR...</span>
                    </div>
                  ) : selectedQr ? (
                    <img
                      src={resolveQrImageSrc(selectedQr.image_url, selectedQr.qr_id)}
                      alt="UPI QR Code"
                      className="w-56 h-56 object-contain rounded-lg"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.fallbackApplied) return;
                        img.dataset.fallbackApplied = "1";
                        img.onerror = null;
                        img.src = "/api/qr/image/DEFAULT_PRAMANPAY_QR";
                      }}
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                      <QrCode className="w-16 h-16 opacity-30 mb-2" />
                      <span className="text-xs">No active QR available</span>
                    </div>
                  )}
                </div>

                {selectedQr && (selectedQr.vpa || selectedQr.qr_id) && (
                  <div className="text-center space-y-0.5">
                    <p className="text-xs font-mono font-semibold text-foreground">{selectedQr.qr_id}</p>
                    {selectedQr.vpa && (
                      <p className="text-[11px] font-mono text-muted-foreground">{selectedQr.vpa}</p>
                    )}
                  </div>
                )}

                {/* Download QR & Copy QR Buttons */}
                <div className="w-full flex flex-wrap items-center justify-center gap-2.5">
                  {selectedQr && (
                    <>
                      <a
                        href={resolveQrImageSrc(selectedQr.image_url, selectedQr.qr_id)}
                        download={`PramanPay-QR-${selectedQr.qr_id}.png`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button variant="outline" size="sm" className="gap-2">
                          <Download className="w-4 h-4" />
                          Download QR
                        </Button>
                      </a>

                      <Button
                        variant={copiedQr ? "default" : "secondary"}
                        size="sm"
                        onClick={handleCopyQr}
                        className={`gap-2 transition-all ${copiedQr ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""}`}
                      >
                        {copiedQr ? (
                          <>
                            <Check className="w-4 h-4 text-white" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 text-primary" />
                            Copy QR
                          </>
                        )}
                      </Button>
                    </>
                  )}
                </div>

                {/* Supported Apps */}
                <div className="w-full pt-2 border-t border-border/60">
                  <p className="text-xs text-center text-muted-foreground font-medium mb-3">
                    Supported UPI Apps
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
                    <span className="px-2.5 py-1 rounded-md bg-muted font-medium">Google Pay</span>
                    <span className="px-2.5 py-1 rounded-md bg-muted font-medium">PhonePe</span>
                    <span className="px-2.5 py-1 rounded-md bg-muted font-medium">Paytm</span>
                    <span className="px-2.5 py-1 rounded-md bg-muted font-medium">BHIM</span>
                    <span className="px-2.5 py-1 rounded-md bg-muted font-medium">Any UPI App</span>
                  </div>
                </div>

                {/* Steps Accordion / Note */}
                <div className="w-full bg-primary/5 border border-primary/15 rounded-xl p-3.5 text-xs text-muted-foreground space-y-2">
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-primary" />
                    How it works:
                  </div>
                  <ol className="list-decimal pl-4 space-y-1">
                    <li>Scan this QR in your UPI app and pay the desired amount.</li>
                    <li>Copy the 12-digit <b>UTR / UPI Reference</b> number.</li>
                    <li>Take a screenshot of the payment receipt.</li>
                    <li>Fill the form below and click Submit.</li>
                  </ol>
                </div>
              </CardContent>
            </Card>

            {/* Right Column: Submit Fund Request Form */}
            <Card className="lg:col-span-7 border-border shadow-sm bg-card/60 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg font-bold">Submit Payment Details</CardTitle>
                <CardDescription>
                  Enter the exact amount paid and Bank UTR to trigger verification.
                </CardDescription>
              </CardHeader>

              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Amount Input */}
                  <div className="space-y-2">
                    <Label htmlFor="amount" className="text-sm font-semibold">
                      Payment Amount (₹) <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">
                        ₹
                      </span>
                      <Input
                        id="amount"
                        type="number"
                        min="1"
                        max="5000000"
                        step="any"
                        placeholder="e.g. 1000"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="pl-8 text-lg font-bold"
                        required
                      />
                    </div>

                    {/* Quick Amount Chips */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {QUICK_AMOUNTS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => setAmount(String(q))}
                          className={`text-xs px-2.5 py-1 rounded-md border transition-all ${
                            amount === String(q)
                              ? "bg-primary text-primary-foreground border-primary font-bold"
                              : "bg-muted/50 border-border text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          +₹{q.toLocaleString("en-IN")}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* UTR Input */}
                  <div className="space-y-2">
                    <Label htmlFor="utr" className="text-sm font-semibold">
                      Bank UTR / UPI Reference Number <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="utr"
                      type="text"
                      placeholder="e.g. 429381729012"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                      className="font-mono tracking-wider"
                      maxLength={64}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Found in your UPI app transaction history (usually 12 digits, e.g. PhonePe / Google Pay Ref).
                    </p>
                  </div>

                  {/* Section 1: Payment Screenshot / Receipt */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-semibold flex items-center gap-1.5">
                        <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-bold">1</span>
                        Payment Screenshot / Receipt <span className="text-destructive">*</span>
                      </Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handlePasteFromClipboard("screenshot")}
                        className="h-7 text-xs gap-1.5 border-dashed border-primary/50 text-primary hover:bg-primary/10"
                      >
                        <Clipboard className="w-3.5 h-3.5" />
                        Paste Screenshot (Ctrl+V)
                      </Button>
                    </div>

                    {screenshotPreview ? (
                      <div className="relative border border-border rounded-xl p-3 bg-muted/30 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <img
                            src={screenshotPreview}
                            alt="Receipt Preview"
                            className="w-14 h-14 object-cover rounded-lg border border-border shadow-sm cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => {
                              setViewModalTitle("Payment Receipt Preview");
                              setViewScreenshotUrl(screenshotPreview);
                            }}
                          />
                          <div>
                            <p className="text-xs font-semibold text-foreground truncate max-w-[200px]">
                              {screenshotName}
                            </p>
                            <span className="text-[11px] text-success flex items-center gap-1 mt-0.5">
                              <Check className="w-3 h-3" /> Screenshot attached
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setViewModalTitle("Payment Receipt Preview");
                              setViewScreenshotUrl(screenshotPreview);
                            }}
                            className="text-xs text-primary hover:bg-primary/10 h-8"
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" />
                            View
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setScreenshotPreview("");
                              setScreenshotBase64("");
                              setScreenshotName("");
                            }}
                            className="text-xs text-destructive hover:bg-destructive/10 h-8"
                          >
                            Remove
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <label className="border-2 border-dashed border-border hover:border-primary/50 transition-colors rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer bg-muted/20 hover:bg-muted/40">
                          <Upload className="w-7 h-7 text-muted-foreground mb-1.5" />
                          <span className="text-xs font-semibold text-foreground">
                            Click to upload payment screenshot
                          </span>
                          <span className="text-[11px] text-muted-foreground mt-0.5">
                            PNG, JPG or WEBP (Max 2 MB) — Bank confirmation / UPI success screen
                          </span>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleScreenshotFileChange}
                            className="hidden"
                          />
                        </label>

                        <div className="flex items-center justify-center">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => handlePasteFromClipboard("screenshot")}
                            className="w-full text-xs gap-2 py-2 bg-muted/80 hover:bg-muted font-medium"
                          >
                            <Clipboard className="w-4 h-4 text-primary" />
                            Paste Screenshot from Clipboard
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section 2: Paste QR / Upload QR Image */}
                  <div className="space-y-2 pt-2 border-t border-border/40">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-semibold flex items-center gap-1.5">
                        <span className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-600 text-xs font-bold">2</span>
                        QR Code Image / Paste QR <span className="text-destructive">*</span>
                      </Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handlePasteFromClipboard("qr")}
                        className="h-7 text-xs gap-1.5 border-dashed border-emerald-500/50 text-emerald-600 hover:bg-emerald-500/10"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        Paste QR (Ctrl+V)
                      </Button>
                    </div>

                    {qrImagePreview ? (
                      <div className="relative border border-emerald-500/30 rounded-xl p-3 bg-emerald-500/5 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <img
                            src={qrImagePreview}
                            alt="QR Preview"
                            className="w-14 h-14 object-cover rounded-lg border border-emerald-500/40 shadow-sm cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => {
                              setViewModalTitle("QR Code Image Preview");
                              setViewScreenshotUrl(qrImagePreview);
                            }}
                          />
                          <div>
                            <p className="text-xs font-semibold text-foreground truncate max-w-[200px]">
                              {qrImageName}
                            </p>
                            <span className="text-[11px] text-emerald-600 flex items-center gap-1 mt-0.5">
                              <Check className="w-3 h-3" /> QR code attached
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setViewModalTitle("QR Code Image Preview");
                              setViewScreenshotUrl(qrImagePreview);
                            }}
                            className="text-xs text-emerald-600 hover:bg-emerald-500/10 h-8"
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" />
                            View
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setQrImagePreview("");
                              setQrImageBase64("");
                              setQrImageName("");
                            }}
                            className="text-xs text-destructive hover:bg-destructive/10 h-8"
                          >
                            Remove
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <label className="border-2 border-dashed border-emerald-500/40 hover:border-emerald-500 transition-colors rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer bg-emerald-500/5 hover:bg-emerald-500/10">
                          <QrCode className="w-7 h-7 text-emerald-600 mb-1.5" />
                          <span className="text-xs font-semibold text-foreground">
                            Click to upload or scan QR image
                          </span>
                          <span className="text-[11px] text-muted-foreground mt-0.5">
                            PNG, JPG or WEBP (Max 2 MB) — The exact QR code scanned for payment
                          </span>
                          <input
                            ref={qrFileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleQrFileChange}
                            className="hidden"
                          />
                        </label>

                        <div className="flex items-center justify-center">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => handlePasteFromClipboard("qr")}
                            className="w-full text-xs gap-2 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-medium"
                          >
                            <QrCode className="w-4 h-4 text-emerald-600" />
                            Paste QR Image from Clipboard
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Remarks (Optional) */}
                  <div className="space-y-2">
                    <Label htmlFor="remarks" className="text-sm">
                      Remarks / Notes (Optional)
                    </Label>
                    <Input
                      id="remarks"
                      type="text"
                      placeholder="e.g. Wallet top-up for bill payments"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      maxLength={255}
                    />
                  </div>

                  {/* Calculation Preview Box */}
                  {amount && Number(amount) > 0 && (
                    <div
                      className={`p-3.5 border rounded-xl space-y-2 text-xs ${
                        rateError
                          ? "bg-destructive/10 border-destructive/40"
                          : "bg-muted/40 border-border"
                      }`}
                    >
                      {/* Active Settlement Mode Indicator */}
                      <div className="flex items-center justify-between pb-1.5 border-b border-border/60">
                        <span className="text-muted-foreground font-medium">Applied Settlement Mode:</span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[11px] ${
                            userEffectiveMode === "T1"
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30"
                              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
                          }`}
                        >
                          {userEffectiveMode === "T1" ? "⏳ T+1 Hold Mode (Rate T1 Applied)" : "⚡ T+0 Instant Mode (Rate T0 Applied)"}
                        </span>
                      </div>

                      <div className="flex justify-between text-muted-foreground">
                        <span>Requested Amount:</span>
                        <span className="font-semibold text-foreground">
                          ₹{Number(amount).toLocaleString("en-IN")}
                        </span>
                      </div>

                      {chargeLoading ? (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Platform Charge:</span>
                          <span className="text-foreground">Calculating...</span>
                        </div>
                      ) : rateError ? (
                        <div className="flex items-start gap-2 text-destructive font-semibold pt-1 border-t border-destructive/20">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{rateError}</span>
                        </div>
                      ) : chargePreview ? (
                        <>
                          <div className="flex justify-between text-muted-foreground">
                            <span>
                              Applied Charge ({userEffectiveMode === "T1" ? "T1 Rate: " : "T0 Rate: "}
                              {chargePreview.chargeType === "percent"
                                ? `${chargePreview.rateValue}%`
                                : `Flat ₹${chargePreview.rateValue}`}
                              ):
                            </span>
                            <span className="font-semibold text-rose-600">
                              -₹
                              {chargePreview.charge.toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          </div>
                          <div className="flex justify-between text-foreground font-bold pt-1 border-t border-border/60">
                            <span>
                              {userEffectiveMode === "T1"
                                ? "Net Credit (To Hold Wallet upon Approval):"
                                : "Net Wallet Credit (Upon Approval):"}
                            </span>
                            <span className="text-emerald-600">
                              ₹
                              {chargePreview.netCredit.toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          </div>
                        </>
                      ) : null}
                    </div>
                  )}

                  {/* Submit Button */}
                  <Button
                    type="submit"
                    disabled={
                      submitting ||
                      chargeLoading ||
                      Boolean(rateError) ||
                      !amount ||
                      !utrNumber ||
                      !screenshotBase64 ||
                      !qrImageBase64
                    }
                    className="w-full gap-2 py-6 text-base font-semibold shadow-md"
                  >
                    {submitting ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        Verifying & Submitting to Gateway...
                      </>
                    ) : (
                      <>
                        Submit Fund Request
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ─── TAB 2: MY QR HISTORY ────────────────────────────────────────── */}
        <TabsContent value="my_history" className="space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {["all", "pending", "approved", "rejected"].map((st) => (
                <Button
                  key={st}
                  variant={statusFilter === st ? "default" : "outline"}
                  size="sm"
                  onClick={() => setStatusFilter(st)}
                  className="capitalize text-xs"
                >
                  {st}
                </Button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search UTR / Ref..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 text-xs"
              />
            </div>
          </div>

          {/* History Table */}
          <Card className="border-border">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                    <th className="py-3 px-4">DATE & TIME</th>
                    <th className="py-3 px-4">REFERENCE ID</th>
                    <th className="py-3 px-4">BANK UTR</th>
                    <th className="py-3 px-4">MODE</th>
                    <th className="py-3 px-4">AMOUNT</th>
                    <th className="py-3 px-4">NET CREDIT</th>
                    <th className="py-3 px-4">RECEIPT</th>
                    <th className="py-3 px-4">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {loadingHistory ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-muted-foreground">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
                        Loading requests...
                      </td>
                    </tr>
                  ) : filteredMyRequests.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-muted-foreground">
                        No QR fund requests found.
                      </td>
                    </tr>
                  ) : (
                    filteredMyRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-muted/20 transition-colors">
                        <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">
                          {new Date(req.createdAt).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-foreground whitespace-nowrap">
                          {req.referenceId}
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-primary whitespace-nowrap">
                          {req.utrNumber}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {req.settlementMode === "T1" ? (
                            <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[10px] font-bold">
                              T1 Hold
                            </Badge>
                          ) : (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px] font-bold">
                              T0 Instant
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 font-semibold text-foreground whitespace-nowrap">
                          ₹{Number(req.amount).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 px-4 font-bold text-success whitespace-nowrap">
                          ₹{Number(req.netCredit).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            {req.screenshotPath ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setViewModalTitle("Payment Receipt");
                                  setViewScreenshotUrl(req.screenshotPath);
                                }}
                                className="h-7 text-xs gap-1 text-primary hover:bg-primary/10"
                                title="View Payment Receipt"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Receipt
                              </Button>
                            ) : null}
                            {req.qrImagePath ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setViewModalTitle("Scanned QR Code");
                                  setViewScreenshotUrl(req.qrImagePath);
                                }}
                                className="h-7 text-xs gap-1 text-emerald-600 hover:bg-emerald-500/10"
                                title="View QR Image"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                                QR
                              </Button>
                            ) : null}
                            {!req.screenshotPath && !req.qrImagePath && (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {req.status === "approved" && (
                            <Badge className="bg-success/15 text-success border-success/30 gap-1 font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              Approved
                            </Badge>
                          )}
                          {req.status === "pending" && (
                            <Badge className="bg-warning/15 text-warning border-warning/30 gap-1 font-semibold">
                              <Clock className="w-3 h-3" />
                              Pending Verification
                            </Badge>
                          )}
                          {req.status === "rejected" && (
                            <Badge className="bg-destructive/15 text-destructive border-destructive/30 gap-1 font-semibold">
                              <XCircle className="w-3 h-3" />
                              Rejected
                            </Badge>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* ─── TAB 3: ADMIN PLATFORM REQUESTS ──────────────────────────────── */}
        {isAdmin && (
          <TabsContent value="admin_requests" className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {["all", "pending", "approved", "rejected"].map((st) => (
                  <Button
                    key={st}
                    variant={statusFilter === st ? "default" : "outline"}
                    size="sm"
                    onClick={() => setStatusFilter(st)}
                    className="capitalize text-xs"
                  >
                    {st}
                  </Button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search user, UTR, ref..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 text-xs"
                />
              </div>
            </div>

            <Card className="border-border">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                      <th className="py-3 px-4">USER INFO</th>
                      <th className="py-3 px-4">DATE</th>
                      <th className="py-3 px-4">REF / UTR</th>
                      <th className="py-3 px-4">MODE</th>
                      <th className="py-3 px-4">AMOUNT</th>
                      <th className="py-3 px-4">NET CREDIT</th>
                      <th className="py-3 px-4">RECEIPT</th>
                      <th className="py-3 px-4">STATUS</th>
                      <th className="py-3 px-4 text-right">ACTION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {loadingAdminRequests ? (
                      <tr>
                        <td colSpan={9} className="py-12 text-center text-muted-foreground">
                          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
                          Loading all platform requests...
                        </td>
                      </tr>
                    ) : filteredAdminRequests.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-12 text-center text-muted-foreground">
                          No requests found.
                        </td>
                      </tr>
                    ) : (
                      filteredAdminRequests.map((req) => (
                        <tr key={req.id} className="hover:bg-muted/20 transition-colors">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-foreground text-xs">
                                  {req.user?.fullName || "User"}
                                </span>
                                {req.user?.uid && (
                                  <Badge variant="outline" className="font-mono text-[9px] px-1 py-0 h-4 border-primary/30 text-primary font-bold">
                                    {req.user.uid}
                                  </Badge>
                                )}
                              </div>
                              <span className="text-[11px] text-muted-foreground font-mono leading-tight">
                                {req.user?.phone || "-"}
                              </span>
                              {req.user?.email && req.user.email !== "-" && (
                                <span className="text-[10px] text-muted-foreground truncate max-w-[150px] leading-tight">
                                  {req.user.email}
                                </span>
                              )}
                              {req.user?.role && (
                                <span className="text-[9px] text-primary/80 uppercase font-semibold">
                                  {String(req.user.role).replace(/_/g, " ")}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">
                            {new Date(req.createdAt).toLocaleString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-mono text-foreground">{req.referenceId}</p>
                            <p className="font-mono font-semibold text-primary">{req.utrNumber}</p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {req.settlementMode === "T1" ? (
                              <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[10px] font-bold">
                                T1 Hold
                              </Badge>
                            ) : (
                              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px] font-bold">
                                T0 Instant
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 px-4 font-semibold text-foreground whitespace-nowrap">
                            ₹{Number(req.amount).toLocaleString("en-IN")}
                          </td>
                          <td className="py-3 px-4 font-bold text-success whitespace-nowrap">
                            ₹{Number(req.netCredit).toLocaleString("en-IN")}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              {req.screenshotPath ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setViewModalTitle("Payment Receipt");
                                    setViewScreenshotUrl(req.screenshotPath);
                                  }}
                                  className="h-7 text-xs gap-1 text-primary hover:bg-primary/10"
                                  title="View Payment Receipt"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Receipt
                                </Button>
                              ) : null}
                              {req.qrImagePath ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setViewModalTitle("Scanned QR Code");
                                    setViewScreenshotUrl(req.qrImagePath);
                                  }}
                                  className="h-7 text-xs gap-1 text-emerald-600 hover:bg-emerald-500/10"
                                  title="View QR Image"
                                >
                                  <QrCode className="w-3.5 h-3.5" />
                                  QR
                                </Button>
                              ) : null}
                              {!req.screenshotPath && !req.qrImagePath && (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {req.status === "approved" && (
                              <Badge className="bg-success/15 text-success border-success/30 font-semibold">
                                Approved
                              </Badge>
                            )}
                            {req.status === "pending" && (
                              <Badge className="bg-warning/15 text-warning border-warning/30 font-semibold">
                                Pending
                              </Badge>
                            )}
                            {req.status === "rejected" && (
                              <Badge className="bg-destructive/15 text-destructive border-destructive/30 font-semibold">
                                Rejected
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {req.status === "pending" && (
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  variant="default"
                                  size="sm"
                                  disabled={syncingId === req.id}
                                  onClick={() => handleAdminReview(req.id, "approve")}
                                  className="h-7 px-2 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                                >
                                  Approve
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={syncingId === req.id}
                                  onClick={() => handleAdminReview(req.id, "reject")}
                                  className="h-7 px-2 text-xs text-rose-600 hover:bg-rose-50"
                                >
                                  Reject
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={syncingId === req.id}
                                  onClick={() => handleSyncStatus(req.id)}
                                  className="h-7 px-2 text-xs gap-1"
                                >
                                  <RefreshCw className={`w-3 h-3 ${syncingId === req.id ? "animate-spin" : ""}`} />
                                  Sync
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {/* Screenshot / QR Preview Modal */}
      <Dialog open={Boolean(viewScreenshotUrl)} onOpenChange={() => setViewScreenshotUrl(null)}>
        <DialogContent className="max-w-md p-4">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{viewModalTitle}</DialogTitle>
            <DialogDescription className="text-xs">
              Preview of uploaded receipt or QR code.
            </DialogDescription>
          </DialogHeader>

          {viewScreenshotUrl && (
            <div className="mt-2 rounded-xl overflow-hidden border border-border bg-black/5 flex items-center justify-center max-h-[70vh]">
              <img
                src={toFileUrl(viewScreenshotUrl) || viewScreenshotUrl}
                alt="Image Preview"
                className="max-h-[65vh] w-auto object-contain rounded-lg"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
