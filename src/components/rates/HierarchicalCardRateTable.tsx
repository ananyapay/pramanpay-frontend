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
import { Lock, RefreshCw, Edit3, ArrowRight, TrendingUp, CheckCircle2, ShieldCheck, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { TableScrollContainer } from "@/components/ui/table-scroll-container";

export interface HierarchicalCardRateItem {
  id: string;
  ruleId: string;
  method: string;
  network: string;
  cardType: string;
  classification: string;
  status: "Active" | "Inactive";
  currentRole: string;
  baseCharge?: number;
  myCharge: number;
  myChargeT0?: number;
  myChargeT1?: number | null;
  downlineRole: string | null;
  downlineRate: number | null;
  rateT0?: number | null;
  rateT1?: number | null;
  downlineRateT0?: number | null;
  downlineRateT1?: number | null;
  marginPercent: number;
  marginT0?: number;
  marginT1?: number;
}

interface HierarchicalCardRateTableProps {
  roleLabel: string;
  roleKey: string;
  downlineRoleLabel?: string;
  rates: HierarchicalCardRateItem[];
  loading?: boolean;
  onRefresh?: () => void;
  onSaveRate?: (ruleId: string, newRateT0: number, newRateT1?: number | null) => Promise<void>;
  readOnly?: boolean;
  headerDescription?: string;
}

export function HierarchicalCardRateTable({
  roleLabel,
  roleKey,
  downlineRoleLabel,
  rates,
  loading = false,
  onRefresh,
  onSaveRate,
  readOnly = false,
  headerDescription,
}: HierarchicalCardRateTableProps) {
  const { toast } = useToast();
  const [editingRule, setEditingRule] = useState<HierarchicalCardRateItem | null>(null);
  const [inputRateT0, setInputRateT0] = useState<string>("");
  const [inputRateT1, setInputRateT1] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const canEdit = !readOnly && typeof onSaveRate === "function";

  const handleOpenEdit = (rule: HierarchicalCardRateItem) => {
    setEditingRule(rule);
    const initialT0 = rule.rateT0 != null ? String(rule.rateT0) : (rule.downlineRate != null ? String(rule.downlineRate) : String(rule.myCharge));
    const initialT1 = rule.rateT1 != null ? String(rule.rateT1) : (rule.myChargeT1 != null ? String(rule.myChargeT1) : "");
    setInputRateT0(initialT0);
    setInputRateT1(initialT1);
    setSaveError(null);
  };

  const handleCloseEdit = () => {
    setEditingRule(null);
    setInputRateT0("");
    setInputRateT1("");
    setSaving(false);
    setSaveError(null);
  };

  const floorT0 = editingRule ? (editingRule.myChargeT0 ?? editingRule.myCharge) : 0;
  const floorT1 = editingRule?.myChargeT1 ?? null;

  const currentEnteredNumT0 = parseFloat(inputRateT0);
  const isValidNumberT0 = !isNaN(currentEnteredNumT0) && currentEnteredNumT0 >= 0;
  const isFloorViolatedT0 = editingRule ? isValidNumberT0 && currentEnteredNumT0 < floorT0 : false;

  const currentEnteredNumT1 = inputRateT1.trim() !== "" ? parseFloat(inputRateT1) : null;
  const isValidNumberT1 = currentEnteredNumT1 === null || (!isNaN(currentEnteredNumT1) && currentEnteredNumT1 >= 0);
  const isFloorViolatedT1 = editingRule && currentEnteredNumT1 !== null && floorT1 != null ? currentEnteredNumT1 < floorT1 : false;

  const liveMarginT0 = editingRule && isValidNumberT0 ? Math.max(0, currentEnteredNumT0 - floorT0) : 0;
  const liveMarginT1 = editingRule && currentEnteredNumT1 !== null && floorT1 != null ? Math.max(0, currentEnteredNumT1 - floorT1) : null;

  const handleSave = async () => {
    if (!editingRule) return;
    setSaveError(null);

    if (!isValidNumberT0) {
      const msg = "Please enter a valid non-negative number for Rate T0 (%).";
      setSaveError(msg);
      toast({ title: "Invalid Rate T0", description: msg, variant: "destructive" });
      return;
    }

    if (isFloorViolatedT0) {
      const msg = `Rate T0 (${currentEnteredNumT0}%) cannot be less than base/parent charge (${floorT0}%).`;
      setSaveError(msg);
      toast({ title: "Floor Rate Violation (T0)", description: msg, variant: "destructive" });
      return;
    }

    if (isFloorViolatedT1) {
      const msg = `Rate T1 (${currentEnteredNumT1}%) cannot be less than base/parent charge (${floorT1}%).`;
      setSaveError(msg);
      toast({ title: "Floor Rate Violation (T1)", description: msg, variant: "destructive" });
      return;
    }

    try {
      setSaving(true);
      if (onSaveRate) {
        await onSaveRate(editingRule.ruleId, currentEnteredNumT0, currentEnteredNumT1);
      }
      toast({
        title: "Rates Updated! 🚀",
        description: `${roleLabel} rates for ${editingRule.network} ${editingRule.classification} updated: T0=${currentEnteredNumT0}%${currentEnteredNumT1 != null ? `, T1=${currentEnteredNumT1}%` : ""}.`,
      });
      handleCloseEdit();
    } catch (err: any) {
      const msg = err.message || "An unexpected error occurred.";
      setSaveError(msg);
      toast({
        title: "Failed to Update",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 sm:p-5 border-b border-border/50 bg-background/50">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              {roleLabel} Card Rates
            </h2>
            <Badge variant="outline" className="text-xs bg-primary/5 text-primary border-primary/20">
              {rates.length} Rule{rates.length !== 1 ? "s" : ""}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {headerDescription ||
              (canEdit
                ? `Platform-wide card rates (T0 & T1) for ${roleLabel}. Configured directly by Admin.`
                : `Your active card processing charges centrally configured by Admin.`)}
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
            Refresh Rates
          </Button>
        )}
      </div>

      {/* Main Table */}
      <TableScrollContainer>
        <table className="w-full text-sm min-w-[850px]">
          <thead className="bg-muted/30 border-b border-border/50">
            <tr>
              <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                METHOD
              </th>
              <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                NETWORK
              </th>
              <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                CARD TYPE
              </th>
              <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                CLASSIFICATION
              </th>
              <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                <span className="flex items-center gap-1">
                  <Lock className="w-3 h-3 text-muted-foreground" />
                  APPLICABLE CHARGE
                </span>
              </th>
              <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-primary/5">
                RATE T0 (%)
              </th>
              <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-primary/10">
                RATE T1 (%)
              </th>
              {canEdit ? (
                <>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                    MARGIN
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                    STATUS
                  </th>
                  <th className="text-right py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                    ACTIONS
                  </th>
                </>
              ) : (
                <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                  STATUS
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/30">
            {loading ? (
              <tr>
                <td colSpan={canEdit ? 10 : 8} className="text-center py-12 text-muted-foreground text-sm">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-primary" />
                  Loading card rates...
                </td>
              </tr>
            ) : rates.length === 0 ? (
              <tr>
                <td colSpan={canEdit ? 10 : 8} className="text-center py-12 text-muted-foreground text-sm">
                  <AlertCircle className="w-6 h-6 text-muted-foreground/60 mx-auto mb-2" />
                  No card rate rules configured yet.
                </td>
              </tr>
            ) : (
              rates.map((r) => {
                const networkLower = r.network.toLowerCase();
                const isBrand = ["visa", "master", "mastercard", "rupay", "amex", "diners"].includes(networkLower);
                const networkLabel = isBrand
                  ? r.network.toUpperCase()
                  : networkLower === "any" || networkLower === "any network"
                  ? "Any Network"
                  : r.network.replace(/\b\w/g, (c) => c.toUpperCase());
                const displayBaseT0 = r.myChargeT0 ?? r.myCharge;
                const displayBaseT1 = r.myChargeT1;
                const displayRateT0 = r.rateT0 ?? r.downlineRate ?? r.myCharge;
                const displayRateT1 = r.rateT1 ?? r.downlineRateT1 ?? null;

                return (
                  <tr key={r.id || r.ruleId} className="hover:bg-muted/40 transition-colors">
                    {/* Method */}
                    <td className="py-3.5 px-4 font-bold text-foreground">{r.method}</td>

                    {/* Network */}
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block whitespace-nowrap px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          isBrand
                            ? "bg-blue-500/10 text-blue-600 border-blue-500/20 font-semibold uppercase"
                            : "bg-muted text-muted-foreground border-border"
                        }`}
                      >
                        {networkLabel}
                      </span>
                    </td>

                    {/* Card Type */}
                    <td className="py-3.5 px-4 text-foreground font-medium text-xs">{r.cardType}</td>

                    {/* Classification */}
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          r.classification === "Consumer"
                            ? "bg-slate-500/10 text-slate-700 dark:text-slate-300"
                            : r.classification === "Business"
                            ? "bg-amber-500/10 text-amber-600 border border-amber-500/20"
                            : "bg-purple-500/10 text-purple-600 border border-purple-500/20"
                        }`}
                      >
                        {r.classification}
                      </span>
                    </td>

                    {/* Base / Parent Charge */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-xs text-foreground bg-muted/60 px-2 py-0.5 rounded border border-border/60">
                            {displayBaseT0.toFixed(2)}%
                          </span>
                          <span className="text-[10px] text-muted-foreground">T0</span>
                        </div>
                        {displayBaseT1 != null && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-muted-foreground font-medium bg-muted/40 px-2 py-0.5 rounded border border-border/40">
                              {displayBaseT1.toFixed(2)}%
                            </span>
                            <span className="text-[10px] text-muted-foreground">T1</span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Rate T0 (%) */}
                    <td className="py-3.5 px-4 bg-primary/5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-sm text-primary bg-primary/10 px-2.5 py-0.5 rounded-md border border-primary/20">
                          {Number(displayRateT0).toFixed(2)}%
                        </span>
                      </div>
                    </td>

                    {/* Rate T1 (%) */}
                    <td className="py-3.5 px-4 bg-primary/10">
                      <div className="flex items-center gap-1.5">
                        {displayRateT1 != null ? (
                          <span className="font-bold text-xs text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 px-2.5 py-0.5 rounded-md border border-indigo-500/20">
                            {Number(displayRateT1).toFixed(2)}%
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </div>
                    </td>

                    {canEdit ? (
                      <>
                        {/* Margin */}
                        <td className="py-3.5 px-4">
                          <Badge
                            variant="outline"
                            className={`text-xs gap-1 font-semibold ${
                              (r.marginT0 ?? r.marginPercent) > 0
                                ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                : "bg-muted text-muted-foreground border-border"
                            }`}
                          >
                            <TrendingUp className="w-3 h-3" />
                            +{(r.marginT0 ?? r.marginPercent).toFixed(2)}%
                          </Badge>
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4">
                          <Badge
                            className={`text-xs ${
                              r.status === "Active"
                                ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {r.status}
                          </Badge>
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenEdit(r)}
                            className="h-8 gap-1 text-xs rounded-lg border-primary/30 text-primary hover:bg-primary/10"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit Rates
                          </Button>
                        </td>
                      </>
                    ) : (
                      <td className="py-3.5 px-4">
                        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Active
                        </Badge>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </TableScrollContainer>

      {/* Edit Rate Modal */}
      <Dialog open={!!editingRule} onOpenChange={(open) => !open && handleCloseEdit()}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <ShieldCheck className="w-5 h-5 text-primary" />
              Set T0 &amp; T1 Rates for {roleLabel}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Configure independent T0 (Same-Day) and T1 (Next-Day) rates applicable to all {roleLabel} merchants.
            </DialogDescription>
          </DialogHeader>

          {editingRule && (
            <div className="space-y-4 py-2">
              {/* Rule Summary Card */}
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 text-xs space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Payment Method:</span>
                  <span className="font-semibold text-foreground">{editingRule.method}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Card Network:</span>
                  <span className="font-bold text-foreground uppercase">{editingRule.network}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Classification:</span>
                  <span className="font-medium text-foreground">{editingRule.classification}</span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-border/40">
                  <span className="text-muted-foreground font-medium flex items-center gap-1">
                    <Lock className="w-3 h-3 text-muted-foreground" />
                    Base / Parent Floor (T0):
                  </span>
                  <span className="font-extrabold text-foreground text-sm">
                    {floorT0.toFixed(2)}%
                  </span>
                </div>
                {floorT1 != null && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground font-medium flex items-center gap-1">
                      <Lock className="w-3 h-3 text-muted-foreground" />
                      Base / Parent Floor (T1):
                    </span>
                    <span className="font-semibold text-foreground text-xs">
                      {floorT1.toFixed(2)}%
                    </span>
                  </div>
                )}
              </div>

              {/* Rate T0 Input Field */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground flex items-center justify-between">
                  <span>Rate T0 (%) — Same-Day Settlement *</span>
                  <span className="text-[10px] text-muted-foreground font-normal">Min: {floorT0.toFixed(2)}%</span>
                </label>
                <div className="relative">
                  <Input
                    type="number"
                    step="0.01"
                    min={floorT0}
                    placeholder={`e.g. ${(floorT0 + 0.1).toFixed(2)}`}
                    value={inputRateT0}
                    onChange={(e) => {
                      setInputRateT0(e.target.value);
                      if (saveError) setSaveError(null);
                    }}
                    className={`h-10 rounded-xl text-sm font-semibold pr-8 ${
                      isFloorViolatedT0 ? "border-red-500 focus-visible:ring-red-500" : ""
                    }`}
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-xs">
                    %
                  </span>
                </div>

                {isFloorViolatedT0 && (
                  <p className="text-[11px] font-semibold text-red-600 flex items-center gap-1 mt-0.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    Cannot be less than base/parent charge ({floorT0.toFixed(2)}%).
                  </p>
                )}
              </div>

              {/* Rate T1 Input Field */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground flex items-center justify-between">
                  <span>Rate T1 (%) — Next-Day Settlement</span>
                  <span className="text-[10px] text-muted-foreground font-normal">
                    {floorT1 != null ? `Min: ${floorT1.toFixed(2)}%` : "Optional"}
                  </span>
                </label>
                <div className="relative">
                  <Input
                    type="number"
                    step="0.01"
                    min={floorT1 != null ? floorT1 : 0}
                    placeholder={floorT1 != null ? `e.g. ${(floorT1 + 0.05).toFixed(2)}` : "Optional (e.g. 1.05)"}
                    value={inputRateT1}
                    onChange={(e) => {
                      setInputRateT1(e.target.value);
                      if (saveError) setSaveError(null);
                    }}
                    className={`h-10 rounded-xl text-sm font-semibold pr-8 ${
                      isFloorViolatedT1 ? "border-red-500 focus-visible:ring-red-500" : ""
                    }`}
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-xs">
                    %
                  </span>
                </div>

                {isFloorViolatedT1 && (
                  <p className="text-[11px] font-semibold text-red-600 flex items-center gap-1 mt-0.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    Cannot be less than base/parent charge ({floorT1?.toFixed(2)}%).
                  </p>
                )}
              </div>

              {/* Margin Preview Banner */}
              <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-primary" />
                    <span className="text-xs font-bold text-foreground">Commission Margin T0</span>
                  </div>
                  <span className="text-sm font-extrabold text-primary">
                    +{liveMarginT0.toFixed(2)}%
                  </span>
                </div>
                {liveMarginT1 !== null && (
                  <div className="flex items-center justify-between pt-1 border-t border-border/40">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
                      <span className="text-xs font-semibold text-foreground">Commission Margin T1</span>
                    </div>
                    <span className="text-xs font-bold text-indigo-600">
                      +{liveMarginT1.toFixed(2)}%
                    </span>
                  </div>
                )}
              </div>

              {saveError && (
                <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-xs font-medium text-destructive flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{saveError}</span>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" size="sm" onClick={handleCloseEdit} className="rounded-xl h-9">
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={saving || isFloorViolatedT0 || isFloorViolatedT1 || !isValidNumberT0}
              className="rounded-xl h-9 gap-1 font-semibold"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              Save Downline Rates
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

