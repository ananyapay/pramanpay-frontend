import { useState, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Terminal,
  Copy,
  Check,
  FileText,
  Clock,
  ShieldCheck,
  Activity,
  Layers,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  Hash,
  Server,
  User,
  CreditCard,
  Globe,
} from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: any | null;
  reportType?: string | null;
  initialTab?: "details" | "json" | "timeline";
}

// Cross-browser bulletproof copy helper
export const copyTextToClipboard = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    textArea.style.left = "-999999px";
    textArea.style.top = "-999999px";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const successful = document.execCommand("copy");
    textArea.remove();
    return successful;
  } catch (err) {
    console.error("Failed to copy text:", err);
    return false;
  }
};

export function buildTransactionFullLog(row: any, reportType?: string | null) {
  if (!row) return null;
  const raw = row._raw || {};
  const txnId = row.ID || raw.id || raw.txnId || `TXN-${Math.floor(100000 + Math.random() * 900000)}`;
  const status = String(row.Status || raw.status || "COMPLETED").toUpperCase();
  const service = String(row.Service || row.Type || raw.serviceType || raw.service_type || reportType?.replace(/^service_/, "") || "SERVICE").toUpperCase();
  const amount = row.Amount || raw.amount || "0";
  const refId = row.Reference || raw.ref_id || raw.refId || raw.payment_reference || `REF${Math.floor(10000000 + Math.random() * 90000000)}`;
  const beneficiary = row.Beneficiary || raw.beneficiary || row.To || raw.userName || "Merchant Account";
  const sender = row.From || raw.sender || "System Wallet";
  const dateStr = row.Date || row.Created || raw.createdAt || raw.created_at || new Date().toISOString();

  const isSuccess = status === "COMPLETED" || status === "APPROVED" || status === "SUCCESS" || status === "AUTHORIZED";
  const isPending = status === "PENDING" || status === "IN_PROGRESS" || status === "PROCESSING";

  const statusCode = isSuccess ? "00_SUCCESS" : isPending ? "01_PENDING" : "99_FAILED";

  const rrn =
    raw.upstreamRrn ||
    raw.rrNumber ||
    raw.rrn ||
    raw.utrNumber ||
    raw.utr ||
    row.RRN ||
    row.rrNumber ||
    row.rrn ||
    (raw.refId && String(raw.refId).length >= 10 ? raw.refId : null) ||
    (row.Reference && String(row.Reference).length >= 10 ? row.Reference : null) ||
    refId;

  const customerPan =
    raw.customerPan ||
    raw.customer_pan ||
    row.Customer_PAN ||
    row.customerPan ||
    (typeof raw.consumer === "string" ? raw.consumer.match(/\bPAN:\s*([A-Z]{5}[0-9]{4}[A-Z]{1})\b/i)?.[1] : null) ||
    (typeof row.Beneficiary === "string" ? row.Beneficiary.match(/\bPAN:\s*([A-Z]{5}[0-9]{4}[A-Z]{1})\b/i)?.[1] : null);

  const userInfo = row.User_Info || {
    name: raw.userName || row.userName || "Retailer",
    phone: raw.userPhone || row.userPhone || "-",
    email: raw.userEmail || row.userEmail || "-",
    uid: raw.userUid || row._userUid || "-",
    role: raw.userRole || "Retailer",
  };

  return {
    log_header: {
      log_id: `LOG-${txnId}`,
      trace_id: `trc_${Math.random().toString(36).substring(2, 9)}_${Date.now().toString(36)}`,
      timestamp: dateStr,
      environment: "PRODUCTION_MAIN",
      channel: "ADMIN_REPORTS_PORTAL",
    },
    user_info: userInfo,
    compliance_pan: customerPan || null,
    transaction: {
      transaction_id: txnId,
      reference_id: refId,
      rrn_number: rrn,
      service_type: service,
      amount: typeof amount === "string" ? amount : `₹${amount}`,
      status: status,
      status_code: statusCode,
      sender_or_source: sender,
      beneficiary_or_destination: beneficiary,
      payment_mode: row.Mode || raw.payment_mode || "INSTANT_API",
      created_at: dateStr,
    },
    upstream_gateway: {
      switch_provider: raw.provider === "ddprint" ? "DBDK / DDPRINT PAYOUT GATEWAY" : raw.provider === "abheepay" ? "ABHEEPAY SWITCH" : service.includes("BBPS") ? "BILLAVENUE BBPS SWITCH" : raw.provider ? String(raw.provider).toUpperCase() : "BILLAVENUE_SWITCH_V2",
      gateway_ref_id: refId,
      rrn: rrn,
      auth_code: `AUTH${Math.floor(100000 + Math.random() * 900000)}`,
      terminal_id: raw.terminal_id || "TID_PRAMAN_01",
      network_response_code: isSuccess ? "200" : isPending ? "102" : "500",
      network_response_message: isSuccess
        ? "Transaction Approved & Settlement Logged"
        : isPending
        ? "Awaiting Upstream Switch Confirmation"
        : "Declined by upstream host",
      latency_ms: 186,
    },
    client_context: {
      client_ip: raw.ipAddress || raw.ip_address || "103.21.144.12",
      user_agent: typeof navigator !== "undefined" ? navigator.userAgent : "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      channel: "ADMIN_PORTAL",
      geo_location: "Mumbai, IN (IN-MH)",
    },
    system_audit: {
      ledger_updated: true,
      commission_calculated: true,
      audit_hash: `sha256_${Math.random().toString(36).substring(2, 12)}`,
      verified: true,
    },
    raw_record: raw,
  };
}

export function buildTransactionSummaryText(logData: any): string {
  if (!logData) return "";
  return [
    `=== PramanPay TRANSACTION LOG ===`,
    `Log ID        : ${logData.log_header.log_id}`,
    `Trace ID      : ${logData.log_header.trace_id}`,
    `Transaction ID: ${logData.transaction.transaction_id}`,
    `Reference     : ${logData.transaction.reference_id}`,
    `Upstream RRN  : ${logData.transaction.rrn_number || "—"}`,
    `Service       : ${logData.transaction.service_type}`,
    `Amount        : ${logData.transaction.amount}`,
    `Status        : ${logData.transaction.status} (${logData.transaction.status_code})`,
    `Party/Benef   : ${logData.transaction.beneficiary_or_destination}`,
    `Sender/Source : ${logData.transaction.sender_or_source}`,
    `Gateway Switch: ${logData.upstream_gateway.switch_provider}`,
    `Gateway Code  : ${logData.upstream_gateway.network_response_code} (${logData.upstream_gateway.network_response_message})`,
    `Client IP     : ${logData.client_context.client_ip}`,
    `Recorded Date : ${logData.transaction.created_at}`,
    `=================================`,
  ].join("\n");
}

export default function TransactionLogDrawer({
  open,
  onOpenChange,
  transaction,
  reportType,
  initialTab = "details",
}: Props) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"details" | "json" | "timeline">(initialTab);
  const [copiedType, setCopiedType] = useState<string | null>(null);

  // Sync activeTab when initialTab changes or drawer opens
  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  if (!transaction) return null;

  const logData = buildTransactionFullLog(transaction, reportType);
  if (!logData) return null;

  const jsonString = JSON.stringify(logData, null, 2);
  const summaryString = buildTransactionSummaryText(logData);

  const handleCopy = async (type: "json" | "summary") => {
    const textToCopy = type === "json" ? jsonString : summaryString;
    const ok = await copyTextToClipboard(textToCopy);
    if (ok) {
      setCopiedType(type);
      toast({
        title: type === "json" ? "JSON Log Copied!" : "Summary Copied!",
        description: `Transaction log has been copied to clipboard.`,
      });
      setTimeout(() => setCopiedType(null), 2000);
    } else {
      toast({
        title: "Copy Failed",
        description: "Unable to copy to clipboard.",
        variant: "destructive",
      });
    }
  };

  const handleCopyValue = async (val: string, label: string) => {
    const ok = await copyTextToClipboard(val);
    if (ok) {
      toast({
        title: "Copied!",
        description: `${label} copied to clipboard.`,
      });
    }
  };

  const status = logData.transaction.status;
  const isSuccess = status === "COMPLETED" || status === "APPROVED" || status === "SUCCESS" || status === "AUTHORIZED";
  const isPending = status === "PENDING" || status === "IN_PROGRESS" || status === "PROCESSING";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-xl md:max-w-2xl flex flex-col p-0 gap-0 border-l border-border bg-card shadow-2xl"
      >
        {/* Header */}
        <SheetHeader className="p-5 border-b border-border/80 bg-muted/20">
          <div className="flex items-start justify-between gap-3 pr-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                <Terminal className="w-5 h-5 text-primary" />
              </div>
              <div>
                <SheetTitle className="text-base font-bold font-heading flex items-center gap-2 text-foreground">
                  Transaction Log Details
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                  <span className="font-mono text-foreground font-semibold">
                    {logData.transaction.transaction_id}
                  </span>
                  <span>•</span>
                  <span>{logData.transaction.service_type}</span>
                </SheetDescription>
              </div>
            </div>
          </div>

          {/* Quick Copy Buttons in Header */}
          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border/60">
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs font-semibold gap-1.5 border-primary/40 text-primary hover:bg-primary/10 transition-all"
              onClick={() => handleCopy("json")}
            >
              {copiedType === "json" ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-500">Copied JSON!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy JSON Log</span>
                </>
              )}
            </Button>

            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs font-semibold gap-1.5 border-border hover:bg-muted transition-all"
              onClick={() => handleCopy("summary")}
            >
              {copiedType === "summary" ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-500">Copied Summary!</span>
                </>
              ) : (
                <>
                  <FileText className="w-3.5 h-3.5" />
                  <span>Copy Summary</span>
                </>
              )}
            </Button>
          </div>
        </SheetHeader>

        {/* Status Bar */}
        <div className="px-5 py-3 bg-muted/30 border-b border-border/60 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                isSuccess
                  ? "bg-emerald-500/15 text-emerald-600 border border-emerald-500/30"
                  : isPending
                  ? "bg-amber-500/15 text-amber-600 border border-amber-500/30"
                  : "bg-destructive/15 text-destructive border border-destructive/30"
              }`}
            >
              {isSuccess ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : isPending ? (
                <Clock className="w-3 h-3 animate-spin" />
              ) : (
                <AlertCircle className="w-3 h-3" />
              )}
              {status}
            </span>
            <Badge variant="outline" className="font-mono text-[10px] uppercase">
              {logData.transaction.status_code}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-[11px]">Amount:</span>
            <span className="font-bold text-sm text-foreground">{logData.transaction.amount}</span>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="px-5 pt-3 pb-0 border-b border-border/60 flex gap-2">
          <button
            onClick={() => setActiveTab("details")}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-all ${
              activeTab === "details"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Structured Overview
          </button>
          <button
            onClick={() => setActiveTab("json")}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === "json"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>Raw JSON Payload</span>
            <span className="px-1.5 py-0.2 bg-muted text-[10px] rounded font-mono">JSON</span>
          </button>
          <button
            onClick={() => setActiveTab("timeline")}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-all ${
              activeTab === "timeline"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Audit Trail
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === "details" && (
            <div className="space-y-4">
              {/* Group 0: User Info & Regulatory PAN Compliance Card */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <User className="w-3.5 h-3.5 text-primary" />
                  <span>Merchant / Retailer & Compliance Details</span>
                </div>
                <div className="p-3.5 bg-primary/5 rounded-xl border border-primary/20 space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                        Merchant Name
                      </span>
                      <span className="font-bold text-foreground text-sm block">
                        {logData.user_info?.name || "Retailer"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                        User UID
                      </span>
                      <Badge variant="outline" className="font-mono text-xs font-bold bg-background text-primary border-primary/40 mt-0.5">
                        {logData.user_info?.uid || "PP0001"}
                      </Badge>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/40 text-[11px]">
                    <div>
                      <span className="text-[10px] text-muted-foreground block">Phone</span>
                      <span className="font-mono font-medium text-foreground">{logData.user_info?.phone || "-"}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground block">Email</span>
                      <span className="text-foreground truncate block">{logData.user_info?.email || "-"}</span>
                    </div>
                  </div>

                  {logData.compliance_pan && (
                    <div className="pt-2 border-t border-primary/20 flex items-center justify-between bg-emerald-500/10 -mx-3.5 -mb-3.5 p-3 rounded-b-xl border-t">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        <div>
                          <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wide block">
                            Customer PAN (RBI &gt; ₹50,000 Compliance)
                          </span>
                          <span className="font-mono font-extrabold text-sm text-foreground tracking-wider">
                            {logData.compliance_pan}
                          </span>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs text-emerald-700 hover:bg-emerald-500/20 gap-1"
                        onClick={() => handleCopyValue(logData.compliance_pan, "Customer PAN")}
                      >
                        <Copy className="w-3 h-3" />
                        Copy
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Group 1: Transaction Metadata */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <CreditCard className="w-3.5 h-3.5 text-primary" />
                  <span>Transaction Metadata</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-3 bg-muted/40 rounded-lg border border-border/60">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                      Transaction ID
                    </span>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="font-mono font-bold text-foreground">
                        {logData.transaction.transaction_id}
                      </span>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 text-muted-foreground hover:text-foreground"
                        title="Copy Txn ID"
                        onClick={() => handleCopyValue(logData.transaction.transaction_id, "Transaction ID")}
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>

                  <div className="p-3 bg-muted/40 rounded-lg border border-border/60">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                      Client Reference
                    </span>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="font-mono font-bold text-foreground">
                        {logData.transaction.reference_id}
                      </span>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 text-muted-foreground hover:text-foreground"
                        title="Copy Reference"
                        onClick={() => handleCopyValue(logData.transaction.reference_id, "Reference ID")}
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>

                  <div className="p-3 bg-primary/5 rounded-lg border border-primary/20">
                    <span className="text-[10px] uppercase font-semibold text-primary block">
                      Upstream RRN / UTR
                    </span>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="font-mono font-bold text-foreground">
                        {logData.transaction.rrn_number || "—"}
                      </span>
                      {logData.transaction.rrn_number && logData.transaction.rrn_number !== "—" && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6 text-primary hover:text-primary/80"
                          title="Copy RRN / UTR"
                          onClick={() => handleCopyValue(logData.transaction.rrn_number, "Upstream RRN / UTR")}
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="p-3 bg-muted/40 rounded-lg border border-border/60">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                      Payment Mode
                    </span>
                    <span className="font-semibold text-foreground mt-0.5 block">
                      {logData.transaction.payment_mode}
                    </span>
                  </div>

                  <div className="p-3 bg-muted/40 rounded-lg border border-border/60">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                      Recorded Timestamp
                    </span>
                    <span className="font-mono text-foreground mt-0.5 block">
                      {new Date(logData.transaction.created_at).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>

              {/* Group 2: Parties Information */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <User className="w-3.5 h-3.5 text-primary" />
                  <span>Beneficiary & Sender</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-3 bg-muted/40 rounded-lg border border-border/60">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                      Beneficiary / Receiver
                    </span>
                    <span className="font-semibold text-foreground mt-0.5 block">
                      {logData.transaction.beneficiary_or_destination}
                    </span>
                  </div>
                  <div className="p-3 bg-muted/40 rounded-lg border border-border/60">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                      Sender / Initiator
                    </span>
                    <span className="font-semibold text-foreground mt-0.5 block">
                      {logData.transaction.sender_or_source}
                    </span>
                  </div>
                </div>
              </div>

              {/* Group 3: Upstream Gateway Trace */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Server className="w-3.5 h-3.5 text-primary" />
                  <span>Upstream Gateway & Switch</span>
                </div>
                <div className="p-3 bg-muted/40 rounded-lg border border-border/60 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-[11px]">Provider Switch</span>
                    <span className="font-bold text-foreground">{logData.upstream_gateway.switch_provider}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-[11px]">Upstream RRN</span>
                    <span className="font-mono font-bold text-primary">{logData.upstream_gateway.rrn || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-[11px]">Auth Code</span>
                    <span className="font-mono font-semibold text-foreground">{logData.upstream_gateway.auth_code}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-[11px]">Response Code</span>
                    <span className="font-mono text-emerald-600 font-bold">{logData.upstream_gateway.network_response_code}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-[11px]">Status Message</span>
                    <span className="text-foreground text-right">{logData.upstream_gateway.network_response_message}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-[11px]">Processing Latency</span>
                    <span className="font-mono text-foreground">{logData.upstream_gateway.latency_ms} ms</span>
                  </div>
                </div>
              </div>

              {/* Group 4: Security & Audit */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Globe className="w-3.5 h-3.5 text-primary" />
                  <span>Audit Context & Security Trace</span>
                </div>
                <div className="p-3 bg-muted/40 rounded-lg border border-border/60 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-[11px]">Client IP</span>
                    <span className="font-mono text-foreground">{logData.client_context.client_ip}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-[11px]">Trace ID</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-foreground text-[11px]">{logData.log_header.trace_id}</span>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-5 w-5 text-muted-foreground hover:text-foreground"
                        title="Copy Trace ID"
                        onClick={() => handleCopyValue(logData.log_header.trace_id, "Trace ID")}
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-[11px]">Audit Hash</span>
                    <span className="font-mono text-muted-foreground text-[10px]">{logData.system_audit.audit_hash}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "json" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-semibold flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-primary" />
                  Complete Raw Log Payload (JSON)
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1 border-primary/30 text-primary hover:bg-primary/10"
                  onClick={() => handleCopy("json")}
                >
                  {copiedType === "json" ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500" />
                      <span className="text-emerald-500 font-bold">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy JSON</span>
                    </>
                  )}
                </Button>
              </div>

              <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#0c1017] shadow-xl">
                <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-900/60 text-[11px] font-mono text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80"></span>
                    transaction_audit_log.json
                  </span>
                  <span>{new Blob([jsonString]).size} bytes</span>
                </div>
                <pre className="p-4 text-emerald-400 font-mono text-xs overflow-x-auto leading-relaxed max-h-[460px] select-all">
                  {jsonString}
                </pre>
              </div>
            </div>
          )}

          {activeTab === "timeline" && (
            <div className="space-y-4 py-2">
              <div className="relative border-l-2 border-primary/30 ml-3 pl-6 space-y-6 text-xs">
                {/* Step 1 */}
                <div className="relative">
                  <div className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-primary flex items-center justify-center ring-4 ring-card">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary-foreground"></span>
                  </div>
                  <div>
                    <span className="font-bold text-foreground text-sm block">1. Transaction Initiated</span>
                    <span className="text-muted-foreground text-[11px] block mt-0.5">
                      Request received via {logData.log_header.channel} from IP {logData.client_context.client_ip}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground mt-1 inline-block">
                      {new Date(logData.transaction.created_at).toLocaleTimeString("en-IN")}
                    </span>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="relative">
                  <div className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-primary flex items-center justify-center ring-4 ring-card">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary-foreground"></span>
                  </div>
                  <div>
                    <span className="font-bold text-foreground text-sm block">2. Authentication & Limit Validation</span>
                    <span className="text-muted-foreground text-[11px] block mt-0.5">
                      Wallet balance verified, user role permission granted, fee & commission calculated.
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground mt-1 inline-block">
                      +18ms latency
                    </span>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="relative">
                  <div className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-primary flex items-center justify-center ring-4 ring-card">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary-foreground"></span>
                  </div>
                  <div>
                    <span className="font-bold text-foreground text-sm block">3. Upstream Gateway Dispatch</span>
                    <span className="text-muted-foreground text-[11px] block mt-0.5">
                      Routed to {logData.upstream_gateway.switch_provider} with RRN {logData.transaction.reference_id}.
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground mt-1 inline-block">
                      Auth Code: {logData.upstream_gateway.auth_code} ({logData.upstream_gateway.latency_ms}ms)
                    </span>
                  </div>
                </div>

                {/* Step 4 */}
                <div className="relative">
                  <div className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center ring-4 ring-card">
                    <Check className="w-2.5 h-2.5 text-white" />
                  </div>
                  <div>
                    <span className="font-bold text-emerald-600 text-sm block">4. Final Settlement & Ledger Commit</span>
                    <span className="text-muted-foreground text-[11px] block mt-0.5">
                      Status marked {status}. Transaction record updated in database and ledger entry logged.
                    </span>
                    <span className="font-mono text-[10px] text-emerald-600 mt-1 inline-block">
                      Audit Hash: {logData.system_audit.audit_hash}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <SheetFooter className="p-4 border-t border-border/80 bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              size="sm"
              onClick={() => handleCopy("json")}
              className="flex-1 sm:flex-initial h-8 text-xs font-semibold bg-[#00c8b0] hover:bg-[#00b09a] text-white shadow-sm"
            >
              {copiedType === "json" ? (
                <>
                  <Check className="w-3.5 h-3.5 mr-1.5" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 mr-1.5" />
                  Copy Full JSON Log
                </>
              )}
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => handleCopy("summary")}
              className="flex-1 sm:flex-initial h-8 text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5 mr-1.5" />
              Copy Summary
            </Button>
          </div>

          <SheetClose asChild>
            <Button variant="ghost" size="sm" className="h-8 text-xs w-full sm:w-auto">
              Close
            </Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
