import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { apiFetch, getMyCommissionPlan } from "@/services/api";
import { Loader2, BarChart3, CheckCircle2, Save, X, Plus, Pencil, Trash2, Lock, ShieldCheck, TrendingUp, AlertCircle, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import usePageTitle from "@/hooks/usePageTitle";
import { HierarchicalCardRateTable, HierarchicalCardRateItem } from "@/components/rates/HierarchicalCardRateTable";
import { HierarchicalSlabRateTable, HierarchicalSlabRateItem } from "@/components/rates/HierarchicalSlabRateTable";
import { SearchableCombobox, type ComboboxOption, type ComboboxSuggestion } from "@/components/ui/searchable-combobox";

interface UserOverride {
  id: string;
  target_user_id: string;
  service_key: string;
  service_label: string;
  commission_type: string;
  commission_value: number;
  min_amount: number | null;
  max_amount: number | null;
  charge_type: string;
  charge_value: number;
  target_name?: string;
  role?: string;
}

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  super_distributor: "Super Distributor",
  master_distributor: "Master Distributor",
  distributor: "Distributor",
  retailer: "Retailer",
};

const DOWNLINE_ROLE_MAP: Record<string, string> = {
  super_distributor: "Master Distributor",
  master_distributor: "Distributor",
  distributor: "Retailer",
  retailer: "Merchant",
};

export default function DashboardCommissionPlan() {
  usePageTitle("PramanPay | My Charges & Commissions");
  const { user, role } = useAuth();
  const { toast } = useToast();

  const normalizedRole = (role || "retailer").toLowerCase().replace(/[\s-]/g, "_");
  const isRetailer = normalizedRole === "retailer";
  const roleLabel = ROLE_LABELS[normalizedRole] || "Retailer";
  const downlineRoleLabel = DOWNLINE_ROLE_MAP[normalizedRole] || "Subordinate";

  const [services, setServices] = useState<any[]>([]);
  const [activeServiceTab, setActiveServiceTab] = useState<string>("pg");
  const [plan, setPlan] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Grouped active slabs for generic services
  const [groupedSlabs, setGroupedSlabs] = useState<Record<string, any[]>>({});

  // 1. Hierarchical PG Card Rates State
  const [pgRates, setPgRates] = useState<HierarchicalCardRateItem[]>([]);
  const [loadingPg, setLoadingPg] = useState(false);

  // 2. Hierarchical Payout Slabs State
  const [payoutSlabs, setPayoutSlabs] = useState<HierarchicalSlabRateItem[]>([]);
  const [loadingPayout, setLoadingPayout] = useState(false);

  // 3. Hierarchical UPI QR Slabs State
  const [qrSlabs, setQrSlabs] = useState<HierarchicalSlabRateItem[]>([]);
  const [loadingQr, setLoadingQr] = useState(false);

  // 4. Hierarchical BBPS & CC Bill Pay Slabs State
  const [bbpsSlabs, setBbpsSlabs] = useState<HierarchicalSlabRateItem[]>([]);
  const [loadingBbps, setLoadingBbps] = useState(false);
  const [ccBillSlabs, setCcBillSlabs] = useState<HierarchicalSlabRateItem[]>([]);
  const [loadingCcBill, setLoadingCcBill] = useState(false);

  const loadedRoleRef = useRef<string | null>(null);

  // Downline Override States
  const [overrides, setOverrides] = useState<UserOverride[]>([]);
  const [downlineUsers, setDownlineUsers] = useState<any[]>([]);

  const downlineUserOptions: ComboboxOption[] = useMemo(() => {
    return downlineUsers.map((u) => ({
      value: u.user_id,
      label: `${u.full_name} ${u.role ? `(${ROLE_LABELS[u.role] || u.role})` : ""}`,
      sublabel: `User ID: ${u.user_id.slice(0, 8)}...`,
      badge: (ROLE_LABELS[u.role] || u.role)?.toUpperCase(),
      searchTerms: [u.full_name, u.role, u.user_id],
    }));
  }, [downlineUsers]);

  const downlineUserSuggestions: ComboboxSuggestion[] = useMemo(() => {
    return downlineUsers.slice(0, 4).map((u) => ({
      value: u.user_id,
      label: u.full_name,
      shortName: (u.full_name || "U").split(" ")[0],
    }));
  }, [downlineUsers]);

  // Add override dialog
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [oTargetUser, setOTargetUser] = useState("");
  const [oServiceKey, setOServiceKey] = useState("");
  const [oCommType, setOCommType] = useState("flat");
  const [oCommValue, setOCommValue] = useState("");
  const [oMinAmt, setOMinAmt] = useState("");
  const [oMaxAmt, setOMaxAmt] = useState("");
  const [oChargeType, setOChargeType] = useState("flat");
  const [oChargeValue, setOChargeValue] = useState("");
  const [oSaving, setOSaving] = useState(false);

  // Edit override inline
  const [editingOverrideId, setEditingOverrideId] = useState<string | null>(null);
  const [eoCommType, setEoCommType] = useState("flat");
  const [eoCommValue, setEoCommValue] = useState("");
  const [eoMinAmt, setEoMinAmt] = useState("");
  const [eoMaxAmt, setEoMaxAmt] = useState("");
  const [eoChargeType, setEoChargeType] = useState("flat");
  const [eoChargeValue, setEoChargeValue] = useState("");

  // Fetch PG Hierarchy Rates
  const fetchPgRates = useCallback(async (forceLoading = false) => {
    if (forceLoading) setLoadingPg(true);
    try {
      const res = await apiFetch(`/client/pg/hierarchy-card-rates?targetRole=${normalizedRole}`);
      if (res && res.success && Array.isArray(res.data)) {
        setPgRates(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch PG hierarchy rates:", err);
    } finally {
      setLoadingPg(false);
    }
  }, [normalizedRole]);

  // Save PG Downline Rate
  const handleSavePgRate = async (ruleId: string, newDownlineRate: number) => {
    const payloadRates = pgRates.map((r) => ({
      ruleId: r.ruleId,
      downlineRate: r.ruleId === ruleId ? newDownlineRate : (r.downlineRate ?? r.myCharge),
    }));
    if (!payloadRates.some((p) => p.ruleId === ruleId)) {
      payloadRates.push({ ruleId, downlineRate: newDownlineRate });
    }
    const res = await apiFetch("/client/pg/hierarchy-card-rates", {
      method: "POST",
      body: JSON.stringify({ role: normalizedRole, rates: payloadRates }),
    });
    if (res && res.success) {
      await fetchPgRates(false);
    } else {
      throw new Error(res?.message || "Failed to save downline rate");
    }
  };

  // Fetch Payout Hierarchy Slabs
  const fetchPayoutSlabs = useCallback(async (forceLoading = false) => {
    if (forceLoading) setLoadingPayout(true);
    try {
      const res = await apiFetch(`/client/payout/hierarchy-ranges?targetRole=${normalizedRole}`);
      if (res && res.success && Array.isArray(res.data)) {
        setPayoutSlabs(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch payout hierarchy slabs:", err);
    } finally {
      setLoadingPayout(false);
    }
  }, [normalizedRole]);

  // Save Payout Downline Fee
  const handleSavePayoutSlab = async (slabId: string, newDownlineRate: number) => {
    const res = await apiFetch("/client/payout/hierarchy-ranges", {
      method: "POST",
      body: JSON.stringify({ role: normalizedRole, ranges: [{ slabId, downlineRate: newDownlineRate }] }),
    });
    if (res && res.success) {
      await fetchPayoutSlabs(false);
    } else {
      throw new Error(res?.message || "Failed to save downline payout fee");
    }
  };

  // Fetch UPI QR Hierarchy Slabs
  const fetchQrSlabs = useCallback(async (forceLoading = false) => {
    if (forceLoading) setLoadingQr(true);
    try {
      const res = await apiFetch(`/client/qr/hierarchy-ranges?targetRole=${normalizedRole}`);
      if (res && res.success && Array.isArray(res.data)) {
        setQrSlabs(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch QR hierarchy slabs:", err);
    } finally {
      setLoadingQr(false);
    }
  }, [normalizedRole]);

  // Save UPI QR Downline Fee
  const handleSaveQrSlab = async (slabId: string, newDownlineRate: number) => {
    const res = await apiFetch("/client/qr/hierarchy-ranges", {
      method: "POST",
      body: JSON.stringify({ role: normalizedRole, ranges: [{ slabId, downlineRate: newDownlineRate }] }),
    });
    if (res && res.success) {
      await fetchQrSlabs(false);
    } else {
      throw new Error(res?.message || "Failed to save downline QR fee");
    }
  };

  // Fetch & Save BBPS Hierarchy Slabs
  const fetchBbpsSlabs = useCallback(async (forceLoading = false) => {
    if (forceLoading) setLoadingBbps(true);
    try {
      const res = await apiFetch(`/client/bbps/hierarchy-ranges?targetRole=${normalizedRole}`);
      if (res && res.success && Array.isArray(res.data)) {
        setBbpsSlabs(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch BBPS hierarchy slabs:", err);
    } finally {
      setLoadingBbps(false);
    }
  }, [normalizedRole]);

  const handleSaveBbpsSlab = async (slabId: string, newDownlineRate: number) => {
    const res = await apiFetch("/client/bbps/hierarchy-ranges", {
      method: "POST",
      body: JSON.stringify({ role: normalizedRole, ranges: [{ slabId, downlineRate: newDownlineRate }] }),
    });
    if (res && res.success) {
      await fetchBbpsSlabs(false);
    } else {
      throw new Error(res?.message || "Failed to save downline BBPS fee");
    }
  };

  // Fetch & Save CC Bill Pay Hierarchy Slabs
  const fetchCcBillSlabs = useCallback(async (forceLoading = false) => {
    if (forceLoading) setLoadingCcBill(true);
    try {
      const res = await apiFetch(`/client/ccbill/hierarchy-ranges?targetRole=${normalizedRole}`);
      if (res && res.success && Array.isArray(res.data)) {
        setCcBillSlabs(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch CC Bill hierarchy slabs:", err);
    } finally {
      setLoadingCcBill(false);
    }
  }, [normalizedRole]);

  const handleSaveCcBillSlab = async (slabId: string, newDownlineRate: number) => {
    const res = await apiFetch("/client/ccbill/hierarchy-ranges", {
      method: "POST",
      body: JSON.stringify({ role: normalizedRole, ranges: [{ slabId, downlineRate: newDownlineRate }] }),
    });
    if (res && res.success) {
      await fetchCcBillSlabs(false);
    } else {
      throw new Error(res?.message || "Failed to save downline CC Bill fee");
    }
  };

  // Generic Plan Fetcher for Other Services
  const fetchMyPlan = useCallback(async (activeServices: any[]) => {
    try {
      const myPlan = await getMyCommissionPlan();
      setPlan(myPlan);
      if (myPlan && activeServices) {
        const map: Record<string, any[]> = {};
        for (const svc of activeServices) {
          const key = svc.serviceKey;
          const gSlabs = (myPlan.globalSlabs || []).filter((s: any) => s.serviceKey === key);
          const userOverrides = (myPlan.overrides || []).filter((o: any) => o.serviceKey === key);

          const finalSlabs = [];
          for (const g of gSlabs) {
            const matchingOverride = userOverrides.find((o: any) => o.minAmount === g.minAmount && o.maxAmount === g.maxAmount);
            if (matchingOverride) {
              finalSlabs.push({ ...g, commissionType: matchingOverride.commissionType, commissionValue: matchingOverride.commissionValue, isOverride: true });
            } else {
              finalSlabs.push(g);
            }
          }

          for (const o of userOverrides) {
            const matched = finalSlabs.find((f: any) => f.minAmount === o.minAmount && f.maxAmount === o.maxAmount);
            if (!matched) {
              finalSlabs.push({ ...o, isOverride: true });
            }
          }
          finalSlabs.sort((a, b) => Number(a.minAmount || 0) - Number(b.minAmount || 0));
          map[key] = finalSlabs;
        }
        setGroupedSlabs(map);
      }
    } catch (err) {
      console.error("Failed to load my plan:", err);
    }
  }, []);

  const fetchOverrides = useCallback(async () => {
    try {
      const data = await apiFetch("/commission/overrides");
      if (data) setOverrides(data);
    } catch (err) {
      console.error("Error fetching overrides:", err);
    }
  }, []);

  const fetchDownlineUsers = useCallback(async () => {
    if (!user || isRetailer) return;
    try {
      const data = await apiFetch("/users");
      if (data) {
        const dl = data
          .filter((u: any) => u.userId !== user.id)
          .map((u: any) => ({ user_id: u.userId, full_name: u.fullName, role: u.role }));
        setDownlineUsers(dl);
      }
    } catch (err) {
      console.error("Error fetching downline users:", err);
    }
  }, [user, isRetailer]);

  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      // Avoid repetitive re-loads and screen blinking
      if (loadedRoleRef.current === normalizedRole) return;
      loadedRoleRef.current = normalizedRole;

      setLoading(true);
      try {
        const activeServices = await apiFetch("/users/services");
        let fetchedServices = activeServices || [];

        // Ensure PG, Payout, UPI QR, BBPS, and CC Bill Pay are always present
        const defaultCoreServices = [
          { serviceKey: "pg", serviceLabel: "PG" },
          { serviceKey: "payout", serviceLabel: "Payout" },
          { serviceKey: "upi_qr", serviceLabel: "UPI QR" },
          { serviceKey: "bbps", serviceLabel: "BBPS" },
          { serviceKey: "cc_bill_pay", serviceLabel: "CC Bill Pay" },
        ];

        for (const core of defaultCoreServices) {
          if (!fetchedServices.some((s: any) => s.serviceKey === core.serviceKey)) {
            fetchedServices = [core, ...fetchedServices];
          }
        }

        if (!isMounted) return;
        setServices(fetchedServices);

        // Only default to "pg" if no tab is currently chosen
        setActiveServiceTab((prev) => (prev ? prev : "pg"));

        await Promise.allSettled([
          fetchPgRates(true),
          fetchPayoutSlabs(true),
          fetchQrSlabs(true),
          fetchBbpsSlabs(true),
          fetchCcBillSlabs(true),
          fetchMyPlan(fetchedServices),
          !isRetailer ? fetchOverrides() : Promise.resolve(),
          !isRetailer ? fetchDownlineUsers() : Promise.resolve(),
        ]);
      } catch (err) {
        console.error("Failed to load initial data:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadData();

    return () => {
      isMounted = false;
    };
  }, [normalizedRole, isRetailer, fetchPgRates, fetchPayoutSlabs, fetchQrSlabs, fetchMyPlan, fetchOverrides, fetchDownlineUsers]);

  const openAddOverride = () => {
    setOTargetUser("");
    setOServiceKey(activeServiceTab || "pg");
    setOCommType("flat");
    setOCommValue("");
    setOMinAmt("");
    setOMaxAmt("");
    setOChargeType("flat");
    setOChargeValue("");
    setOverrideOpen(true);
  };

  const handleSaveOverride = async () => {
    if (!oTargetUser || !oServiceKey || !user) {
      toast({ title: "Select user and service", variant: "destructive" });
      return;
    }
    const commVal = parseFloat(oCommValue) || 0;
    const chargeVal = parseFloat(oChargeValue) || 0;
    const svcLabel = services.find((s) => s.serviceKey === oServiceKey)?.serviceLabel || oServiceKey;

    setOSaving(true);
    try {
      await apiFetch("/commission/overrides", {
        method: "POST",
        body: JSON.stringify({
          target_user_id: oTargetUser,
          service_key: oServiceKey,
          service_label: svcLabel,
          commission_type: oCommType,
          commission_value: commVal,
          charge_type: oChargeType,
          charge_value: chargeVal,
          min_amount: oMinAmt ? parseFloat(oMinAmt) : null,
          max_amount: oMaxAmt ? parseFloat(oMaxAmt) : null,
        }),
      });

      toast({ title: "Custom Override Saved 🚀" });
      setOverrideOpen(false);
      fetchOverrides();
    } catch (err: any) {
      toast({ title: "Save Failed", description: err.message, variant: "destructive" });
    } finally {
      setOSaving(false);
    }
  };

  const handleDeleteOverride = async (id: string) => {
    try {
      await apiFetch(`/commission/overrides/${id}`, { method: "DELETE" });
      toast({ title: "Override Removed" });
      fetchOverrides();
    } catch (err: any) {
      toast({ title: "Delete Failed", description: err.message, variant: "destructive" });
    }
  };

  const activeOverrides = overrides.filter((o) => o.service_key === activeServiceTab);
  const activeSlabs = groupedSlabs[activeServiceTab] || [];

  // Individual User Override Section (renders below the global table)
  const UserOverridesSection = () => (
    <div className="mt-8 pt-6 border-t border-border/70 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-foreground">Specific User Overrides (Optional)</h3>
          <p className="text-xs text-muted-foreground">
            Configure exceptional custom rates for specific child accounts if they differ from the global {downlineRoleLabel} rate.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={openAddOverride} className="h-9 gap-1 text-xs rounded-xl self-start sm:self-auto border-primary/30 text-primary">
          <Plus className="w-4 h-4 mr-1" /> Add Custom Override
        </Button>
      </div>

      {activeOverrides.length === 0 ? (
        <div className="p-6 text-center text-xs text-muted-foreground border border-dashed rounded-xl bg-muted/20">
          No specific individual overrides configured. All {downlineRoleLabel}s are currently using the global default rate above.
        </div>
      ) : (
        <div className="overflow-x-auto w-full">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 border-b border-border/50">
              <tr>
                <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">User</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">Role</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">Range</th>
                <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">Custom Rate</th>
                <th className="text-right py-3 px-4 text-xs font-semibold text-muted-foreground uppercase">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30">
              {activeOverrides.map((o) => (
                <tr key={o.id} className="hover:bg-muted/30">
                  <td className="py-3 px-4 font-semibold text-foreground text-xs">{o.target_name || o.target_user_id}</td>
                  <td className="py-3 px-4 text-xs text-muted-foreground">{ROLE_LABELS[o.role || ""] || o.role}</td>
                  <td className="py-3 px-4 text-xs font-mono">{o.min_amount != null ? `₹${o.min_amount} – ₹${o.max_amount}` : "All Amounts"}</td>
                  <td className="py-3 px-4 text-xs font-bold text-primary">{o.charge_type === "percent" ? `${o.charge_value}%` : `₹${o.charge_value}`}</td>
                  <td className="py-3 px-4 text-right">
                    <Button size="sm" variant="ghost" onClick={() => handleDeleteOverride(o.id)} className="h-7 w-7 p-0 text-red-500 hover:text-red-700">
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6 w-full max-w-full pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-foreground tracking-tight">Charges</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            {isRetailer ? "View your active inherited charges." : "View your inherited charges and configure global baseline rates for your downline."}
          </p>
        </div>
        <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-xs px-3 py-1 font-bold uppercase self-start sm:self-auto">
          Role: {roleLabel}
        </Badge>
      </div>

      {/* Service Selector Tabs */}
      <div className="flex flex-wrap gap-2 pb-1 border-b border-border/50">
        {services.map((svc) => (
          <Button
            key={svc.serviceKey}
            variant={activeServiceTab === svc.serviceKey ? "default" : "outline"}
            className={`rounded-xl h-10 px-4 text-xs font-bold transition-all ${
              activeServiceTab === svc.serviceKey
                ? "bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs border-primary"
                : "bg-background hover:bg-muted border-border text-foreground"
            }`}
            onClick={() => setActiveServiceTab(svc.serviceKey)}
          >
            {svc.serviceLabel}
          </Button>
        ))}
      </div>

      {/* Main Content Area Based on Active Service */}
      {activeServiceTab === "pg" ? (
        isRetailer ? (
          <Card className="border border-border/70 shadow-sm overflow-hidden rounded-xl bg-card">
            <HierarchicalCardRateTable
              roleLabel={roleLabel}
              roleKey={normalizedRole}
              rates={pgRates}
              loading={loadingPg}
              onRefresh={fetchPgRates}
              readOnly={true}
              headerDescription="Your active payment gateway card charges inherited from upstream tier."
            />
          </Card>
        ) : (
          <Tabs defaultValue="my-charges" className="w-full">
            <TabsList className="grid w-full grid-cols-2 max-w-[420px] mb-4">
              <TabsTrigger value="my-charges" className="font-semibold text-xs">
                <Lock className="w-3.5 h-3.5 mr-1.5" />
                My Charges
              </TabsTrigger>
              <TabsTrigger value="downline-charges" className="font-semibold text-xs">
                <TrendingUp className="w-3.5 h-3.5 mr-1.5" />
                Set Downline Charges
              </TabsTrigger>
            </TabsList>

            {/* Sub-tab 1: My Charges (Non-Editable / Inherited) */}
            <TabsContent value="my-charges" className="m-0">
              <Card className="border border-border/70 shadow-sm overflow-hidden rounded-xl bg-card">
                <HierarchicalCardRateTable
                  roleLabel={roleLabel}
                  roleKey={normalizedRole}
                  rates={pgRates}
                  loading={loadingPg}
                  onRefresh={fetchPgRates}
                  readOnly={true}
                  headerDescription="These default card rates are locked and inherited from parent tier/Admin."
                />
              </Card>
            </TabsContent>

            {/* Sub-tab 2: Set Downline Charges (Editable Global Rates for Downline) */}
            <TabsContent value="downline-charges" className="m-0 space-y-6">
              <Card className="border border-border/70 shadow-sm overflow-hidden rounded-xl bg-card p-4 sm:p-6">
                <HierarchicalCardRateTable
                  roleLabel={roleLabel}
                  roleKey={normalizedRole}
                  downlineRoleLabel={downlineRoleLabel}
                  rates={pgRates}
                  loading={loadingPg}
                  onRefresh={fetchPgRates}
                  onSaveRate={handleSavePgRate}
                  readOnly={false}
                  headerDescription={`Configure global default card rates for all ${downlineRoleLabel}s under you. Difference is credited to your wallet as commission.`}
                />
                <UserOverridesSection />
              </Card>
            </TabsContent>
          </Tabs>
        )
      ) : ["payout", "upi_qr", "upi-qr", "bbps", "cc_bill_pay", "ccbill"].includes(activeServiceTab) ? (
        (() => {
          const slabConfig =
            activeServiceTab === "payout"
              ? {
                  label: "Payout Transfer",
                  slabs: payoutSlabs,
                  loading: loadingPayout,
                  onRefresh: fetchPayoutSlabs,
                  onSave: handleSavePayoutSlab,
                  retailerDesc: "Your active IMPS/NEFT payout transfer fees inherited from upstream tier.",
                  myDesc: "These default IMPS/NEFT payout fees are locked and inherited from parent tier/Admin.",
                  downlineDesc: `Configure global default payout transfer fees for all ${downlineRoleLabel}s under you. Surcharge difference is credited to your wallet.`,
                }
              : activeServiceTab === "upi_qr" || activeServiceTab === "upi-qr"
              ? {
                  label: "UPI QR Collection",
                  slabs: qrSlabs,
                  loading: loadingQr,
                  onRefresh: fetchQrSlabs,
                  onSave: handleSaveQrSlab,
                  retailerDesc: "Your active UPI QR collection fees inherited from upstream tier/Admin.",
                  myDesc: "These default UPI QR collection fees are locked and inherited from parent tier/Admin.",
                  downlineDesc: `Configure global default UPI QR collection fees for all ${downlineRoleLabel}s under you. Difference is credited to your wallet.`,
                }
              : activeServiceTab === "bbps"
              ? {
                  label: "BBPS Bill Pay",
                  slabs: bbpsSlabs,
                  loading: loadingBbps,
                  onRefresh: fetchBbpsSlabs,
                  onSave: handleSaveBbpsSlab,
                  retailerDesc: "Your active BBPS bill payment fees inherited from upstream tier/Admin.",
                  myDesc: "These default BBPS bill payment fees are locked and inherited from parent tier/Admin.",
                  downlineDesc: `Configure global default BBPS fees for all ${downlineRoleLabel}s under you. Difference is credited to your wallet.`,
                }
              : {
                  label: "CC Bill Pay",
                  slabs: ccBillSlabs,
                  loading: loadingCcBill,
                  onRefresh: fetchCcBillSlabs,
                  onSave: handleSaveCcBillSlab,
                  retailerDesc: "Your active Credit Card Bill Pay fees inherited from upstream tier/Admin.",
                  myDesc: "These default Credit Card Bill Pay fees are locked and inherited from parent tier/Admin.",
                  downlineDesc: `Configure global default CC Bill Pay fees for all ${downlineRoleLabel}s under you. Difference is credited to your wallet.`,
                };

          return isRetailer ? (
            <Card className="border border-border/70 shadow-sm overflow-hidden rounded-xl bg-card">
              <HierarchicalSlabRateTable
                serviceLabel={slabConfig.label}
                roleLabel={roleLabel}
                roleKey={normalizedRole}
                slabs={slabConfig.slabs}
                loading={slabConfig.loading}
                onRefresh={slabConfig.onRefresh}
                readOnly={true}
                headerDescription={slabConfig.retailerDesc}
              />
            </Card>
          ) : (
            <Tabs defaultValue="my-charges" className="w-full">
              <TabsList className="grid w-full grid-cols-2 max-w-[420px] mb-4">
                <TabsTrigger value="my-charges" className="font-semibold text-xs">
                  <Lock className="w-3.5 h-3.5 mr-1.5" />
                  My Charges
                </TabsTrigger>
                <TabsTrigger value="downline-charges" className="font-semibold text-xs">
                  <TrendingUp className="w-3.5 h-3.5 mr-1.5" />
                  Set Downline Charges
                </TabsTrigger>
              </TabsList>

              <TabsContent value="my-charges" className="m-0">
                <Card className="border border-border/70 shadow-sm overflow-hidden rounded-xl bg-card">
                  <HierarchicalSlabRateTable
                    serviceLabel={slabConfig.label}
                    roleLabel={roleLabel}
                    roleKey={normalizedRole}
                    slabs={slabConfig.slabs}
                    loading={slabConfig.loading}
                    onRefresh={slabConfig.onRefresh}
                    readOnly={true}
                    headerDescription={slabConfig.myDesc}
                  />
                </Card>
              </TabsContent>

              <TabsContent value="downline-charges" className="m-0 space-y-6">
                <Card className="border border-border/70 shadow-sm overflow-hidden rounded-xl bg-card p-4 sm:p-6">
                  <HierarchicalSlabRateTable
                    serviceLabel={slabConfig.label}
                    roleLabel={roleLabel}
                    roleKey={normalizedRole}
                    downlineRoleLabel={downlineRoleLabel}
                    slabs={slabConfig.slabs}
                    loading={slabConfig.loading}
                    onRefresh={slabConfig.onRefresh}
                    onSaveSlab={slabConfig.onSave}
                    readOnly={false}
                    headerDescription={slabConfig.downlineDesc}
                  />
                  <UserOverridesSection />
                </Card>
              </TabsContent>
            </Tabs>
          );
        })()
      ) : (
        /* Dynamic Handler for any current or future service (UPI QR, DMT, AEPS, BBPS, etc.) */
        isRetailer ? (
          <Card className="border border-border/70 shadow-sm overflow-hidden rounded-xl bg-card p-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  {services.find((s) => s.serviceKey === activeServiceTab)?.serviceLabel || activeServiceTab} Charges & Slabs
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Your active fee slabs inherited from upstream tier/admin.
                </p>
              </div>

              {activeSlabs.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 border-b border-border/50">
                      <tr>
                        <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase">Range (₹)</th>
                        <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase">Type</th>
                        <th className="text-right py-3 px-4 font-semibold text-muted-foreground text-xs uppercase">My Charge / Fee</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeSlabs.map((slab, i) => (
                        <tr key={i} className="border-b border-border/30 last:border-0 hover:bg-muted/30">
                          <td className="py-3 px-4 font-mono font-medium">
                            {slab.minAmount !== null ? `₹${slab.minAmount}` : "₹0"}
                            {slab.maxAmount !== null ? ` – ₹${slab.maxAmount}` : " and above"}
                          </td>
                          <td className="py-3 px-4">
                            <Badge variant="outline" className="uppercase text-[10px]">
                              {slab.commissionType || "FLAT"}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-foreground">
                            {slab.commissionType === "percent" ? `${slab.commissionValue}%` : `₹${slab.commissionValue}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center rounded-xl bg-muted/20 border border-border/60">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-foreground">Standard Platform Baseline Active</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Default zero-surcharge rate applied by system admin.
                  </p>
                </div>
              )}
            </div>
          </Card>
        ) : (
          <Tabs defaultValue="my-charges" className="w-full">
            <TabsList className="grid w-full grid-cols-2 max-w-[420px] mb-4">
              <TabsTrigger value="my-charges" className="font-semibold text-xs">
                <Lock className="w-3.5 h-3.5 mr-1.5" />
                My Charges
              </TabsTrigger>
              <TabsTrigger value="downline-charges" className="font-semibold text-xs">
                <TrendingUp className="w-3.5 h-3.5 mr-1.5" />
                Set Downline Charges
              </TabsTrigger>
            </TabsList>

            {/* Sub-tab 1: My Charges */}
            <TabsContent value="my-charges" className="m-0">
              <Card className="border border-border/70 shadow-sm overflow-hidden rounded-xl bg-card p-6">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-foreground">
                      {services.find((s) => s.serviceKey === activeServiceTab)?.serviceLabel || activeServiceTab} Charges & Slabs
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      These default rates are locked and inherited from parent tier/Admin.
                    </p>
                  </div>

                  {activeSlabs.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 border-b border-border/50">
                          <tr>
                            <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase">Range (₹)</th>
                            <th className="text-left py-3 px-4 font-semibold text-muted-foreground text-xs uppercase">Type</th>
                            <th className="text-right py-3 px-4 font-semibold text-muted-foreground text-xs uppercase">My Charge</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeSlabs.map((slab, i) => (
                            <tr key={i} className="border-b border-border/30 last:border-0 hover:bg-muted/30">
                              <td className="py-3 px-4 font-mono font-medium">
                                {slab.minAmount !== null ? `₹${slab.minAmount}` : "₹0"}
                                {slab.maxAmount !== null ? ` – ₹${slab.maxAmount}` : " and above"}
                              </td>
                              <td className="py-3 px-4">
                                <Badge variant="outline" className="uppercase text-[10px]">
                                  {slab.commissionType || "FLAT"}
                                </Badge>
                              </td>
                              <td className="py-3 px-4 text-right font-bold text-foreground">
                                {slab.commissionType === "percent" ? `${slab.commissionValue}%` : `₹${slab.commissionValue}`}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-8 text-center rounded-xl bg-muted/20 border border-border/60">
                      <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-foreground">Standard Platform Baseline Active</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Default zero-surcharge rate applied by system admin.
                      </p>
                    </div>
                  )}
                </div>
              </Card>
            </TabsContent>

            {/* Sub-tab 2: Set Downline Charges */}
            <TabsContent value="downline-charges" className="m-0 space-y-6">
              <Card className="border border-border/70 shadow-sm overflow-hidden rounded-xl bg-card p-6">
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    Downline {services.find((s) => s.serviceKey === activeServiceTab)?.serviceLabel || activeServiceTab} Rates
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Configure downline charges or individual user overrides for all {downlineRoleLabel}s under your hierarchy.
                  </p>
                </div>
                <UserOverridesSection />
              </Card>
            </TabsContent>
          </Tabs>
        )
      )}

      {/* Add Downline Override Dialog */}
      {!isRetailer && (
        <Dialog open={overrideOpen} onOpenChange={setOverrideOpen}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                Set Downline User Override
              </DialogTitle>
              <DialogDescription className="text-xs">
                Apply a specific custom rate for an individual child account in your downline.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Select User *</Label>
                <SearchableCombobox
                  options={downlineUserOptions}
                  value={oTargetUser}
                  onChange={setOTargetUser}
                  placeholder="Choose downline user..."
                  searchPlaceholder="Search by name, role, ID..."
                  emptyText="No downline user found"
                  suggestions={downlineUserSuggestions}
                  suggestionsTitle="Quick Suggestions"
                  triggerClassName="h-10 rounded-xl text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Service *</Label>
                <Select value={oServiceKey} onValueChange={setOServiceKey}>
                  <SelectTrigger className="h-10 rounded-xl text-xs"><SelectValue placeholder="Choose service" /></SelectTrigger>
                  <SelectContent>
                    {services.map((s) => (
                      <SelectItem key={s.serviceKey} value={s.serviceKey}>
                        {s.serviceLabel}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Min Amount (₹)</Label>
                  <Input type="number" placeholder="0" value={oMinAmt} onChange={(e) => setOMinAmt(e.target.value)} className="h-10 rounded-xl text-xs" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Max Amount (₹)</Label>
                  <Input type="number" placeholder="Optional" value={oMaxAmt} onChange={(e) => setOMaxAmt(e.target.value)} className="h-10 rounded-xl text-xs" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Charge Type</Label>
                  <Select value={oChargeType} onValueChange={setOChargeType}>
                    <SelectTrigger className="h-10 rounded-xl text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">Percentage (%)</SelectItem>
                      <SelectItem value="flat">Flat Fee (₹)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Charge Value</Label>
                  <Input type="number" step="0.01" placeholder="e.g. 2.4" value={oChargeValue} onChange={(e) => setOChargeValue(e.target.value)} className="h-10 rounded-xl text-xs font-bold" />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" size="sm" onClick={() => setOverrideOpen(false)} className="rounded-xl h-9">
                  Cancel
                </Button>
                <Button size="sm" onClick={handleSaveOverride} disabled={oSaving} className="rounded-xl h-9 gap-1 font-semibold">
                  {oSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Override
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
