import { useState, useEffect, useCallback } from "react";
import { Smartphone, QrCode, Radio, RefreshCw, Eye, Download, CheckCircle2, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/services/api";
import { resolveQrImageSrc } from "@/services/files";

interface AssignedQr {
  id: string;
  qrId: string;
  label: string;
  vpa: string | null;
  companyName: string | null;
  imageUrl: string | null;
  assignedAt: string;
  isActive: boolean;
}

interface AssignedDevice {
  id: string;
  category: string;
  serialNumber: string;
  companyName: string | null;
  terminalId: string | null;
  merchantId: string | null;
  label: string | null;
  assignedAt: string | null;
  isActive: boolean;
}

export default function DashboardMyInventory() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [qrs, setQrs] = useState<AssignedQr[]>([]);
  const [posMachines, setPosMachines] = useState<AssignedDevice[]>([]);
  const [soundboxes, setSoundboxes] = useState<AssignedDevice[]>([]);
  const [viewQr, setViewQr] = useState<AssignedQr | null>(null);

  const fetchMyInventory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/inventory/my");
      if (res?.success) {
        setQrs(res.qrs || []);
        setPosMachines(res.posMachines || []);
        setSoundboxes(res.soundboxes || []);
      }
    } catch (err: any) {
      toast({
        title: "Failed to load inventory",
        description: err.message || "Could not fetch your assigned machines and QRs.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchMyInventory();
  }, [fetchMyInventory]);

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">My Assigned Inventory</h1>
          <p className="text-sm text-muted-foreground mt-1">
            View POS machines and UPI QR codes currently assigned to your account.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={fetchMyInventory} disabled={loading} className="gap-2 text-xs self-start">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="border-primary/25 bg-card shadow-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Assigned POS Machines</p>
              <p className="text-3xl font-bold text-primary mt-1.5">{posMachines.length}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Smartphone className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-emerald-500/25 bg-emerald-500/[0.03] shadow-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Assigned UPI QRs</p>
              <p className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-1.5">{qrs.length}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {soundboxes.length > 0 && (
          <Card className="border-border bg-card shadow-sm">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Assigned SoundBoxes</p>
                <p className="text-3xl font-bold text-foreground mt-1.5">{soundboxes.length}</p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Radio className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Assigned POS Machines */}
      <Card className="border-border shadow-sm">
        <CardHeader className="pb-3 border-b border-border/60">
          <CardTitle className="text-base font-heading flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-primary" /> Assigned POS Machines
          </CardTitle>
          <CardDescription className="text-xs">
            Active POS terminals mapped to your retailer account (Serial Number, TID, MID &amp; Company).
          </CardDescription>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                <th className="py-3.5 px-4">SERIAL NUMBER</th>
                <th className="py-3.5 px-4">COMPANY</th>
                <th className="py-3.5 px-4">TID (TERMINAL ID)</th>
                <th className="py-3.5 px-4">MID (MERCHANT ID)</th>
                <th className="py-3.5 px-4">ASSIGNED DATE</th>
                <th className="py-3.5 px-4">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-muted-foreground">
                    Loading assigned POS machines...
                  </td>
                </tr>
              ) : posMachines.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-muted-foreground">
                    No POS machines are assigned to your account yet.
                  </td>
                </tr>
              ) : (
                posMachines.map((m) => (
                  <tr key={m.id} className="hover:bg-muted/20">
                    <td className="py-3.5 px-4 font-mono font-bold text-foreground">{m.serialNumber}</td>
                    <td className="py-3.5 px-4">
                      {m.companyName ? (
                        <Badge variant="outline" className="text-[11px] gap-1">
                          <Building2 className="w-3 h-3 text-primary" />
                          {m.companyName}
                        </Badge>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-foreground">{m.terminalId || "—"}</td>
                    <td className="py-3.5 px-4 font-mono text-foreground">{m.merchantId || "—"}</td>
                    <td className="py-3.5 px-4 text-muted-foreground">
                      {m.assignedAt ? new Date(m.assignedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/30 text-[10px] gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Active
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Assigned UPI QRs */}
      <Card className="border-border shadow-sm">
        <CardHeader className="pb-3 border-b border-border/60">
          <CardTitle className="text-base font-heading flex items-center gap-2">
            <QrCode className="w-4 h-4 text-primary" /> Assigned UPI QR Codes
          </CardTitle>
          <CardDescription className="text-xs">
            UPI QR codes assigned to your store for customer collections.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-5">
          {loading ? (
            <p className="text-xs text-center text-muted-foreground py-8">Loading assigned QRs...</p>
          ) : qrs.length === 0 ? (
            <p className="text-xs text-center text-muted-foreground py-8">
              No UPI QR codes are assigned to your account yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {qrs.map((qr) => {
                const imgSrc = resolveQrImageSrc(qr.imageUrl, qr.qrId);
                return (
                  <div
                    key={qr.id}
                    className="rounded-xl border border-border bg-card p-4 flex flex-col justify-between gap-3 hover:border-primary/40 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        onClick={() => setViewQr(qr)}
                        className="w-16 h-16 rounded-xl bg-white border border-border p-1.5 shrink-0 cursor-pointer flex items-center justify-center"
                      >
                        <img
                          src={imgSrc}
                          alt={qr.label}
                          className="w-full h-full object-contain"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (img.dataset.fallbackApplied) return;
                            img.dataset.fallbackApplied = "1";
                            img.onerror = null;
                            img.src = "/api/qr/image/DEFAULT_PRAMANPAY_QR";
                          }}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-mono font-bold text-xs text-foreground truncate">{qr.qrId}</p>
                        <p className="text-xs font-semibold text-foreground mt-0.5 truncate">{qr.label}</p>
                        {qr.vpa && <p className="text-[11px] font-mono text-muted-foreground truncate">{qr.vpa}</p>}
                        {qr.companyName && (
                          <Badge variant="outline" className="text-[10px] mt-1.5">
                            {qr.companyName}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-border/60 gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => setViewQr(qr)} className="h-7 text-xs gap-1 flex-1">
                        <Eye className="w-3.5 h-3.5" /> View QR
                      </Button>
                      <a
                        href={imgSrc}
                        download={`QR_${qr.qrId}.png`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1"
                      >
                        <Button type="button" size="sm" variant="default" className="h-7 text-xs gap-1 w-full">
                          <Download className="w-3.5 h-3.5" /> Download
                        </Button>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Full QR Modal */}
      <Dialog open={Boolean(viewQr)} onOpenChange={() => setViewQr(null)}>
        <DialogContent className="max-w-sm p-6 text-center">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">{viewQr?.label || "Assigned UPI QR"}</DialogTitle>
            <DialogDescription className="font-mono text-xs">
              ID: {viewQr?.qrId}
            </DialogDescription>
          </DialogHeader>
          {viewQr && (
            <div className="flex flex-col items-center space-y-4 my-3">
              <div className="p-4 bg-white rounded-2xl shadow-md border border-slate-200">
                <img
                  src={resolveQrImageSrc(viewQr.imageUrl, viewQr.qrId)}
                  alt="UPI QR"
                  className="w-56 h-56 object-contain"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fallbackApplied) return;
                    img.dataset.fallbackApplied = "1";
                    img.onerror = null;
                    img.src = "/api/qr/image/DEFAULT_PRAMANPAY_QR";
                  }}
                />
              </div>
              {viewQr.vpa && (
                <p className="font-mono text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">
                  {viewQr.vpa}
                </p>
              )}
              <a
                href={resolveQrImageSrc(viewQr.imageUrl, viewQr.qrId)}
                download={`QR_${viewQr.qrId}.png`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button size="sm" variant="outline" className="gap-2 text-xs">
                  <Download className="w-4 h-4" />
                  Download QR Image
                </Button>
              </a>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
