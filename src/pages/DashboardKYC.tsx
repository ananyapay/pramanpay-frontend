import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  FileText, Search, CheckCircle2, Clock, XCircle, Eye, Upload,
  MoreVertical, ShieldCheck, ShieldX, MessageSquare, X, Download,
  Fingerprint, CreditCard, RefreshCw, AlertTriangle, ArrowRight, Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/services/api";
import { uploadFileToBackend, toFileUrl } from "@/services/files";

const DOC_TYPES = [
  { value: "aadhaar", label: "Aadhaar Card" },
  { value: "pan", label: "PAN Card" },
  { value: "photo", label: "Passport Photo" },
  { value: "address_proof", label: "Address Proof" },
  { value: "bank_statement", label: "Bank Statement" },
  { value: "gst_certificate", label: "GST Certificate" },
];

const STATUS_CONFIG: Record<string, { icon: typeof CheckCircle2; className: string; label: string }> = {
  pending: { icon: Clock, className: "text-warning bg-warning/10", label: "Pending" },
  approved: { icon: CheckCircle2, className: "text-success bg-success/10", label: "Approved" },
  rejected: { icon: XCircle, className: "text-destructive bg-destructive/10", label: "Rejected" },
};

interface KycDoc {
  id: string;
  user_id: string;
  doc_type: string;
  file_path: string;
  file_name: string;
  status: string;
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  user_name?: string;
  user_role?: string;
}

const tabs = ["All", "Pending", "Approved", "Rejected"] as const;

export default function KYCPage() {
  const { user, profile, role } = useAuth();
  const { toast } = useToast();
  const isAdmin = role === "admin";

  const [docs, setDocs] = useState<KycDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>("All");
  const [search, setSearch] = useState("");

  // Rate settings
  const [kycRates, setKycRates] = useState({ aadhaarRetailRate: 5, panRetailRate: 3 });

  // Live Aadhaar Verification State
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [aadhaarStep, setAadhaarStep] = useState<"input" | "otp" | "verified">("input");
  const [aadhaarRefId, setAadhaarRefId] = useState("");
  const [aadhaarMasked, setAadhaarMasked] = useState("");
  const [aadhaarOtp, setAadhaarOtp] = useState("");
  const [aadhaarLoading, setAadhaarLoading] = useState(false);
  const [aadhaarVerifiedData, setAadhaarVerifiedData] = useState<any>(null);
  const [aadhaarTimer, setAadhaarTimer] = useState(0);

  // Live PAN Verification State
  const [panNumber, setPanNumber] = useState("");
  const [panLoading, setPanLoading] = useState(false);
  const [panVerifiedData, setPanVerifiedData] = useState<any>(null);
  const panStep: "input" | "verified" = panVerifiedData ? "verified" : "input";
  const isFullyVerified =
    profile?.kycStatus === "approved" ||
    profile?.kycStatus === "verified" ||
    (aadhaarStep === "verified" && panStep === "verified");

  // Upload
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadType, setUploadType] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Review
  const [reviewDoc, setReviewDoc] = useState<KycDoc | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const [reviewing, setReviewing] = useState(false);

  // Preview
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Load KYC Rates
  useEffect(() => {
    apiFetch("/kyc/rates").then((res: any) => {
      if (res?.success && res.rates) {
        setKycRates({
          aadhaarRetailRate: Number(res.rates.aadhaarRetailRate || 5),
          panRetailRate: Number(res.rates.panRetailRate || 3),
        });
      }
    }).catch(() => {});
  }, []);

  // Timer countdown for Aadhaar OTP resend
  useEffect(() => {
    if (aadhaarTimer <= 0) return;
    const interval = setInterval(() => {
      setAadhaarTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [aadhaarTimer]);

  const fetchDocs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch("/kyc");
      if (data) {
        const mapped = data.map((d: any) => ({
          ...d,
          user_id: d.userId,
          doc_type: d.docType,
          file_path: d.filePath,
          file_name: d.fileName,
          review_note: d.reviewNote,
          reviewed_by: d.reviewedBy,
          reviewed_at: d.reviewedAt,
          created_at: d.createdAt,
          updated_at: d.updatedAt,
        }));
        setDocs(mapped);

        // Check if current user already has approved or pending Aadhaar or PAN
        if (!isAdmin && user) {
          const myAadhaar = mapped.find((d: any) => d.user_id === user.id && d.doc_type === "aadhaar" && (d.status === "approved" || d.status === "pending"));
          if (myAadhaar) {
            setAadhaarStep("verified");
            setAadhaarMasked(myAadhaar.file_name);
            setAadhaarVerifiedData({ status: myAadhaar.status, reviewNote: myAadhaar.review_note });
          }
          const myPan = mapped.find((d: any) => d.user_id === user.id && d.doc_type === "pan" && (d.status === "approved" || d.status === "pending"));
          if (myPan) {
            setPanVerifiedData({ full_name: profile?.fullName || "Verified Holder", id_number_masked: myPan.file_name, status: myPan.status, reviewNote: myPan.review_note });
          }
        }
      }
    } catch (err) {
      console.error("Error fetching KYC docs:", err);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, user, profile]);

  useEffect(() => { fetchDocs(); }, [fetchDocs]);

  // 1. Aadhaar Generate OTP
  const handleGenerateAadhaarOtp = async () => {
    const clean = aadhaarNumber.replace(/\D/g, "");
    if (clean.length !== 12) {
      toast({ title: "Invalid Aadhaar", description: "Please enter a valid 12-digit Aadhaar number.", variant: "destructive" });
      return;
    }

    setAadhaarLoading(true);
    try {
      const res: any = await apiFetch("/kyc/aadhaar/generate-otp", {
        method: "POST",
        body: JSON.stringify({ aadhaar_number: clean }),
      });

      if (res?.success) {
        setAadhaarRefId(res.data.reference_id);
        setAadhaarMasked(res.data.id_number_masked || `XXXXXXXX${clean.slice(-4)}`);
        setAadhaarStep("otp");
        setAadhaarTimer(45);
        toast({
          title: "OTP Sent Successfully ✓",
          description: `₹${kycRates.aadhaarRetailRate} debited from wallet. OTP sent to Aadhaar-linked mobile.`,
        });
      } else {
        throw new Error(res?.message || "Failed to generate OTP");
      }
    } catch (err: any) {
      toast({
        title: "OTP Generation Failed",
        description: err.message || "Failed to send OTP. Wallet charge refunded.",
        variant: "destructive",
      });
    } finally {
      setAadhaarLoading(false);
    }
  };

  // 2. Aadhaar Submit OTP
  const handleSubmitAadhaarOtp = async () => {
    const cleanOtp = aadhaarOtp.replace(/\D/g, "");
    if (cleanOtp.length !== 6) {
      toast({ title: "Invalid OTP", description: "Please enter the 6-digit OTP received on mobile.", variant: "destructive" });
      return;
    }

    setAadhaarLoading(true);
    try {
      const res: any = await apiFetch("/kyc/aadhaar/submit-otp", {
        method: "POST",
        body: JSON.stringify({ reference_id: aadhaarRefId, otp: cleanOtp }),
      });

      if (res?.success) {
        setAadhaarVerifiedData(res.data);
        setAadhaarStep("verified");
        toast({
          title: "Aadhaar Verified Successfully ✓",
          description: `Identity verified for ${res.data.full_name || "Cardholder"}.`,
        });
        fetchDocs();
      } else {
        throw new Error(res?.message || "OTP verification failed");
      }
    } catch (err: any) {
      toast({
        title: "Verification Failed",
        description: err.message || "Invalid OTP. Please check and try again.",
        variant: "destructive",
      });
    } finally {
      setAadhaarLoading(false);
    }
  };

  // 3. PAN Verification
  const handleVerifyPan = async () => {
    const clean = panNumber.trim().toUpperCase();
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    if (!panRegex.test(clean)) {
      toast({ title: "Invalid PAN", description: "Please enter a valid 10-character PAN (e.g. ABCDE1234F).", variant: "destructive" });
      return;
    }

    setPanLoading(true);
    try {
      const res: any = await apiFetch("/kyc/pan", {
        method: "POST",
        body: JSON.stringify({ pan_number: clean }),
      });

      if (res?.success) {
        setPanVerifiedData(res.data);
        toast({
          title: "PAN Verified Successfully ✓",
          description: `₹${kycRates.panRetailRate} debited. Verified for ${res.data.full_name || clean}.`,
        });
        fetchDocs();
      } else {
        throw new Error(res?.message || "PAN verification failed");
      }
    } catch (err: any) {
      toast({
        title: "PAN Verification Failed",
        description: err.message || "Invalid PAN or gateway error. Fee refunded.",
        variant: "destructive",
      });
    } finally {
      setPanLoading(false);
    }
  };

  const handleUpload = async () => {
    if (!uploadType || !uploadFile || !user) {
      toast({ title: "Missing info", description: "Select document type and file.", variant: "destructive" });
      return;
    }
    if (uploadFile.size > 10 * 1024 * 1024) {
      toast({ title: "File too large", description: "Max 10MB.", variant: "destructive" });
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadFileToBackend(uploadFile, `kyc-documents/${uploadType}`);
      const filePath = uploaded?.filePath;
      if (!filePath) throw new Error("File upload failed");

      await apiFetch("/kyc", {
        method: "POST",
        body: JSON.stringify({
          doc_type: uploadType,
          file_path: filePath,
          file_name: uploadFile.name,
        }),
      });

      toast({ title: "Document uploaded", description: "Your KYC document is pending review." });
      setUploadOpen(false);
      setUploadType("");
      setUploadFile(null);
      fetchDocs();
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleReview = async (action: "approved" | "rejected") => {
    if (!reviewDoc || !user) return;
    setReviewing(true);
    try {
      await apiFetch(`/kyc/${reviewDoc.id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ action, note: reviewNote }),
      });

      toast({ title: action === "approved" ? "Document approved" : "Document rejected" });
      setReviewOpen(false);
      setReviewNote("");
      fetchDocs();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setReviewing(false);
    }
  };

  const handleQuickApprove = async (docId: string, _targetUserId?: string) => {
    try {
      await apiFetch(`/kyc/${docId}/review`, {
        method: "PATCH",
        body: JSON.stringify({ action: "approved", note: "Approved by Admin" }),
      });
      toast({ title: "Document Approved ✓", description: "Document status updated to approved." });
      fetchDocs();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleApproveAllUser = async (targetUserId: string) => {
    try {
      await apiFetch(`/kyc/user/${targetUserId}/approve-all`, {
        method: "POST",
        body: JSON.stringify({ note: "Full KYC Approved by Admin" }),
      });
      toast({ title: "User KYC Approved ✓", description: "User KYC has been approved and Payment Gateway enabled." });
      fetchDocs();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handlePreview = async (doc: KycDoc) => {
    const url = toFileUrl(doc.file_path);
    if (url) {
      setPreviewUrl(url);
      setPreviewOpen(true);
    } else {
      toast({ title: "Error", description: "Could not load document.", variant: "destructive" });
    }
  };

  const filtered = docs.filter((d) => {
    const tabMatch = activeTab === "All" || d.status.toLowerCase() === activeTab.toLowerCase();
    const searchMatch = !search || d.user_name?.toLowerCase().includes(search.toLowerCase()) ||
      d.doc_type.toLowerCase().includes(search.toLowerCase()) || d.file_name.toLowerCase().includes(search.toLowerCase());
    const ownerMatch = isAdmin || d.user_id === user?.id;
    return tabMatch && searchMatch && ownerMatch;
  });

  const stats = {
    total: docs.filter((d) => isAdmin || d.user_id === user?.id).length,
    pending: docs.filter((d) => (isAdmin || d.user_id === user?.id) && d.status === "pending").length,
    approved: docs.filter((d) => (isAdmin || d.user_id === user?.id) && d.status === "approved").length,
    rejected: docs.filter((d) => (isAdmin || d.user_id === user?.id) && d.status === "rejected").length,
  };

  const docTypeLabel = (t: string) => DOC_TYPES.find((d) => d.value === t)?.label || t;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">KYC Management &amp; Live Verification</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isAdmin ? "Review user KYC records, verify government credentials, and activate Payment Gateway access." : "Complete instant government verified KYC via Aadhaar OTP and PAN check to activate Payment Gateway."}
          </p>
        </div>
        {!isAdmin && (
          <Button variant="hero" size="sm" onClick={() => setUploadOpen(true)}>
            <Upload className="w-4 h-4 mr-1.5" /> Upload Additional Document
          </Button>
        )}
      </div>

      {/* Non-admin Overall KYC Status Banner */}
      {!isAdmin && (
        <div className="p-4 rounded-xl border bg-card shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl border ${
              profile?.kycStatus === "approved" || profile?.kycStatus === "verified"
                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600"
                : profile?.kycStatus === "pending"
                ? "bg-amber-500/10 border-amber-500/20 text-amber-600"
                : profile?.kycStatus === "rejected"
                ? "bg-destructive/10 border-destructive/20 text-destructive"
                : "bg-blue-500/10 border-blue-500/20 text-blue-600"
            }`}>
              {profile?.kycStatus === "approved" || profile?.kycStatus === "verified" ? (
                <ShieldCheck className="w-6 h-6" />
              ) : profile?.kycStatus === "pending" ? (
                <Clock className="w-6 h-6 animate-pulse" />
              ) : profile?.kycStatus === "rejected" ? (
                <ShieldX className="w-6 h-6" />
              ) : (
                <Fingerprint className="w-6 h-6" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-foreground">
                  {profile?.kycStatus === "approved" || profile?.kycStatus === "verified"
                    ? "KYC Approved & Active ✓"
                    : profile?.kycStatus === "pending"
                    ? "KYC Submitted & Under Admin Review ⏳"
                    : profile?.kycStatus === "rejected"
                    ? "KYC Rejected"
                    : "Complete Your KYC Verification"}
                </h3>
                <Badge variant={
                  isFullyVerified
                    ? "default"
                    : profile?.kycStatus === "pending"
                    ? "outline"
                    : "secondary"
                } className={
                  isFullyVerified
                    ? "bg-emerald-600 text-white"
                    : profile?.kycStatus === "pending"
                    ? "border-amber-500 text-amber-600 bg-amber-500/10"
                    : ""
                }>
                  {isFullyVerified
                    ? "Approved ✓"
                    : profile?.kycStatus === "pending"
                    ? "Under Review"
                    : "Action Required"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isFullyVerified
                  ? "Your government credentials (Aadhaar & PAN) have been successfully verified and approved. Payment Gateway (PG) and all portal services are unlocked."
                  : profile?.kycStatus === "pending"
                  ? "Your live Aadhaar and PAN documents have been verified and submitted. Admin approval is pending; PG will be enabled upon approval."
                  : profile?.kycStatus === "rejected"
                  ? "Your KYC documents were rejected by Admin. Please check document details and re-verify below."
                  : "Complete 1. Aadhaar Card OTP verification and 2. PAN Card Advance verification below to activate Payment Gateway (PG)."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ─── Real-time Online KYC Verification Cards (Non-Admin / End-Users Only) ─── */}
      {!isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Aadhaar Verification Card */}
        <Card className="border border-border/80 bg-card shadow-sm">
          <CardHeader className="pb-3 border-b border-border/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600">
                  <Fingerprint className="w-5 h-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-bold text-foreground">1. Aadhaar Card Verification</CardTitle>
                  <p className="text-xs text-muted-foreground">Official UIDAI 2-step OTP flow via linked mobile</p>
                </div>
              </div>
              <Badge variant={aadhaarStep === "verified" ? "default" : "outline"} className={aadhaarStep === "verified" ? (aadhaarVerifiedData?.status === "approved" ? "bg-emerald-600 hover:bg-emerald-600 text-white" : "bg-amber-600 hover:bg-amber-600 text-white") : ""}>
                {aadhaarStep === "verified" ? (aadhaarVerifiedData?.status === "approved" ? "Approved ✓" : "Verified ⏳ Pending Review") : `Fee: ₹${kycRates.aadhaarRetailRate}`}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            {aadhaarStep === "verified" ? (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  {aadhaarVerifiedData?.status === "approved" ? (
                    <span className="text-emerald-700 flex items-center gap-1.5"><ShieldCheck className="w-5 h-5 text-emerald-600" /> Aadhaar Verified &amp; Approved by Admin ✓</span>
                  ) : (
                    <span className="text-amber-700 flex items-center gap-1.5"><Clock className="w-5 h-5 text-amber-600" /> Aadhaar Verified via UIDAI OTP (Pending Admin Approval ⏳)</span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <p><strong>Masked Aadhaar:</strong> {aadhaarVerifiedData?.id_number_masked || aadhaarMasked}</p>
                  {aadhaarVerifiedData?.full_name && <p><strong>Name:</strong> {aadhaarVerifiedData.full_name}</p>}
                  {aadhaarVerifiedData?.dob && <p><strong>DOB:</strong> {aadhaarVerifiedData.dob}</p>}
                  {aadhaarVerifiedData?.gender && <p><strong>Gender:</strong> {aadhaarVerifiedData.gender}</p>}
                  {aadhaarVerifiedData?.details?.address?.state && (
                    <p><strong>State:</strong> {aadhaarVerifiedData.details.address.state}</p>
                  )}
                </div>
              </div>
            ) : aadhaarStep === "otp" ? (
              <div className="space-y-4">
                <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800">
                  OTP has been sent to the mobile number registered with Aadhaar <strong>{aadhaarMasked}</strong>.
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Enter 6-Digit OTP</Label>
                  <Input
                    type="text"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={aadhaarOtp}
                    onChange={(e) => setAadhaarOtp(e.target.value.replace(/\D/g, ""))}
                    className="font-mono text-center tracking-widest text-lg h-11"
                  />
                </div>
                <div className="flex items-center justify-between gap-3 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={aadhaarTimer > 0 || aadhaarLoading}
                    onClick={handleGenerateAadhaarOtp}
                    className="text-xs"
                  >
                    {aadhaarTimer > 0 ? `Resend in ${aadhaarTimer}s` : "Resend OTP"}
                  </Button>
                  <Button
                    size="sm"
                    disabled={aadhaarOtp.length !== 6 || aadhaarLoading}
                    onClick={handleSubmitAadhaarOtp}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-5"
                  >
                    {aadhaarLoading ? "Verifying..." : "Verify OTP"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">12-Digit Aadhaar Number</Label>
                  <Input
                    type="text"
                    maxLength={12}
                    placeholder="Enter 12-digit Aadhaar number"
                    value={aadhaarNumber}
                    onChange={(e) => setAadhaarNumber(e.target.value.replace(/\D/g, ""))}
                    className="font-mono h-11"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Flat ₹{kycRates.aadhaarRetailRate} will be debited from Main Wallet. If OTP fails, charge is 100% refunded.
                  </p>
                </div>
                <Button
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold h-10 shadow-sm"
                  disabled={aadhaarNumber.length !== 12 || aadhaarLoading}
                  onClick={handleGenerateAadhaarOtp}
                >
                  {aadhaarLoading ? "Sending OTP..." : "Generate Aadhaar OTP"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* PAN Verification Card */}
        <Card className="border border-border/80 bg-card shadow-sm">
          <CardHeader className="pb-3 border-b border-border/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-bold text-foreground">2. PAN Card Advance Verification</CardTitle>
                  <p className="text-xs text-muted-foreground">Instant NSDL / Income Tax Department verification</p>
                </div>
              </div>
              <Badge variant={panVerifiedData ? "default" : "outline"} className={panVerifiedData ? (panVerifiedData?.status === "approved" ? "bg-emerald-600 hover:bg-emerald-600 text-white" : "bg-amber-600 hover:bg-amber-600 text-white") : ""}>
                {panVerifiedData ? (panVerifiedData?.status === "approved" ? "Approved ✓" : "Verified ⏳ Pending Review") : `Fee: ₹${kycRates.panRetailRate}`}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            {panVerifiedData ? (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  {panVerifiedData?.status === "approved" ? (
                    <span className="text-emerald-700 flex items-center gap-1.5"><ShieldCheck className="w-5 h-5 text-emerald-600" /> PAN Verified &amp; Approved by Admin ✓</span>
                  ) : (
                    <span className="text-amber-700 flex items-center gap-1.5"><Clock className="w-5 h-5 text-amber-600" /> PAN Verified via Income Tax API (Pending Admin Approval ⏳)</span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <p><strong>PAN Number:</strong> {panVerifiedData.id_number_masked || panNumber.toUpperCase()}</p>
                  {panVerifiedData.full_name && <p><strong>Holder Name:</strong> {panVerifiedData.full_name}</p>}
                  {panVerifiedData.details?.category && <p><strong>Category:</strong> {panVerifiedData.details.category}</p>}
                  {panVerifiedData.dob && <p><strong>DOB:</strong> {panVerifiedData.dob}</p>}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">10-Character PAN Number</Label>
                  <Input
                    type="text"
                    maxLength={10}
                    placeholder="e.g. ABCDE1234F"
                    value={panNumber}
                    onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                    className="font-mono uppercase h-11"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Flat ₹{kycRates.panRetailRate} will be debited from Main Wallet. If verification fails, fee is refunded.
                  </p>
                </div>
                <Button
                  className="w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold h-10 shadow-sm"
                  disabled={panNumber.length !== 10 || panLoading}
                  onClick={handleVerifyPan}
                >
                  {panLoading ? "Verifying..." : "Verify PAN Advance"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Total", value: stats.total, color: "text-primary" },
          { label: "Approved", value: stats.approved, color: "text-success" },
          { label: "Pending", value: stats.pending, color: "text-warning" },
          { label: "Rejected", value: stats.rejected, color: "text-destructive" },
        ].map((s) => (
          <div key={s.label} className="p-4 rounded-xl bg-gradient-card border border-border">
            <div className="text-xs text-muted-foreground uppercase tracking-wider">{s.label}</div>
            <div className={`text-2xl font-heading font-bold mt-1 ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-1 max-w-sm px-3 py-2 rounded-lg border border-border bg-card">
          <Search className="w-4 h-4 text-muted-foreground" />
          <input
            type="text" placeholder="Search by name or document..." value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none flex-1"
          />
        </div>
        <div className="flex gap-1 p-1 rounded-lg bg-secondary/50">
          {tabs.map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${activeTab === tab ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl bg-gradient-card border border-border overflow-hidden">
        <div className="flex items-center gap-2 p-5 border-b border-border">
          <FileText className="w-5 h-5 text-primary" />
          <h2 className="font-heading font-semibold text-foreground">KYC Documents</h2>
          <span className="text-xs text-muted-foreground ml-2">({filtered.length})</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-muted-foreground">Loading documents...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">No documents found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-left text-xs text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Document</th>
                  {isAdmin && <th className="p-4">User</th>}
                  <th className="p-4">File Name</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Submitted</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((doc) => {
                  const statusInfo = STATUS_CONFIG[doc.status] || STATUS_CONFIG.pending;
                  const StatusIcon = statusInfo.icon;
                  return (
                    <tr key={doc.id} className="hover:bg-muted/20 transition-colors">
                      <td className="p-4 font-medium text-foreground">{docTypeLabel(doc.doc_type)}</td>
                      {isAdmin && (
                        <td className="p-4">
                          <div className="font-medium text-foreground">{doc.user_name}</div>
                          <div className="text-xs text-muted-foreground">{doc.user_role}</div>
                        </td>
                      )}
                      <td className="p-4 text-muted-foreground">
                        <div className="font-medium text-foreground">{doc.file_name}</div>
                        {doc.review_note && (
                          <div className="text-[11px] text-muted-foreground/80 font-mono mt-0.5">{doc.review_note}</div>
                        )}
                      </td>
                      <td className="p-4">
                        <Badge variant="outline" className={`gap-1 ${statusInfo.className}`}>
                          <StatusIcon className="w-3 h-3" />
                          {statusInfo.label}
                        </Badge>
                      </td>
                      <td className="p-4 text-xs text-muted-foreground">
                        {new Date(doc.created_at).toLocaleDateString()}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-1.5">
                          {isAdmin && doc.status === "pending" && (
                            <>
                              <Button
                                size="sm"
                                onClick={() => handleQuickApprove(doc.id, doc.user_id)}
                                className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1"
                                title="Approve this document"
                              >
                                <Check className="w-3.5 h-3.5" /> Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => { setReviewDoc(doc); setReviewOpen(true); }}
                                className="h-7 px-2 text-xs text-destructive border-destructive/30 hover:bg-destructive/10"
                                title="Reject with note"
                              >
                                <X className="w-3.5 h-3.5" /> Reject
                              </Button>
                            </>
                          )}

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {doc.file_path && !doc.file_path.startsWith("api_verified") && (
                                <DropdownMenuItem onClick={() => handlePreview(doc)}>
                                  <Eye className="w-4 h-4 mr-2" /> View File
                                </DropdownMenuItem>
                              )}
                              {isAdmin && (
                                <>
                                  <DropdownMenuItem onClick={() => { setReviewDoc(doc); setReviewOpen(true); }}>
                                    <ShieldCheck className="w-4 h-4 mr-2" /> Review Details
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => handleApproveAllUser(doc.user_id)} className="text-emerald-600 font-medium">
                                    <CheckCircle2 className="w-4 h-4 mr-2" /> Approve All for {doc.user_name || "User"}
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload Dialog */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Additional KYC Document</DialogTitle>
            <DialogDescription>Select document type and upload a clear scanned copy or photo.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>Document Type</Label>
              <Select value={uploadType} onValueChange={setUploadType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select document type" />
                </SelectTrigger>
                <SelectContent>
                  {DOC_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Document File</Label>
              <Input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setUploadOpen(false)}>Cancel</Button>
              <Button onClick={handleUpload} disabled={uploading}>
                {uploading ? "Uploading..." : "Upload Document"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Review Dialog */}
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review KYC Document</DialogTitle>
            <DialogDescription>Approve or reject this document.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>Review Note (optional)</Label>
              <Textarea
                placeholder="Reason for approval or rejection..."
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="destructive" onClick={() => handleReview("rejected")} disabled={reviewing}>
                Reject
              </Button>
              <Button variant="default" onClick={() => handleReview("approved")} disabled={reviewing}>
                Approve
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Document Preview</DialogTitle>
          </DialogHeader>
          <div className="pt-4 flex justify-center max-h-[70vh] overflow-auto">
            {previewUrl && (
              <img src={previewUrl} alt="Preview" className="max-w-full h-auto rounded-lg object-contain" />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
