import React, { useState, useRef, useEffect, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableScrollContainer } from "@/components/ui/table-scroll-container";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/services/api";
import { downloadCSV, downloadExcel } from "@/lib/csv-export";
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  Download,
  RefreshCw,
  Loader2,
  Search,
  Check,
  ChevronsUpDown,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

interface ServiceOption {
  key: string;
  label: string;
  category?: string;
}

export default function DashboardReconciliation() {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [availableServices, setAvailableServices] = useState<ServiceOption[]>([
    { key: "all", label: "All Services (Combined)" },
    { key: "pos", label: "POS Terminal" },
    { key: "pg", label: "Payment Gateway (PG - All)" },
    { key: "co_pg1", label: "CO PG1" },
    { key: "cs_pg2", label: "CS PG2" },
    { key: "upi_qr", label: "UPI QR (SM0001)" },
    { key: "bbps", label: "BBPS QR" },
    { key: "bbps_ab", label: "BBPS AB" },
    { key: "cc_bill_pay", label: "CC Bill Pay" },
    { key: "payout", label: "Payout AB" },
    { key: "payout_qr", label: "Payout QR (DBDK / DDPrint)" },
    { key: "aeps", label: "AEPS" },
    { key: "matm", label: "mATM" },
    { key: "recharge", label: "Recharge" },
    { key: "pan", label: "PAN Card" },
    { key: "credit_card", label: "Credit Card" },
    { key: "insurance", label: "Insurance" },
    { key: "loan", label: "Loan" },
    { key: "ppi_wallet", label: "PPI Wallet" },
    { key: "sound_box", label: "SoundBox" },
    { key: "travel_booking", label: "Travel Booking" },
    { key: "travel_package", label: "Travel Package" },
    { key: "bank_account", label: "Bank Account" },
  ]);

  const [selectedService, setSelectedService] = useState<string>("all");
  const [comboboxOpen, setComboboxOpen] = useState<boolean>(false);
  const [fileName, setFileName] = useState<string>("");
  const [parsedRows, setParsedRows] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [reconcileResult, setReconcileResult] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<string>("mismatched");

  // Date Filter State
  const [datePreset, setDatePreset] = useState<"all" | "today" | "yesterday" | "last7" | "thisMonth" | "custom">("today");
  const [startDate, setStartDate] = useState<string>(() => {
    const now = new Date();
    return now.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState<string>(() => {
    const now = new Date();
    return now.toISOString().slice(0, 10);
  });

  const handleDatePreset = (preset: "all" | "today" | "yesterday" | "last7" | "thisMonth") => {
    setDatePreset(preset);
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    if (preset === "all") {
      setStartDate("");
      setEndDate("");
    } else if (preset === "today") {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === "yesterday") {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const yStr = y.toISOString().slice(0, 10);
      setStartDate(yStr);
      setEndDate(yStr);
    } else if (preset === "last7") {
      const d7 = new Date();
      d7.setDate(d7.getDate() - 6);
      setStartDate(d7.toISOString().slice(0, 10));
      setEndDate(todayStr);
    } else if (preset === "thisMonth") {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(startOfMonth.toISOString().slice(0, 10));
      setEndDate(todayStr);
    }
  };

  // Load dynamically all services from Master Control
  useEffect(() => {
    const fetchMasterServices = async () => {
      try {
        const res = await apiFetch("/users/services");
        if (Array.isArray(res) && res.length > 0) {
          const mapped: ServiceOption[] = res.map((s: any) => ({
            key: s.serviceKey || s.key,
            label: s.serviceLabel || s.label || s.serviceKey,
          }));

          // Ensure All Services is at the top
          const uniqueList: ServiceOption[] = [{ key: "all", label: "All Services (Combined)" }];
          const seen = new Set(["all"]);

          for (const s of mapped) {
            if (!seen.has(s.key)) {
              seen.add(s.key);
              uniqueList.push(s);
            }
          }

          // If PG is not explicitly present, ensure PG is available
          if (!seen.has("pg")) {
            uniqueList.push({ key: "pg", label: "Payment Gateway (PG)" });
          }

          setAvailableServices(uniqueList);
        }
      } catch (err) {
        console.error("Failed to load services for reconciliation:", err);
      }
    };
    fetchMasterServices();
  }, []);

  const selectedServiceLabel = useMemo(() => {
    const found = availableServices.find((s) => s.key === selectedService);
    return found ? found.label : selectedService;
  }, [selectedService, availableServices]);

  // CSV / TSV Universal Parser
  const parseCSVText = (text: string): any[] => {
    const lines = text
      .split(/\r\n|\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length < 2) return [];

    // Detect delimiter: comma, tab, or semicolon
    const firstLine = lines[0];
    let delimiter = ",";
    if (firstLine.includes("\t")) delimiter = "\t";
    else if (firstLine.includes(";") && !firstLine.includes(",")) delimiter = ";";

    const headers = lines[0]
      .split(delimiter)
      .map((h) => h.replace(/^["']|["']$/g, "").trim().toLowerCase().replace(/[\s\-_]+/g, "_"));

    const rows: any[] = [];
    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(delimiter).map((p) => p.replace(/^["']|["']$/g, "").trim());
      if (parts.length === headers.length) {
        const obj: any = {};
        headers.forEach((h, idx) => {
          obj[h] = parts[idx];
        });
        rows.push(obj);
      }
    }
    return rows;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setReconcileResult(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const text = evt.target?.result as string;
        const rows = parseCSVText(text);
        if (rows.length === 0) {
          toast({
            title: "Empty or Unsupported File",
            description: "Please upload a valid CSV/Report file with transaction records and headers.",
            variant: "destructive",
          });
          return;
        }
        setParsedRows(rows);
        toast({
          title: "File Loaded Successfully",
          description: `Loaded ${rows.length} records from ${file.name}. Click 'Start Reconciliation'.`,
        });
      } catch (err: any) {
        toast({
          title: "Failed to read file",
          description: err.message,
          variant: "destructive",
        });
      }
    };
    reader.readAsText(file);
  };

  const runReconciliation = async () => {
    if (parsedRows.length === 0) {
      toast({
        title: "No data loaded",
        description: "Please upload a CSV / Report file from upstream provider first.",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    try {
      const res = await apiFetch("/transactions/reconcile", {
        method: "POST",
        body: JSON.stringify({
          service: selectedService,
          rows: parsedRows,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          datePreset,
        }),
      });

      if (res && res.success) {
        setReconcileResult(res);
        toast({
          title: "Reconciliation Complete!",
          description: `Matched: ${res.summary.matchedCount} | Mismatched: ${res.summary.mismatchCount} | Missing: ${res.summary.missingInPortalCount}`,
        });
        if (res.summary.mismatchCount > 0) {
          setActiveTab("mismatched");
        } else if (res.summary.missingInPortalCount > 0) {
          setActiveTab("missingPortal");
        } else {
          setActiveTab("matched");
        }
      } else {
        throw new Error(res?.error || "Reconciliation failed");
      }
    } catch (err: any) {
      toast({
        title: "Reconciliation Error",
        description: err.message || "Failed to process reconciliation",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExportTab = (tabName: string, format: "excel" | "csv" = "excel") => {
    if (!reconcileResult) return;
    let dataToExport: any[] = [];
    let fileSuffix = "report";

    if (tabName === "mismatched") {
      dataToExport = reconcileResult.amountMismatched.map((item: any) => ({
        Identifier: item.identifier,
        RRN: item.rrn,
        "Portal Ref ID": item.portalRef,
        "Portal Status": item.portalStatus,
        "Upstream Status": item.upstreamStatus,
        "Portal Amount": item.portalAmount,
        "Upstream Amount": item.upstreamAmount,
        "Amount Difference": item.amountDiff,
        User: item.user,
        Service: item.service,
        Reason: item.reason,
      }));
      fileSuffix = "Amount_Mismatch";
    } else if (tabName === "missingPortal") {
      dataToExport = reconcileResult.missingInPortal.map((item: any) => ({
        Identifier: item.identifier,
        "Upstream Ref": item.upstreamRef,
        "Upstream Status": item.upstreamStatus,
        "Upstream Amount": item.upstreamAmount,
        Reason: item.reason,
      }));
      fileSuffix = "Missing_In_Portal";
    } else if (tabName === "missingUpstream") {
      dataToExport = reconcileResult.missingInUpstream.map((item: any) => ({
        Identifier: item.identifier,
        "Portal Ref": item.portalRef,
        RRN: item.rrn,
        "Portal Status": item.portalStatus,
        "Portal Amount": item.portalAmount,
        User: item.user,
        Service: item.service,
        "Created At": item.createdAt,
        Reason: item.reason,
      }));
      fileSuffix = "Missing_In_Upstream";
    } else {
      dataToExport = reconcileResult.matched.map((item: any) => ({
        Identifier: item.identifier,
        RRN: item.rrn,
        "Portal Ref": item.portalRef,
        Status: item.portalStatus,
        Amount: item.portalAmount,
        User: item.user,
        Service: item.service,
      }));
      fileSuffix = "Matched";
    }

    if (dataToExport.length === 0) {
      toast({ title: "No records to export in this tab" });
      return;
    }

    const fileName = `Recon_${selectedService}_${fileSuffix}_${new Date().toISOString().slice(0, 10)}`;
    if (format === "excel") {
      downloadExcel(dataToExport, fileName);
    } else {
      downloadCSV(dataToExport, fileName);
    }

    toast({
      title: "Export Started",
      description: `Exported ${dataToExport.length} rows to ${fileName}.`,
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <RefreshCw className="w-6 h-6 text-primary" />
            Transaction Reconciliation
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Cross-match upstream provider statements (DBDK, BillAvenue, Bank CSV) against PramanPay portal records.
          </p>
        </div>
      </div>

      {/* Upload and Control Card */}
      <Card className="border border-border/60 shadow-sm bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">1. Select Service & Upload Upstream Statement</CardTitle>
          <CardDescription className="text-xs">
            Export a CSV/Report from your bank/upstream partner panel and upload here to detect any amount differences or missing transactions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Date Filter & Presets Row */}
          <div className="p-3 bg-muted/20 border border-border/50 rounded-lg space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                📅 Reconciliation Date Range Filter
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: "today", label: "Today" },
                  { key: "yesterday", label: "Yesterday" },
                  { key: "last7", label: "Last 7 Days" },
                  { key: "thisMonth", label: "This Month" },
                  { key: "all", label: "All Time (Complete)" },
                ].map((p) => (
                  <Button
                    key={p.key}
                    type="button"
                    size="sm"
                    variant={datePreset === p.key ? "default" : "outline"}
                    className={`h-7 px-2.5 text-xs font-medium rounded-md transition-all ${
                      datePreset === p.key
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "hover:bg-muted text-muted-foreground"
                    }`}
                    onClick={() => handleDatePreset(p.key as any)}
                  >
                    {p.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">From Date:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setDatePreset("custom");
                  }}
                  className="h-8 px-2.5 py-1 text-xs border rounded-md bg-background focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">To Date:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setDatePreset("custom");
                  }}
                  className="h-8 px-2.5 py-1 text-xs border rounded-md bg-background focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </div>

              {(startDate || endDate) && (
                <Badge variant="secondary" className="text-[11px] font-normal text-muted-foreground">
                  Active Filter: {startDate || "Earliest"} to {endDate || "Today"}
                </Badge>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            {/* Searchable Service Combobox with Suggestions */}
            <div className="space-y-1.5 flex flex-col">
              <label className="text-xs font-medium text-muted-foreground">
                Reconciliation Service (Search with Suggestion)
              </label>
              <Popover open={comboboxOpen} onOpenChange={setComboboxOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={comboboxOpen}
                    className="w-full justify-between font-normal text-left truncate"
                  >
                    <span className="truncate">{selectedServiceLabel}</span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[300px] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Search service (e.g. payout, qr, pg)..." />
                    <CommandList>
                      <CommandEmpty>No service found.</CommandEmpty>
                      <CommandGroup heading="Master Services">
                        {availableServices.map((svc) => (
                          <CommandItem
                            key={svc.key}
                            value={svc.label}
                            onSelect={() => {
                              setSelectedService(svc.key);
                              setComboboxOpen(false);
                            }}
                            className="flex items-center justify-between cursor-pointer"
                          >
                            <span className="truncate">{svc.label}</span>
                            {selectedService === svc.key && (
                              <Check className="ml-auto h-4 w-4 text-primary shrink-0" />
                            )}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            {/* File Upload Box */}
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Upstream CSV / Report File</label>
              <div className="flex gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".csv,.txt,.tsv"
                  className="hidden"
                  onChange={handleFileUpload}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 justify-start text-muted-foreground truncate font-normal"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <UploadCloud className="w-4 h-4 mr-2 text-primary shrink-0" />
                  <span className="truncate">{fileName || "Click to browse CSV / TSV file..."}</span>
                </Button>
                {parsedRows.length > 0 && (
                  <Button
                    onClick={runReconciliation}
                    disabled={isProcessing}
                    className="shrink-0 bg-primary hover:bg-primary/90 text-white font-medium"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Matching...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-4 h-4 mr-2" /> Start Reconciliation
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </div>

          {parsedRows.length > 0 && !reconcileResult && (
            <div className="p-3 bg-muted/40 rounded-lg border border-border/40 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                Loaded <strong>{parsedRows.length}</strong> transactions from statement. Ready for instant cross-check.
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setParsedRows([]);
                  setFileName("");
                }}
              >
                Clear File
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary KPI Cards */}
      {reconcileResult && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="border-border/60 bg-emerald-500/5">
            <CardContent className="pt-4 pb-3 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Matched (100% OK)</p>
                <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                  {reconcileResult.summary.matchedCount}
                </h3>
              </div>
              <CheckCircle2 className="w-8 h-8 text-emerald-500/60" />
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-amber-500/5">
            <CardContent className="pt-4 pb-3 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Amount Mismatches</p>
                <h3 className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                  {reconcileResult.summary.mismatchCount}
                </h3>
              </div>
              <AlertTriangle className="w-8 h-8 text-amber-500/60" />
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-rose-500/5">
            <CardContent className="pt-4 pb-3 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Missing in Portal</p>
                <h3 className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                  {reconcileResult.summary.missingInPortalCount}
                </h3>
              </div>
              <XCircle className="w-8 h-8 text-rose-500/60" />
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-blue-500/5">
            <CardContent className="pt-4 pb-3 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Missing in Upstream</p>
                <h3 className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                  {reconcileResult.summary.missingInUpstreamCount}
                </h3>
              </div>
              <HelpCircle className="w-8 h-8 text-blue-500/60" />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tabs and Details Table */}
      {reconcileResult && (
        <Card className="border border-border/60 shadow-sm">
          <CardHeader className="pb-3 border-b border-border/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full sm:w-auto">
                <TabsList className="grid grid-cols-4 sm:flex gap-1">
                  <TabsTrigger value="mismatched" className="text-xs">
                    Mismatches ({reconcileResult.summary.mismatchCount})
                  </TabsTrigger>
                  <TabsTrigger value="missingPortal" className="text-xs">
                    Missing in Portal ({reconcileResult.summary.missingInPortalCount})
                  </TabsTrigger>
                  <TabsTrigger value="missingUpstream" className="text-xs">
                    Missing in Upstream ({reconcileResult.summary.missingInUpstreamCount})
                  </TabsTrigger>
                  <TabsTrigger value="matched" className="text-xs">
                    Matched ({reconcileResult.summary.matchedCount})
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              {/* Export Buttons */}
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleExportTab(activeTab, "excel")}
                  className="text-xs"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
                  Export Excel (.xls)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleExportTab(activeTab, "csv")}
                  className="text-xs"
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" />
                  CSV
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {/* TAB 1: AMOUNT MISMATCHES */}
            {activeTab === "mismatched" && (
              <TableScrollContainer>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead>Reference / RRN</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead>Portal Status</TableHead>
                      <TableHead>Upstream Status</TableHead>
                      <TableHead className="text-right">Portal Amount</TableHead>
                      <TableHead className="text-right">Upstream Amount</TableHead>
                      <TableHead className="text-right text-rose-600">Difference</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reconcileResult.amountMismatched.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground text-xs">
                          🎉 Zero amount mismatches! All matched transaction amounts correspond perfectly.
                        </TableCell>
                      </TableRow>
                    ) : (
                      reconcileResult.amountMismatched.map((item: any, idx: number) => (
                        <TableRow key={idx}>
                          <TableCell className="font-mono text-xs">
                            <div className="font-semibold">{item.rrn || item.portalRef}</div>
                            <div className="text-[10px] text-muted-foreground">{item.identifier}</div>
                          </TableCell>
                          <TableCell className="text-xs">{item.user}</TableCell>
                          <TableCell className="text-xs uppercase">{item.service}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px]">
                              {item.portalStatus}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px] bg-muted">
                              {item.upstreamStatus}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-semibold text-xs">
                            ₹{Number(item.portalAmount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-xs">
                            ₹{Number(item.upstreamAmount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="text-right font-bold text-xs text-rose-600">
                            ₹{Number(item.amountDiff).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableScrollContainer>
            )}

            {/* TAB 2: MISSING IN PORTAL */}
            {activeTab === "missingPortal" && (
              <TableScrollContainer>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead>Upstream Identifier / RRN</TableHead>
                      <TableHead>Upstream Status</TableHead>
                      <TableHead className="text-right">Upstream Amount</TableHead>
                      <TableHead>Remarks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reconcileResult.missingInPortal.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-8 text-muted-foreground text-xs">
                          No missing records. Every transaction in upstream statement exists in portal database.
                        </TableCell>
                      </TableRow>
                    ) : (
                      reconcileResult.missingInPortal.map((item: any, idx: number) => (
                        <TableRow key={idx}>
                          <TableCell className="font-mono text-xs font-semibold">
                            {item.identifier || item.upstreamRef}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px]">
                              {item.upstreamStatus}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-semibold text-xs text-rose-600">
                            ₹{Number(item.upstreamAmount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">{item.reason}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableScrollContainer>
            )}

            {/* TAB 3: MISSING IN UPSTREAM */}
            {activeTab === "missingUpstream" && (
              <TableScrollContainer>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead>Portal Ref / RRN</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead>Portal Status</TableHead>
                      <TableHead className="text-right">Portal Amount</TableHead>
                      <TableHead>Created At</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reconcileResult.missingInUpstream.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-xs">
                          All portal records were found in the upstream statement.
                        </TableCell>
                      </TableRow>
                    ) : (
                      reconcileResult.missingInUpstream.map((item: any, idx: number) => (
                        <TableRow key={idx}>
                          <TableCell className="font-mono text-xs font-semibold">
                            {item.portalRef || item.rrn || item.identifier}
                          </TableCell>
                          <TableCell className="text-xs">{item.user}</TableCell>
                          <TableCell className="text-xs uppercase">{item.service}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px]">
                              {item.portalStatus}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-semibold text-xs">
                            ₹{Number(item.portalAmount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(item.createdAt).toLocaleString("en-IN")}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableScrollContainer>
            )}

            {/* TAB 4: MATCHED */}
            {activeTab === "matched" && (
              <TableScrollContainer>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead>Reference / RRN</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Reconciled Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reconcileResult.matched.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground text-xs">
                          No matching records found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      reconcileResult.matched.slice(0, 100).map((item: any, idx: number) => (
                        <TableRow key={idx}>
                          <TableCell className="font-mono text-xs">
                            <div className="font-medium">{item.rrn || item.portalRef}</div>
                            <div className="text-[10px] text-muted-foreground">{item.identifier}</div>
                          </TableCell>
                          <TableCell className="text-xs">{item.user}</TableCell>
                          <TableCell className="text-xs uppercase">{item.service}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-300">
                              {item.portalStatus}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-semibold text-xs text-emerald-600">
                            ₹{Number(item.portalAmount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableScrollContainer>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
