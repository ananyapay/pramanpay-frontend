import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Lock, RefreshCw, Edit3, TrendingUp, CheckCircle2, ShieldCheck, AlertCircle, IndianRupee } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { TableScrollContainer } from "@/components/ui/table-scroll-container";

export interface HierarchicalSlabRateItem {
  id: string;
  slabId: string;
  minAmount: number;
  maxAmount: number;
  rateType: "FLAT_FEE" | "PERCENT";
  sortOrder: number;
  status: "Active" | "Inactive";
  currentRole: string;
  myCharge: number;
  myChargeT1?: number | null;
  rateT1?: number | null;
  downlineRole: string | null;
  downlineRate: number | null;
  downlineRateT1?: number | null;
  margin: number;
}

interface HierarchicalSlabRateTableProps {
  serviceLabel: string; // e.g. "Payout Transfer"
  roleLabel: string;    // e.g. "Super Distributor"
  roleKey: string;      // e.g. "super_distributor"
  downlineRoleLabel?: string; // e.g. "Master Distributor"
  slabs: HierarchicalSlabRateItem[];
  loading?: boolean;
  onRefresh?: () => void;
  onSaveSlab?: (slabId: string, newDownlineRate: number) => Promise<void>;
  readOnly?: boolean;
  headerDescription?: string;
}

export function HierarchicalSlabRateTable({
  serviceLabel = "Payout",
  roleLabel,
  roleKey,
  downlineRoleLabel,
  slabs,
  loading = false,
  onRefresh,
  onSaveSlab,
  readOnly = false,
  headerDescription,
}: HierarchicalSlabRateTableProps) {
  const { toast } = useToast();
  const [editingSlab, setEditingSlab] = useState<HierarchicalSlabRateItem | null>(null);
  const [inputRate, setInputRate] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const canEdit = !readOnly && typeof onSaveSlab === "function";

  const handleOpenEdit = (slab: HierarchicalSlabRateItem) => {
    setEditingSlab(slab);
    const initialVal = slab.downlineRate != null ? String(slab.downlineRate) : String(slab.myCharge);
    setInputRate(initialVal);
  };

  const handleCloseEdit = () => {
    setEditingSlab(null);
    setInputRate("");
    setSaving(false);
  };

  const handleSave = async () => {
    if (!editingSlab) return;
    const num = parseFloat(inputRate);
    if (isNaN(num) || num < 0) {
      toast({
        title: "Invalid Fee",
        description: "Please enter a valid positive number.",
        variant: "destructive",
      });
      return;
    }

    if (num < editingSlab.myCharge) {
      toast({
        title: "Floor Rate Violation",
        description: `Fee (${editingSlab.rateType === "PERCENT" ? num + "%" : "₹" + num}) cannot be less than base/parent fee (${editingSlab.rateType === "PERCENT" ? editingSlab.myCharge + "%" : "₹" + editingSlab.myCharge}).`,
        variant: "destructive",
      });
      return;
    }

    try {
      setSaving(true);
      if (onSaveSlab) {
        await onSaveSlab(editingSlab.slabId, num);
      }
      toast({
        title: "Slab Updated! 🚀",
        description: `${roleLabel} fee for slab ₹${editingSlab.minAmount.toLocaleString()} – ₹${editingSlab.maxAmount.toLocaleString()} set to ${editingSlab.rateType === "PERCENT" ? num + "%" : "₹" + num}.`,
      });
      handleCloseEdit();
    } catch (err: any) {
      toast({
        title: "Failed to Update",
        description: err.message || "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const currentEnteredNum = parseFloat(inputRate);
  const isValidNumber = !isNaN(currentEnteredNum) && currentEnteredNum >= 0;
  const isFloorViolated = editingSlab ? isValidNumber && currentEnteredNum < editingSlab.myCharge : false;
  const liveMargin = editingSlab && isValidNumber ? Math.max(0, currentEnteredNum - editingSlab.myCharge) : 0;

  return (
    <div className="space-y-4">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 sm:p-5 border-b border-border/50 bg-background/50">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              {roleLabel} {serviceLabel} Slabs
            </h2>
            <Badge variant="outline" className="text-xs bg-teal-500/10 text-teal-600 border-teal-500/20">
              {slabs.length} Slab{slabs.length !== 1 ? "s" : ""}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {headerDescription ||
              (canEdit
                ? `Platform-wide ${serviceLabel} fee slabs for ${roleLabel}. Configured directly by Admin.`
                : `Your active ${serviceLabel} transfer charges centrally configured by Admin.`)}
          </p>
        </div>

        {onRefresh && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={loading}
            className="h-9 gap-1.5 text-xs rounded-lg self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh Slabs
          </Button>
        )}
      </div>

      {/* Main Table */}
      <TableScrollContainer>
        <table className="w-full text-sm min-w-[750px]">
          <thead className="bg-muted/30 border-b border-border/50">
            <tr>
              <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                AMOUNT SLAB RANGE
              </th>
              <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                CHARGE TYPE
              </th>
              {canEdit ? (
                <>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                    <span className="flex items-center gap-1">
                      <Lock className="w-3 h-3 text-muted-foreground" />
                      APPLICABLE FEE
                    </span>
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                    {roleLabel?.toUpperCase()} FEE (T0)
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-primary/5">
                    T1 RATE
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                    MARGIN EARNED
                  </th>
                  <th className="text-right py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                    ACTIONS
                  </th>
                </>
              ) : (
                <>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                    <span className="flex items-center gap-1">
                      <Lock className="w-3 h-3 text-muted-foreground" />
                      APPLICABLE FEE (T0)
                    </span>
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-primary/5">
                    T1 RATE
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                    STATUS
                  </th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/30">
            {loading ? (
              <tr>
                <td colSpan={canEdit ? 6 : 4} className="text-center py-12 text-muted-foreground text-sm">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-primary" />
                  Loading {serviceLabel} slabs...
                </td>
              </tr>
            ) : slabs.length === 0 ? (
              <tr>
                <td colSpan={canEdit ? 6 : 4} className="text-center py-12 text-muted-foreground text-sm">
                  <AlertCircle className="w-6 h-6 text-muted-foreground/60 mx-auto mb-2" />
                  No slabs configured for this role yet.
                </td>
              </tr>
            ) : (
              slabs.map((s) => {
                const isFlat = s.rateType === "FLAT_FEE";
                const unitPrefix = isFlat ? "₹" : "";
                const unitSuffix = isFlat ? "" : "%";

                return (
                  <tr key={s.id || s.slabId} className="hover:bg-muted/40 transition-colors">
                    {/* Amount Range */}
                    <td className="py-3.5 px-4 font-mono font-bold text-foreground">
                      ₹{s.minAmount.toLocaleString()} – ₹{s.maxAmount.toLocaleString()}
                    </td>

                    {/* Rate Type */}
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground border border-border">
                        {isFlat ? "Flat Fee" : "Percentage"}
                      </span>
                    </td>

                    {canEdit ? (
                      <>
                        {/* Parent Charge */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-sm text-foreground bg-muted/60 px-2 py-0.5 rounded border border-border/60">
                              {unitPrefix}{s.myCharge.toFixed(2)}{unitSuffix}
                            </span>
                            <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                              <Lock className="w-2.5 h-2.5" /> Base
                            </span>
                          </div>
                        </td>

                        {/* Role Fee */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-sm text-primary bg-primary/10 px-2.5 py-0.5 rounded-md border border-primary/20">
                              {unitPrefix}
                              {s.downlineRate != null ? Number(s.downlineRate).toFixed(2) : s.myCharge.toFixed(2)}
                              {unitSuffix}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              ({roleLabel})
                            </span>
                          </div>
                        </td>

                        {/* Rate T1 */}
                        <td className="py-3.5 px-4 bg-primary/[0.02]">
                          <span className="font-mono font-bold text-xs text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800">
                            {s.rateT1 != null && s.rateT1 > 0
                              ? `${unitPrefix}${Number(s.rateT1).toFixed(2)}${unitSuffix}`
                              : s.myChargeT1 != null && s.myChargeT1 > 0
                              ? `${unitPrefix}${Number(s.myChargeT1).toFixed(2)}${unitSuffix}`
                              : "—"}
                          </span>
                        </td>

                        {/* Margin */}
                        <td className="py-3.5 px-4">
                          <Badge
                            variant="outline"
                            className={`text-xs gap-1 font-semibold ${
                              s.margin > 0
                                ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                : "bg-muted text-muted-foreground border-border"
                            }`}
                          >
                            <TrendingUp className="w-3 h-3" />
                            +{unitPrefix}{s.margin.toFixed(2)}{unitSuffix}
                          </Badge>
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenEdit(s)}
                            className="h-8 gap-1 text-xs rounded-lg border-primary/30 text-primary hover:bg-primary/10"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit Fee
                          </Button>
                        </td>
                      </>
                    ) : (
                      <>
                        {/* Read-Only Applicable Fee */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-sm text-foreground bg-primary/10 text-primary px-2.5 py-0.5 rounded border border-primary/20">
                              {unitPrefix}
                              {(s.downlineRate != null ? Number(s.downlineRate) : s.myCharge).toFixed(2)}
                              {unitSuffix}
                            </span>
                            <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                              <Lock className="w-2.5 h-2.5" /> Fixed by Admin
                            </span>
                          </div>
                        </td>
                        {/* Rate T1 */}
                        <td className="py-3.5 px-4 bg-primary/[0.02]">
                          <span className="font-mono font-bold text-xs text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800">
                            {s.rateT1 != null && s.rateT1 > 0
                              ? `${unitPrefix}${Number(s.rateT1).toFixed(2)}${unitSuffix}`
                              : s.myChargeT1 != null && s.myChargeT1 > 0
                              ? `${unitPrefix}${Number(s.myChargeT1).toFixed(2)}${unitSuffix}`
                              : "—"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Active
                          </Badge>
                        </td>
                      </>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </TableScrollContainer>

      {/* Edit Slab Fee Modal */}
      <Dialog open={!!editingSlab} onOpenChange={(open) => !open && handleCloseEdit()}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <ShieldCheck className="w-5 h-5 text-primary" />
              Set Fee for {roleLabel}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Configure the {serviceLabel} transfer fee charged to all {roleLabel} merchants for this slab range.
            </DialogDescription>
          </DialogHeader>

          {editingSlab && (
            <div className="space-y-4 py-2">
              {/* Slab Summary Card */}
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 text-xs space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Amount Range:</span>
                  <span className="font-bold text-foreground">
                    ₹{editingSlab.minAmount.toLocaleString()} – ₹{editingSlab.maxAmount.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Charge Type:</span>
                  <span className="font-medium text-foreground">
                    {editingSlab.rateType === "FLAT_FEE" ? "Flat Fee (₹)" : "Percentage (%)"}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-border/40">
                  <span className="text-muted-foreground font-medium flex items-center gap-1">
                    <Lock className="w-3 h-3 text-muted-foreground" />
                    Base / Parent Fee:
                  </span>
                  <span className="font-extrabold text-foreground text-sm">
                    {editingSlab.rateType === "FLAT_FEE" ? `₹${editingSlab.myCharge.toFixed(2)}` : `${editingSlab.myCharge.toFixed(2)}%`}
                  </span>
                </div>
              </div>

              {/* Rate Input Field */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-foreground">
                  Fee for {roleLabel} ({editingSlab.rateType === "FLAT_FEE" ? "₹" : "%"})
                </label>
                <div className="relative">
                  <Input
                    type="number"
                    step="0.01"
                    min={editingSlab.myCharge}
                    placeholder={`e.g. ${(editingSlab.myCharge + 1.0).toFixed(2)}`}
                    value={inputRate}
                    onChange={(e) => setInputRate(e.target.value)}
                    className={`h-11 rounded-xl text-sm font-semibold pr-8 ${
                      isFloorViolated ? "border-red-500 focus-visible:ring-red-500" : ""
                    }`}
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-xs">
                    {editingSlab.rateType === "FLAT_FEE" ? "₹" : "%"}
                  </span>
                </div>

                {/* Validation Info */}
                {isFloorViolated ? (
                  <p className="text-[11px] font-semibold text-red-600 flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    Cannot be less than your inherited fee ({editingSlab.rateType === "FLAT_FEE" ? `₹${editingSlab.myCharge.toFixed(2)}` : `${editingSlab.myCharge.toFixed(2)}%`}).
                  </p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    Minimum allowed: <strong className="text-foreground">{editingSlab.rateType === "FLAT_FEE" ? `₹${editingSlab.myCharge.toFixed(2)}` : `${editingSlab.myCharge.toFixed(2)}%`}</strong>.
                  </p>
                )}
              </div>

              {/* Margin Preview Banner */}
              <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-primary" />
                  <div>
                    <div className="text-xs font-bold text-foreground">Your Surcharge Margin</div>
                    <div className="text-[10px] text-muted-foreground">
                      (Downline Fee - My Charge)
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-base font-extrabold text-primary">
                    +{editingSlab.rateType === "FLAT_FEE" ? `₹${liveMargin.toFixed(2)}` : `${liveMargin.toFixed(2)}%`}
                  </span>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" size="sm" onClick={handleCloseEdit} className="rounded-xl h-9">
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={saving || isFloorViolated || !isValidNumber}
              className="rounded-xl h-9 gap-1 font-semibold"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              Save Downline Fee
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

